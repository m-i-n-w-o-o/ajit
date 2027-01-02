import {test,assert,methods} from './checks326.mjs';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {setup} from '../../supabase/tests/setup.mjs';
import {samples,wardrobe,direct,displayRack,canUse,sets,stats,completedSet} from '../src/wardrobe.ts';
import {catalogSession,gearPrice,verifiedGearPrice,tradeQuote} from '../src/itemDistribution.ts';
import {toolFor} from "../src/tools.ts";
import {looks,faceNames} from '../src/itemNames.ts';

test('338 online contract and 340 face persistence in isolated migrations',async()=>{
  const {PGlite}=createRequire(new URL('../../supabase/package.json',import.meta.url))('@electric-sql/pglite');
  const db=new PGlite(),user='10000000-0000-0000-0000-000000000001',admin='20000000-0000-0000-0000-000000000002';
  const value=async sql=>(await db.query('select '+sql+' as v')).rows[0].v;
  const profile=()=>value('my_profile()');
  const buy=()=>value("player_action('buy','i:55')");
  const login=id=>db.exec("reset role;set test.uid='"+id+"';set role authenticated");
  try{
    await setup(db,user,admin);
    const dir=new URL('../../supabase/migrations/',import.meta.url);
    for(const file of readdirSync(dir).sort())await db.exec(readFileSync(new URL(file,dir),'utf8').replace('create extension if not exists pgcrypto;',''));
    const rows=(await db.query("select item,price::int,slot,flags from catalog_prices where item like 'i:%'")).rows;
    assert.equal(rows.length,423);
    for(const [id,item] of samples.entries()){
      const row=rows.find(r=>r.item==='i:'+id);
      if(!row){assert(id>=423);assert.equal(gearPrice(id),undefined);assert(!direct(id));continue}
      assert.equal(item.slot,row.slot);
      if(direct(id)||id>=55&&id<=374||id>=377&&id<=392)assert.equal(gearPrice(id),row.price,row.item);
      if(direct(id))assert(row.price>0&&row.flags.shop!==false);
    }
    assert.match(displayRack(wardrobe(),2,0),/3,500원/);
    assert.match(displayRack(wardrobe(),2,0),/온라인 미지원/);
    for(const id of [user,admin]){
      await login(id);
      await value(`register_player('${id===user?'마을주민':'운영자'}','{"skin":1,"face":1,"gender":"male","top":396,"pants":398,"shoes":400,"hair":1}')`);
      await assert.rejects(value("player_action('buy','i:423')"));
    }
    assert.equal((await buy()).money,0);
    await login(user);
    await assert.rejects(buy());
    await assert.rejects(value("player_action('buy','i:377')"));
    await db.exec("reset role;update profiles set money=10000 where id='"+user+"';set role authenticated");
    const attempts=await Promise.allSettled([buy(),buy()]);
    assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
    await assert.rejects(buy());
    const row=await profile();
    assert.equal(row.money,10000-gearPrice(55));
    assert.equal(row.items.find(i=>i.item_id==='i:55').qty,1);
    const {selected,equipped}=row.equipped;
    selected[0]=55;equipped[0]=true;
    await value('equip_player(array['+selected+'],array['+equipped+'])');
    await value('set_face(0)');
    await login(admin);await login(user);
    assert.equal((await profile()).appearance.face,0);
    await value('set_face(11)');
    await login(admin);await login(user);
    const restored=await profile();
    assert.deepEqual(restored.equipped,{selected,equipped});
    assert.deepEqual(restored.appearance,{...row.appearance,face:11});
    assert.equal(wardrobe({...restored.equipped,...restored.appearance,owned:[55]}).face,11);
    const {start,price}=tradeQuote('i:55');
    assert.deepEqual([start,price],[1050,3500]);
    await value("commerce_action('wish',null,'i:55',"+price+")");
    assert.equal((await profile()).money,row.money-price);
    await value("commerce_action('withdraw',(select id from purchase_wishes))");
    assert.equal((await profile()).money,row.money);
    await login(admin);
    await assert.rejects(value("commerce_action('list',null,'i:55',1049,3500)"));
    await value("commerce_action('list',null,'i:55',"+start+","+price+")");
    await login(user);
    await assert.rejects(buy());
    await db.exec("reset role;update catalog_prices set price=4100 where item='i:55';set role authenticated");
    assert.equal(verifiedGearPrice(55,'user',await value("ajit_capabilities()")),undefined);
    await login(admin);
    const report=()=>value("ajit_capabilities()");
    assert.equal(verifiedGearPrice(55,'admin',await report()),0);
    assert.equal(verifiedGearPrice(55,'user',await report()),undefined);
    const live=await report();
    assert.equal(live.features.toolTiers,true);
    for(let id=402;id<=422;id++)for(const role of ['user','admin'])
      assert.equal(verifiedGearPrice(id,role,live),undefined);
    await db.exec("reset role;update catalog_prices set price=price+1 where item='i:402';set role authenticated");
    assert.equal(verifiedGearPrice(402,'user',live),undefined); // stale positive report
    const changed=await report();
    assert.equal(changed.features.toolTiers,false);
    assert.equal(verifiedGearPrice(402,'user',changed),undefined);
  }finally{await db.close()}
});

