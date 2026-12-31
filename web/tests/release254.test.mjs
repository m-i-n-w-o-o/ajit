import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {createRequire} from "node:module";
const {PGlite}=createRequire(new URL("../../supabase/package.json",import.meta.url))("@electric-sql/pglite");
import {setup} from "../../supabase/tests/setup.mjs";
import {capacity,prices,packs,readBag,usedSlots} from "../src/bag.ts";
import {permissions,CapabilityGate} from "../src/compatibility.ts";

const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
test("273 exact single white splash and progressbar",()=>{
  const path="splash-white-1-273.png",css=read("../src/onboarding.css"),html=read("../src/onboarding.ts");
  const bytes=p=>readFileSync(new URL(p,import.meta.url));
  assert.ok(bytes("../public/assets/"+path).equals(bytes("../../docs/design/"+path)));
  assert.ok(html.includes(path)&&html.includes('role="progressbar"'));
  assert.doesNotMatch(html+css,/splash-title|ajit-title|loading-v4/);
  assert.match(css,/arrival-art[^}]*object-fit:contain/);
});
test("253 every catalog gear thumbnail is present and the auction timer remains three hours",()=>{
  for(let id=0;id<402;id++)assert.equal(read("../public/thumbs/i-"+id+".webp").slice(0,4),"RIFF");
  assert.match(read("../src/exchange.ts"),/경매 3시간/);
  assert.match(read("../src/inventory.ts"),/착용 중/);
});
test("254 distinct stacks include equipped IDs without double-counting gear",()=>{
  assert.equal(usedSlots({backpack:[{kind:"brick",amount:100},{kind:"brick",amount:40}],wardrobe:{owned:[1,2,2],selected:[1]},boxes:[0,2],ropes:1,skinTickets:3}),6);
  assert.deepEqual([0,1,2,3,4].map(bag_stage=>capacity(readBag({bag_stage}))),[30,40,50,60,30]);
  assert.equal(capacity(readBag({bag_stage:3,bag_small:true,bag_large:true})),120);
  assert.deepEqual(prices,[30000,80000,180000]);
  assert.deepEqual(packs.map(p=>[p.slots,p.price]),[[20,2900],[40,4900]]);
});
test("254 fail closed without a complete contract and explicit grant",async()=>{
  const gate=new CapabilityGate();
  for(const [version,flag] of [[null,true],[220,true],[236,true],[241,false],[241,"true"]]){
    gate.allowed=permissions({protocol:1,contract_version:version??241,schema_version:version,features:{bagExpand:flag}},true);
    await assert.rejects(gate.send("expand_bag",{},()=>assert.fail("unexpected RPC")),/서버 업데이트/);
  }
});
test("254 isolated SQL draft: atomic limits, charges, stale retries and verified-only grants",async()=>{
  const db=new PGlite(),id="10000000-0000-0000-0000-000000000001",other="20000000-0000-0000-0000-000000000002";
  const query=async sql=>(await db.query(sql)).rows[0];
  const sql=path=>db.exec(read(path).replace("create extension if not exists pgcrypto;",""));
  try{
    await setup(db,id,other);
    const dir="../../supabase/migrations/";
    for(const file of readdirSync(new URL(dir,import.meta.url)).filter(v=>v.endsWith(".sql")).sort())await sql(dir+file);
    const before=(await query("select ajit_capabilities() c")).c;
    await sql("../../docs/qa/252-254/bag-draft.sql");
    await db.exec(`insert into profiles(id,nickname,money) values('${id}','마을주민',290000),('${other}','이웃',100);
      insert into inventory(user_id,item_id,qty) select '${id}','i:'||i,1 from generate_series(1,30) i;`);
    await assert.rejects(query(`insert into inventory(user_id,item_id,qty) values('${id}','brick',1)`),/빈칸/);
    await db.exec("update inventory set qty=qty+1;set role authenticated");
    const report=(await query("select ajit_capabilities() c")).c;
    assert.deepEqual(report,{...before,features:{...before.features,bagExpand:true}});
    assert.ok(permissions(report,true).has("bagExpand"));
    await assert.rejects(query("update profiles set bag_stage=3"));
    await assert.rejects(query("select expand_bag(1)"));
    for(let i=0;i<3;i++){
      assert.equal((await query("select expand_bag("+i+") stage")).stage,i+1);
      await assert.rejects(query("select expand_bag("+i+")"));
    }
    await assert.rejects(query("select expand_bag(3)"));
    const grant=(product,tx)=>`select grant_verified_bag('${id}','${product}','${tx}')`;
    await assert.rejects(query(grant("demo1","one")),/permission/);
    await db.exec(`set test.uid='${other}'`);
    await assert.rejects(query("select expand_bag(0)"));
    await db.exec(`reset role;set test.uid='${id}';insert into bag_products values('demo1','small'),('demo2','large');set role service_role`);
    await query(grant("demo1","one"));
    await assert.rejects(query(grant("demo2","one")),/duplicate/);
    await assert.rejects(query(grant("demo1","other")),/duplicate/);
    await query(grant("demo2","two"));
    await db.exec("reset role;set role authenticated");
    const row=(await query("select my_profile() p")).p;
    assert.equal(row.money,0);assert.equal(capacity(readBag(row)),120);
  }finally{await db.close()}
});
