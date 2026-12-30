import assert from 'node:assert/strict'
import {features,permissions,protocol,schemaVersion} from '../../web/src/compatibility.ts'

export async function verifyContract(db){
  const report=async()=>(await db.query('select public.ajit_capabilities() r')).rows[0].r;
  const check=async(sql,blocked)=>{
    await db.exec('begin;'+sql+';set local role authenticated');
    try{
      const r=await report();
      assert.equal(r.complete,false,sql);
      assert.equal(r.schema_version,null,sql);
      assert.deepEqual(permissions(r,true),new Set(features.filter(k=>!blocked.includes(k))),sql);
    }finally{await db.exec('rollback')}
  };
  await db.exec('set role anon');
  await assert.rejects(report,/permission denied/);
  await db.exec('set role authenticated');
  const r=await report();
  assert.equal(r.protocol,protocol);
  assert.equal(r.schema_version,schemaVersion);
  assert.equal(r.complete,true);
  assert.deepEqual(permissions(r,false),new Set(features));
  await db.exec('reset role');
  await check('alter table sessions_race drop column checkpoint',['race']);
  await check('alter table stunt_rewards rename to old_rewards',['race']);
  await check('alter table catalog_prices drop column box_tier',['open']);
  await check("delete from catalog_prices where item='b:4'",['craft','open']);
  await check("delete from catalog_prices where item='i:396'",['register','equip']);
  await check('revoke execute on function box_action from authenticated',['craft','open','workshop']);
  await check('alter function bank_move rename to old_bank',['bank']);
  await check('create function race_action(op text) returns void language sql as $$select$$',['race']);
  await check('create or replace function equip_player(ids int[],active boolean[]) returns void language sql security definer as $$select$$',['equip','adminShop']);
  await check('alter table profiles disable trigger trg_profiles_nickname_policy',['register','rename']);
  console.log('PASS: current contract, anon denied, 10 partial schemas');
}