test('338 preview cancellation, unregistered SKUs, local prices and simultaneous approvals',async()=>{
  const remote={active:true},calls=[],messages=[];
  catalogSession(()=>remote.active);
  let admin=false;
  const report={protocol:1,schema_version:241,contract_version:241,features:{player:true,toolTiers:true,adminShop:true}};
  const db={rpc:async name=>{assert.equal(name,'ajit_capabilities');return {data:report}}};
  const game=methods('main.ts','  private checkItem(','  toggleRide()',{
    remote,gearPrice,verifiedGearPrice,toolFor,db,samples,canUse,direct,isAdmin:()=>admin,available:()=>true,
    ui:{toast:m=>messages.push(m)},window:{dispatchEvent(){}},CustomEvent:class{},Event:class{},
    rpc:async op=>{calls.push(op);return {role:admin?'admin':'user',money:10000,items:[{item_id:'i:55',qty:1}]}}
  });
  let confirm,ready;
  Object.assign(game,{outfit:wardrobe(),canVisit:()=>true,used:0,packSize:20,gender:'male',
    fitting:{show(i,w,m,accept,free,enabled){ready=enabled;confirm=accept}},updateUI(){},applyGear(){}});
  await game.tryOn(423);await game.sample(446);await game.sample(999);
  assert.deepEqual(calls,[]);
  await game.tryOn(55);
  assert.equal(typeof confirm,'function');
  assert.deepEqual(calls,['my_profile']); // closing without confirmation
  assert.equal(ready,false);
  await game.sample(55,3500);
  assert(!calls.includes('player_action'));
  // A stale confirmation must not submit a buy, even for matching prices and a green report.
  for(const free of [false,true]){
    admin=free;
    for(let id=402;id<=422;id++){
      await game.tryOn(id);assert.equal(ready,false);
      calls.length=0;
      const price=free?0:gearPrice(id);
      await Promise.all([game.sample(id,price),game.sample(id,price+1)]);
      assert.deepEqual(calls,[]);
      assert.match(messages.at(-1),/준비 중/);
    }
  }
  assert.equal(game.money,10000);
  assert.deepEqual(game.outfit.owned,[]);
  await Promise.all([game.sample(55,0),game.sample(55,0)]);
  assert.deepEqual(calls,['my_profile','player_action','equip_player']);
  assert.equal(game.outfit.selected[0],55);
  admin=false;
  game.outfit.owned.push(402);
  calls.length=0;await game.tryOn(402);assert.equal(ready,true);
  await game.sample(402);
  assert.deepEqual(calls,['equip_player']);
  assert.equal(game.outfit.selected[2],402);
  assert(game.outfit.equipped[2]);
  remote.active=false;
  assert.equal(gearPrice(55),samples[55].price);
  assert(direct(423));
  game.money=gearPrice(403);await game.sample(403);
  assert(game.outfit.owned.includes(403));assert.equal(game.money,0);
  catalogSession(()=>true);
});

