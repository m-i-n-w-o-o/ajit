import {setup} from './setup.mjs'
import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const migrations=fs.readdirSync(new URL('../migrations/',import.meta.url)).sort().map(f=>read('migrations/'+f))
const draft=read('drafts/220-to-241.sql')
assert.ok(draft.includes(migrations.slice(4,6).join('')))
assert.ok(draft.trim().endsWith('rollback;'))
const db=new PGlite()
const user='10000000-0000-0000-0000-000000000001',admin='20000000-0000-0000-0000-000000000002'
const val=async sql=>Object.values((await db.query('select '+sql)).rows[0])[0]
const version=()=>val("ajit_capabilities()->>'contract_version'")
const login=id=>db.exec("reset role; set test.uid='"+id+"'; set role authenticated")
async function denied(sql){
 await db.exec("savepoint denied")
 await assert.rejects(val(sql))
 await db.exec("rollback to denied")
}
try{
 await setup(db,user,admin)
 for(const sql of migrations.slice(0,4))await db.exec(sql.replace('create extension if not exists pgcrypto;',''))
 for(const id of [user,admin]){
   await login(id)
   await val(`register_player('${id===admin?'운영자':'마을주민'}','{"skin":1,"face":1,"gender":"male","top":396,"pants":398,"shoes":400,"hair":1}')`)
 }
 await db.exec(`reset role;update profiles set money=0;
 create table collab_messages(body text);alter table collab_messages enable row level security;
 create policy reading on collab_messages for select using(false);
 create policy writing on collab_messages for insert with check(false);
 insert into collab_messages values ('duplicate'),('duplicate');`)
 assert.equal(await version(),'220')
 for(const [mutation,expected] of [
   ["alter table catalog_prices add stock int",/Partial/],
   ["insert into sessions_race(user_id,stunt) values ('"+user+"',false)",/Race/],
   ["create or replace function beta_ready() returns boolean language sql as $$select true$$",/Unexpected 220 function/],
   ["drop policy reading on collab_messages",/policies/]
 ]){
   await assert.rejects(db.exec(draft.replace('begin;',()=>'begin;'+mutation+';')),expected)
   await db.exec('rollback')
 }
 await db.exec(draft)
 assert.equal(await version(),'220')
 const n=await val('count(*)::int from catalog_prices')
 await db.exec(`delete from catalog_prices where item in (select item from catalog_prices where box_tier is null and item ~ '^i:[12][0-9]{2}$' order by item limit ${n-264})`)
 assert.equal(await val('count(*)::int from catalog_prices'),264)
 await db.exec(draft.slice(0,draft.lastIndexOf('rollback;')))
 assert.equal(await version(),'241')
 assert.equal(await val('count(*)::int from catalog_prices where stock=0'),272)
 await login(user)
 await denied("player_action('buy','i:0')")
 await denied("player_action('buy','i:54')")
 assert.equal((await val('my_profile()')).money,0)
 await login(admin)
 const row=await val("player_action('buy','i:54')")
 assert.equal(row.money,0)
 assert.ok(row.items.some(i=>i.item_id==='i:54'&&i.qty===1))
 await db.exec('rollback')
 assert.equal(await version(),'220')
 assert.equal(await val('count(*)::int from catalog_prices'),264)
 console.log('220 → 241 rehearsal: catalog preservation, guards, free admin purchase, user denials and rollback passed')
}catch(e){console.error(e.message,e.position,e.where);process.exitCode=1}
finally{await db.close()}
