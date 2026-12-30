import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db=new PGlite();
const id='10000000-0000-0000-0000-000000000001';
const other='20000000-0000-0000-0000-000000000002';
try{
await db.exec(`create role anon;create role service_role;create role authenticated;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant all on functions to anon,authenticated,service_role;
create publication supabase_realtime;
create schema auth;create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_app_meta_data jsonb);
create table auth.identities(user_id uuid,provider text,identity_data jsonb);
insert into auth.users values('${id}','user@example.org',now(),'{}'),('${other}','nemb.minwoo@gmail.com',now(),'{"provider":"google"}');
insert into auth.identities values('${other}','google','{"email_verified":true,"email":"nemb.minwoo@gmail.com"}');
set test.uid='${id}';`)
for(const [i,f] of fs.readdirSync(new URL('../migrations/',import.meta.url)).sort().entries()){await db.exec(fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8').replace('create extension if not exists pgcrypto;',''))
 const ready=(await db.query('select beta_ready() as ok')).rows[0].ok;
 console.log('ready',i+1,ready);assert.equal(ready,i===2);
}
async function run(sql){let r=await db.query(sql);console.log(sql.slice(0,28),JSON.stringify(r.rows).slice(0,110))}
async function deny(sql){try{await db.query(sql)}catch(e){console.log('blocked',e.message);return}throw Error('allowed: '+sql)}
await run('set role authenticated')
const reg=n=>`select register_player('${n}','{"skin":1,"face":1,"gender":"male","top":396,"pants":398,"shoes":400,"hair":1}')`
await deny(reg('아지트'));await run(reg('마을주민'))
await run('select my_profile()');await deny('update profiles set money=99999');await deny("update profiles set role='admin'");await deny("update profiles set has_motorcycle_license=true")
await deny("update profiles set appearance='{}'");await deny('select skin_ticket(2)')
await run("select player_action('mine')");await deny("select player_action('mine')")
await run("reset role");await run("update profiles set money=60000")
await run("set role authenticated");await run('select skin_ticket(null)');await run('select skin_ticket(3)')
await run("select money,tickets,appearance from profiles")
await run("select market_action('family',null,'마을팸')").catch(e=>console.log("insufficient",e.message))
await run("set test.uid='"+other+"'");await run(reg("운영자"));await run("select role,money from profiles")
await deny("select adjust_item('"+other+"','gold',5)")
await run("set test.uid='"+id+"'");await run("select bank_move(false)")
await run("select bank_move(true,bank->0->>'kind') from profiles")
await run("set test.uid='"+other+"'");await run("select consume_ai()");await run("select consume_ai()")
await run(`select gm_task('plan',null,'{"fn":"grantMoney","userId":"운영자","amount":100000}', 'test')`)
await run("select gm_task('apply',1,'{}','')")
await deny("select gm_task('apply',1,'{}','')")
await run("select gm_task('undo',1,'{}','')")
await run(`select gm_task('plan',null,'{"fn":"grantMoney","userId":"운영자","amount":100000}', 'test')`)
await run("select gm_task('apply',2,'{}','')")
await run("select market_action('family',null,'마을팸')")
await run("select market_action('plot',null,'1',10000)")
await run(`select gm_task('plan',null,'{"fn":"closeAuction"}','test')`)
await run("select gm_task('apply',3,'{}','')")
await run("select winning_bid from plots")
await run("select race_action('start')")
await deny("select race_action('finish')")
await run("select race_action('cancel')")
await run("select market_action('invite','"+id+"')")
await run("select market_action('approve',id,revision) from deals")
await run("set test.uid='"+id+"'")
await deny("select gm_task('plan',null,'{}','test')")
await run("select market_action('approve',id,revision) from deals")
await run("select status from deals")
async function check(sql){
 const {rows}=await db.query(sql)
 if(rows[0]?.ok!==true)throw Error('assertion failed: '+sql)
}
const action=(op)=>"select family_action('"+op+"',(select id from families))"
await run(action("join"))
await run("set test.uid='"+other+"'")
await deny(action("dissolve"))
await run(action("leave"))
await check("select (family_status()->>'remaining')::int between 43190000 and 43200000 as ok")
await check("select count(*)=1 as ok from family_members where role='leader' and user_id='"+id+"'")
await deny(action("join"))
await run("reset role")
await run("update profiles set money=200000 where id='"+other+"'")
await run("set role authenticated")
await deny("select market_action('family',null,'새팸')")
await deny("update profiles set family_left_at=null")
await run("select family_status()")
await run("set test.uid='"+id+"'")
await run("select family_status()")
await deny(action("leave"))
await run(action("dissolve"))
await check("select not exists(select from family_members) and not exists(select from families) and not exists(select from plots where family_id is not null) as ok")
await run("select winning_bid,family_id from plots")
await run("reset role")
await run("update profiles set family_left_at=now()-interval '12 hours' where id='"+other+"'")
await run("set test.uid='"+other+"'")
await run("set role authenticated")
await run("select market_action('family',null,'새팸')")
await run("select family_status()")
await run("reset role")
await run("update auth.users set raw_app_meta_data='{\"provider\":\"email\"}' where id='"+other+"'")
await run("delete from auth.identities")
await run("set role authenticated")
await run("select google_admin()")
await check("select google_admin() as ok")
await run("set test.uid='"+id+"'")
await check("select not google_admin() as ok")
await (await import('./integration.mjs')).verify(db,id,other)
console.log("PASS")
}catch(e){console.log('ERROR',e.message,e.position,e.where,e.internalQuery,e.stack?.split('\n')[1]);process.exitCode=1}
await db.close()
