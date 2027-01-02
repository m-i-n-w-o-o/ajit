import {setup} from './setup.mjs'
import {execFileSync} from 'node:child_process'
import {extensions} from './contract.mjs'
import {permissions,features} from '../../web/src/compatibility.ts'
import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db=new PGlite();
const id='10000000-0000-0000-0000-000000000001';
const other='20000000-0000-0000-0000-000000000002';
try{
await setup(db,id,other);
const migrations=new URL('../migrations/',import.meta.url);
const files=fs.readdirSync(migrations).sort();
for(const name of files.slice(0,3)){
 const sql=execFileSync('git',['show','39d5b365c2e9037ef3680a5277c5a758b9d444be:supabase/migrations/'+name],{encoding:'utf8',cwd:migrations});
 await db.exec(sql.replace('create extension if not exists pgcrypto;',''));
}
assert.equal((await db.query('select beta_ready() ok')).rows[0].ok,true);
await db.exec(fs.readFileSync(new URL(files[3],migrations),'utf8'));
const report=async()=>(await db.query('select ajit_capabilities() r')).rows[0].r;
const old=permissions(await report(),true);
console.log('legacy enabled',Array.from(old));
for(const key of ['profile','bank','player','market','chat'])assert(old.has(key),key);
for(const key of ['race','craft','open','workshop','equip','register','createFamily','gm'])assert(!old.has(key),key);
const patch=fs.readFileSync(new URL('../upgrades/39d5b36-to-1a61379.sql',import.meta.url),'utf8');
await db.exec(`insert into profiles(id,nickname,money,xp,bank,appearance,has_motorcycle_license)
 values('${id}','검증마을',123456,77,'[{"kind":"brick","amount":3}]','{"hair":3,"face":2,"skin":1,"basic":3,"gender":"male"}',true);
insert into inventory(user_id,item_id,qty) values('${id}','brick',222),('${id}','i:395',1);
insert into families(name,owner_id,warehouse) values('기존팸','${id}','{"brick":333}');
insert into family_members(family_id,user_id,can_build) select id,owner_id,true from families;
insert into plots(plot_no,family_id,winning_bid,building_data) select 2,id,60000,'{"height":3}' from families;
insert into sessions_race(user_id,stunt,bike) values('${id}',true,'i:395');`);
await assert.rejects(db.exec(patch),/Active or unrecognized/);await db.exec('rollback');
console.log('active session blocked');
await db.exec("update sessions_race set started=now()-interval '1 day'");
const snapshot=async()=>Promise.all(['profiles','inventory','families','family_members','plots','sessions_race'].map(async t=>
 (await db.query('select '+(t==='sessions_race'?'user_id,stunt,bike,started':'*')+' from '+t+' order by 1')).rows));
const before=await snapshot();
const tamper=patch.replace('do $verify$',"update profiles set money=0; do $verify$");
await assert.rejects(db.exec(tamper),/asset data changed/);
await db.exec('rollback');
assert.deepEqual(before,await snapshot());
await db.exec(patch);
assert.deepEqual(before,await snapshot());
await db.exec(`insert into license_passes(user_id,nickname,elapsed_ms,passed_at) values
 ('${id}','검증마을',51000,'2026-12-02T00:00:00Z'),('${id}','검증마을',52000,'2026-12-01T00:00:00Z')`);
for(const file of files.slice(4))await db.exec(fs.readFileSync(new URL(file,migrations),"utf8"));
const expected=structuredClone(before);
for(const row of expected[0])Object.assign(row,{bag_stage:0,bag_small:false,bag_large:false,license_acquired_at:new Date("2026-12-01T00:00:00Z")});
for(const row of expected[2])row.join_mode='auto';
assert.deepEqual(expected,await snapshot());
const upgraded=await report();
console.log('after upgrade',upgraded);
assert.equal(upgraded.complete,true);
assert.deepEqual(permissions(upgraded,false),new Set([...features,...extensions]));
await assert.rejects(db.exec(patch),/Unexpected version/);
await db.exec('rollback');
console.log('PASS: active session, forced asset loss, repeat refused, data identical');
}finally{await db.close()}
