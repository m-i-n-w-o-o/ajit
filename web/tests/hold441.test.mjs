import {test,assert,methods} from './checks326.mjs';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {setup} from '../../supabase/tests/setup.mjs';
import {samples,wardrobe,direct,displayRack,canUse} from '../src/wardrobe.ts';
import {catalogSession,gearPrice} from '../src/itemDistribution.ts';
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
    await value('set_face(11)');
    await login(admin);await login(user);
    const restored=await profile();
    assert.deepEqual(restored.equipped,{selected,equipped});
    assert.deepEqual(restored.appearance,{...row.appearance,face:11});
    assert.equal(wardrobe({...restored.equipped,...restored.appearance,owned:[55]}).face,11);
  }finally{await db.close()}
});

test('338 preview cancellation, unregistered SKUs, local prices and simultaneous approvals',async()=>{
  const remote={active:true},calls=[],messages=[];
  catalogSession(()=>remote.active);
  const game=methods('main.ts','  private checkItem(','  toggleRide()',{
    remote,gearPrice,samples,canUse,direct,isAdmin:()=>false,available:()=>true,
    ui:{toast:m=>messages.push(m)},window:{dispatchEvent(){}},CustomEvent:class{},Event:class{},
    rpc:async op=>{calls.push(op);return {money:5000,items:[{item_id:'i:55',qty:1}]}}
  });
  let confirm;
  Object.assign(game,{outfit:wardrobe(),canVisit:()=>true,used:0,packSize:20,gender:'male',
    fitting:{show(i,w,m,accept){confirm=accept}},updateUI(){},applyGear(){}});
  await game.tryOn(423);await game.sample(446);await game.sample(999);
  assert.deepEqual(calls,[]);
  await game.tryOn(55);
  assert.equal(typeof confirm,'function');
  assert.deepEqual(calls,['my_profile']); // closing without confirmation
  await Promise.all([game.sample(55),game.sample(55)]);
  assert.deepEqual(calls,['my_profile','player_action','equip_player']);
  assert.equal(game.outfit.selected[0],55);
  remote.active=false;
  assert.equal(gearPrice(55),samples[55].price);
  assert(direct(423));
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
  assert.equal(calls.length,0);
  open();face();await apply();assert.equal(game.outfit.face,1);assert.equal(messages.at(-1),'저장 실패');
  fail=false;await Promise.all([apply(),apply()]);assert.equal(game.outfit.face,0);
  assert.deepEqual(calls,[['set_face',0],['set_face',0]]);
  remote.active=false;open();click('article',1);click('header',5);click('article',4);await apply();
  assert.equal(game.outfit.face,4);assert.equal(game.outfit.eyes,1);assert.equal(calls.length,2);
});