test('340 beauty UI isolates face, handles failure and keeps preview-only fields local',async()=>{
  const remote={active:true},calls=[],messages=[];
  let fail=true;
  function element(){return {children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},setAttribute(){}}}
  const game=methods('main.ts','  beauty(host','  extraShop(',{
    remote,looks,faceNames,tones:[],document:{createElement:element},ui:{toast:m=>messages.push(m)},
    rpc:async(op,args)=>{calls.push([op,args.mood]);if(fail)throw Error('저장 실패')}
  });
  const nodes={header:element(),article:element(),footer:element(),canvas:element()};
  Object.assign(game,{canVisit:()=>true,outfit:{...wardrobe(),face:1},applyGear(){},savePosition(){},facePreview:{refresh(){}}});
  const open=()=>game.beauty({querySelector:key=>nodes[key]});
  const click=(tag,i)=>nodes[tag].children[i].onclick();
  const face=()=>{click('header',5);click('article',0)};
  const apply=()=>click('footer',0);
  for(const field of [0,1,2,3,4,5]){
    open();face();click('header',field);click('article',field===5?12:1);await apply();
    assert.equal(game.outfit.face,1);
  }
  for(const field of [0,1,2,3,4]){
    open();face();click('header',field);await apply();
    click('header',5);await apply();
  }
  assert.equal(calls.length,0);
  open();face();await apply();assert.equal(game.outfit.face,1);assert.equal(messages.at(-1),'저장 실패');
  fail=false;await Promise.all([apply(),apply()]);assert.equal(game.outfit.face,0);
  assert.deepEqual(calls,[['set_face',0],['set_face',0]]);
  click('article',11);await apply();assert.equal(game.outfit.face,11);
  assert.deepEqual(calls.at(-1),['set_face',11]);
  remote.active=false;open();click('article',1);click('header',5);click('article',4);await apply();
  assert.equal(game.outfit.face,4);assert.equal(game.outfit.eyes,1);assert.equal(calls.length,3);
});

test('441 exchange rejects unregistered and zero-price keys before listing or escrow',()=>{
  for(const k of ['i:423','i:446','i:999','i:055','i:396','d:4','b:1','other'])assert.equal(tradeQuote(k),undefined,k);
  assert.deepEqual(tradeQuote('brick'),{price:25,start:8});
  assert.deepEqual(tradeQuote('i:55'),{price:3500,start:1050});
});

test('441 online legacy and local trousers are separate eight-slot sets',()=>{
  let online=true;
  catalogSession(()=>online);
  const equipped=ids=>{
    const w=wardrobe();w.owned=[...ids];
    for(const id of ids){const slot=samples[id].slot;w.equipped[slot]=true;w.selected[slot]=id}
    return w;
  };
  assert.deepEqual(sets[0].legacyIds,[55,56,57,58,59,60,61,62]);
  for(const set of sets){
    const legacy=equipped(set.legacyIds),local=equipped(set.ids);
    online=true;
    assert.equal(completedSet(legacy),set.setId);
    assert(!completedSet(local));
    const full=stats(legacy);
    legacy.equipped[2]=false;assert(!completedSet(legacy));
    if(set.number===1)assert(stats(legacy).every((v,i)=>v<full[i]));
    legacy.equipped[2]=true;
    online=false;
    assert.equal(completedSet(local),set.setId);
    assert(!completedSet(legacy));
  }
});

test('441 all sixteen legacy tools retain their server storefront and saved slots',()=>{
  let online=true;
  catalogSession(()=>online);
  for(let id=153;id<=273;id+=8){
    online=true;
    assert(direct(id));
    const html=displayRack(wardrobe(),2,(id-57)/8);
    assert.match(html,new RegExp('data-sample="'+id+'"\\s*>'));
    assert(html.includes(gearPrice(id).toLocaleString()+'원'));
    const saved=wardrobe({owned:[id],selected:[-1,-1,id],equipped:[false,false,true]});
    assert.equal(saved.selected[2],id);assert(saved.equipped[2]);
    online=false;assert(!direct(id));
  }
});
