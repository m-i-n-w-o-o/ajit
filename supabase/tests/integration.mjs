import assert from 'node:assert/strict';
import {boxPool} from '../../web/src/itemDistribution.ts';
import {ingredients,designs} from '../../web/src/classification.ts';
import {recipes,exchangeFees} from '../../web/src/economy.ts';

// Synthetic identities only. Fixtures advance the stored server timestamps, never client time.
export async function verify(db,a,b){
 const q=async s=>(await db.query(s)).rows;
 const val=async s=>Object.values((await q('select '+s))[0])[0];
 const login=async id=>db.exec("reset role; set test.uid='"+id+"'; set role authenticated");
 const root=async(sql,id=a)=>{await db.exec("reset role;"+sql);await login(id)};
 const reject=s=>assert.rejects(()=>q('select '+s));
 const profile=()=>val('my_profile()');
 const qty=k=>val("coalesce((select qty from inventory where item_id='"+k+"'),0)");
 const pair=async s=>{
   const rr=await Promise.allSettled([val(s),val(s)]);
   assert.equal(rr.filter(r=>r.status==='fulfilled').length,1);
   return rr.find(r=>r.status==='fulfilled').value;
 };
 await db.exec('reset role');
 for(const [name,sql,count] of [
  ['RLS tables',"count(*)::int from pg_tables where schemaname='public' and rowsecurity",23],
  ['Tables',"count(*)::int from pg_tables where schemaname='public'",23],
  ['Policies',"count(*)::int from pg_policies where schemaname='public'",13],
  ['Authenticated functions',"count(*)::int from pg_proc where pronamespace='public'::regnamespace and has_function_privilege('authenticated',oid,'execute')",31],
  ['Realtime',"count(*)::int from pg_publication_tables where pubname='supabase_realtime'",6]]){
  const actual=await val(sql);assert.equal(actual,count);console.log(name,actual);
 }
 const functions=await val("count(*)::int from pg_proc where pronamespace='public'::regnamespace and has_function_privilege('authenticated',oid,'EXECUTE')");
 assert(functions>=17);console.log('executable functions',functions);
 console.log('policies',await val("count(*)::int from pg_policies where schemaname='public'"));
 for(let t=1;t<=5;t++){
  const pool=(await q('select item from catalog_prices where box_tier='+t)).map(r=>r.item).sort();
  assert.deepEqual(pool,boxPool(t).map(r=>r.key).sort());
  console.log('verified pool',t,pool.length);
 }
 await root("update profiles set money=1000000,family_left_at=null;delete from family_members;delete from families;delete from inventory where item_id not in ('i:396','i:398','i:400')");
 for(const field of ['money','role','tickets','appearance'])await assert.rejects(q('update profiles set '+field+'='+field));
 await reject('1 from stunt_rewards');await reject('1 from sessions_race');
 await reject("player_action('buy','i:396')");
 const gear=(await profile()).equipped;
 assert.deepEqual(gear.selected,[400,396,-1,-1,-1,-1,-1,-1,-1,-1,-1,398]);
 const equip=ids=>"equip_player(array["+ids.map(i=>i??'null')+"],array["+gear.equipped+"])";
 await val(equip(gear.selected));
 for(const ids of [[401,...gear.selected.slice(1)],[396,...gear.selected.slice(1)],[null,...gear.selected.slice(1)],gear.selected.slice(1)])await reject(equip(ids));
 await reject(`register_player('중복가입','{"gender":"male","face":1,"hair":1,"skin":1,"top":396,"pants":398,"shoes":400}')`);
 await login(b);await login(a);
 const p=await profile();assert.deepEqual(p.equipped,gear);assert.equal(p.items.length,3);
 assert.deepEqual(p.appearance,{gender:'male',hair:1,face:1,skin:3});
 console.log('starter restoration, duplicates, equip, direct writes PASS');
 const family=n=>"market_action('family',null,'"+n+"')";
 for(const n of ['운영자','아지트','AdMiN','피코','아띠'])await reject(family(n));
 assert.equal((await profile()).money,1000000);
 await val(family('솔빛'));assert.equal((await profile()).money,950000);
 await login(b);await val(family('운영자'));
 console.log('impersonation, normal fee, admin exception PASS');
 for(const [i,id] of [a,b].entries()){
  await root("select adjust_item('"+id+"','brick',150)",id);
  const old=(await profile()).money;
  await val("box_action('craft',1)");await login(id);
  assert.equal(await qty('brick'),0);assert.equal(await qty('b:1'),1);
  assert.equal((await profile()).money,old-10000);
  const {reward}=await pair("box_action('open',1,'i:395')");
  assert(boxPool(1).some(o=>o.key===reward));
  await login(id);assert.equal(await qty(reward),1);assert.equal(await qty('b:1'),0);
  assert.equal((await profile()).money,old-10000);
  console.log('account',i,'exchange + reopen + double open PASS',reward);
 }
 await login(a);
 await root("select adjust_item('"+a+"','b:1',2)");
 const both=await Promise.all([val("box_action('open',1)"),val("box_action('open',1)")]);
 assert.equal(await qty('b:1'),0);
 assert.equal(await val("sum(qty)::int from inventory where item_id ~ '^i:(1[5-9]|2[0-9])$'"),3);
 await login(b);assert.equal(await val("sum(qty)::int from inventory where item_id ~ '^i:(1[5-9]|2[0-9])$'"),1);
 assert.equal(both.length,2);await login(a);
 console.log('two boxes, two successes, no account mixing PASS');
 for(let t=2;t<=5;t++){
  const entries=Object.entries(recipes[t-1]).flatMap(([k,n])=>k==='insects'?[['stag',1],...n===2?[['beetle',1]]:[]]:[[k,n]]);
  const add=([k,n])=>"select adjust_item('"+a+"','"+k+"',"+n+");";
  await root(entries.slice(1).map(add).join(''));
  const before=await profile();await reject("box_action('craft',"+t+")");
  assert.equal((await profile()).money,before.money);
  for(const [k,n] of entries.slice(1))assert.equal(await qty(k),n);
  await root(add(entries[0]));
  const row=await val("box_action('craft',"+t+")");
  assert.equal(row.money,before.money-exchangeFees[t-1]);
  for(const [k] of entries)assert.equal(await qty(k),0);
  assert.equal(await qty('b:'+t),1);
 }
 await root("update profiles set money=0;select adjust_item('"+a+"','brick',150)");
 await reject("box_action('craft',1)");assert.equal(await qty('brick'),150);
 const make="box_action('workshop',null,'"+designs[0].key+"',-27,6)";
 await reject(make);
 await root(ingredients.map(([k,n])=>"select adjust_item('"+a+"','"+k+"',"+n+");").join(''));
 await reject(make.replace('-27','100'));await reject(make.replace('359','395'));
 await val(make);for(const [k] of ingredients)assert.equal(await qty(k),0);
 assert.equal(await qty(designs[0].key),1);
 console.log('5 recipes, insects, money, rollback, workshop PASS');
 await root("update profiles set money=500000,has_motorcycle_license=false");
 let token;
 const race=(op,extra='')=>"race_action('"+op+"',run_id=>'"+token+"',duo=>true"+extra+")";
 const start=async (bike=null,guest=null)=>{
  token=(await val("race_action('start',"+(bike?"'"+bike+"'":'null')+",guest_id=>"+(guest?"'"+guest+"'":'null')+")")).token;
 };
 const ride=async op=>{await login(b);await val(race(op,",driver=>'"+a+"'"));await login(a)};
 const step=async i=>{
  await root("update sessions_race set started=started-interval '7 seconds',checked_at=checked_at-interval '7 seconds'");
  await val(race('checkpoint',',stage=>'+i));
 };
 await assert.rejects(start('i:395'));await start();
 await reject(race('finish'));await reject(race('checkpoint',',stage=>2'));
 assert.equal((await profile()).has_motorcycle_license,false);
 for(let i=1;i<=4;i++)await step(i);
 assert.equal((await val(race('finish'))).has_motorcycle_license,true);
 await assert.rejects(start('i:395'));
 await root("select adjust_item('"+a+"','i:395',1);select adjust_item('"+a+"','i:54',1)");
 await assert.rejects(start('i:395',a));
 await start('i:395',b);await reject(race('ride',",driver=>'"+a+"'"));
 await reject(race('checkpoint',',stage=>1'));
 const stale=token;
 await start('i:395',b);
 await login(b);await reject(race('ride',",driver=>'"+a+"'").replace(token,stale));await login(a);
 await val(race('cancel'));await reject(race('finish'));
 await start('i:395',b);await ride('ride');await root("update sessions_race set started=now()-interval '61 seconds'");await reject(race('finish'));
 await start('i:395',b);await ride('ride');await step(1);await reject(race('checkpoint',',stage=>1'));
 await reject(race('finish'));assert.equal(await val("count(*)::int from stunt_scores"),0);
 console.log('license, bike, timeout, self, session replay, incomplete finish PASS');
 for(const [scenario,amount] of [['solo',0],['no consent',0],['left',0],['other bike',0],['double',50000],['cooldown',0],['61min',50000]]){
  if(scenario==='61min')await root("update stunt_rewards set awarded_at=now()-interval '61 minutes'");
  await start(scenario==='other bike'?'i:54':'i:395',scenario==='solo'?null:b);
  if(!['solo','no consent'].includes(scenario))await ride('ride');
  if(scenario==='left')await ride('leave');
  const before=(await profile()).money;
  for(let i=1;i<=4;i++)await step(i);
  const row=await pair(race('finish'));assert.equal(row.reward,amount);
  assert.equal((await profile()).money,before+amount);
  await db.exec('reset role');
  const history=await val("count(*)::int from stunt_rewards where id='"+token+"'");
  assert.equal(history,Number(amount>0));await login(a);
  console.log(scenario,amount,history);
 }
}
