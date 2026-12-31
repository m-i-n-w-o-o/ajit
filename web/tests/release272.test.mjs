import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {createRequire} from "node:module";
import {setup} from "../../supabase/tests/setup.mjs";
import {permissions,featureFor} from "../src/compatibility.ts";
import {flightStep} from "../src/traversal.ts";
import {practicalLength,tasks,practicalStep} from "../src/tracks.ts";
import {description} from "../src/gear.ts";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("255,257,261,262 shop and bank boundaries",()=>{
  assert.doesNotMatch(read("../src/market.ts"),/24시간 등록/);
  assert.ok(JSON.parse(read("../release.json")).build>=272);
  for(let i=0;i<402;i++)assert.ok(!description(i).includes("상점 판매"));
  assert.match(read("../src/exchange.ts"),/select\(selected===v\?undefined:v\)/);
  assert.doesNotMatch(read("../src/folderIcons.ts").split(" bank:").at(-1),/경매장/);
});
test("256 descend wins simultaneous inputs, stops on ground or roof",()=>{
  for(const floor of [0,5.762,28.29]){
    let y=floor+5,altitude=y+2;
    for(let i=0;i<60;i++){
      const next=flightStep(y,altitude,floor,1/60,8,true,true);
      assert.ok(next.y>=floor&&next.y<=y&&y-next.y<.13);
      ({y,altitude}=next);
    }
    assert.equal(y,floor);
  }
});
test("264 extended S and narrow balance section",()=>{
  assert.ok(practicalLength>165&&practicalLength<200);
  const narrow=tasks.find(t=>t.id===3);
  assert.equal(practicalStep(narrow.start+1,0,false,4.5,0,.01).speed,3.6);
});
test("263/272 optional RPCs stay off on 241 until explicitly advertised",()=>{
  const report={protocol:1,contract_version:241,schema_version:241,features:{bank:true,race:true}};
  for(const rpc of ["cash_bank","admin_race"]){
    const key=featureFor(rpc);
    assert.ok(!permissions(report,true).has(key));
    assert.ok(permissions({...report,features:{...report.features,[key]:true}},true).has(key));
  }
});
test("263/272 memory database: grant, admin-only racing, atomic cash journal and replay denial",async()=>{
  const {PGlite}=createRequire(new URL("../../supabase/package.json",import.meta.url))("@electric-sql/pglite");
  const db=new PGlite(),id="10000000-0000-0000-0000-000000000001",admin="20000000-0000-0000-0000-000000000002";
  const get=async expr=>(await db.query("select "+expr+" as v")).rows[0].v;
  try{
    await setup(db,id,admin);
    const dir="../../supabase/migrations/";
    for(const f of readdirSync(new URL(dir,import.meta.url)).sort())await db.exec(read(dir+f).replace("create extension if not exists pgcrypto;",""));
    await db.exec(read("../../docs/qa/255-272/bank-race-draft.sql"));
    for(const who of [id,admin]){
      await db.exec(`set role authenticated;set test.uid='${who}';
        select register_player('${who===admin?"운영자":"마을주민"}','{"skin":1,"face":1,"gender":"male","top":396,"pants":398,"shoes":400,"hair":1}');reset role;`);
    }
    await db.exec(`update profiles set money=10000 where id='${id}';set test.uid='${id}';set role authenticated`);
    const report=await get("ajit_capabilities()");
    assert.equal(report.features.cashBank,true);assert.equal(report.features.raceFree,true);
    const deposit=`cash_bank(6000,'${id}')`;
    assert.equal((await get(deposit)).money,4000);
    await assert.rejects(get(deposit));
    await assert.rejects(get("cash_bank(5000,gen_random_uuid())"));
    await assert.rejects(get("cash_bank(-7000,gen_random_uuid())"));
    await assert.rejects(get("cash_bank(10,null)"));
    await assert.rejects(db.exec("update cash_accounts set balance=1"));
    const row=await get("cash_bank(-4000,gen_random_uuid())");
    assert.deepEqual([row.money,row.deposit,row.history.length],[8000,2000,2]);
    const plan=`gm_task('plan',null,'{"fn":"grantMoney","userId":"${admin}","amount":10000}','/돈 10000')`;
    await assert.rejects(get(plan));await assert.rejects(get("admin_race(null,null)"));
    await db.exec("set test.uid='"+admin+"'");
    assert.equal((await get("cash_bank(0,null)")).deposit,0);
    assert.ok((await get("admin_race(null,null)")).token);
    assert.equal((await get("my_profile()")).money,0);
    const task=await get(plan),apply="gm_task('apply',"+task.planId+",'{}','')";
    await get(apply);await assert.rejects(get(apply));
    assert.equal((await get("my_profile()")).money,10000);
  }finally{await db.close()}
});
