import test from 'node:test'
import assert from 'node:assert/strict'
import {CapabilityGate,features,permissions,protocol,schemaVersion,unavailable} from '../src/compatibility.ts'

const current={protocol,contract_version:schemaVersion,schema_version:schemaVersion,
  features:Object.fromEntries(features.map(k=>[k,true]))};
const gate=new CapabilityGate();
let sent=0;
const send=(name,op,code)=>gate.send(name,{op},async()=>{sent++;return {error:code?{code}:null}});
const blocked=(...args)=>assert.rejects(send(...args),{message:unavailable});

test('legacy beta true and unknown versions never send new operations',async()=>{
  for(const data of [null,{},true,{...current,protocol:9},{...current,schema_version:219},{...current,contract_version:221}]){
    gate.allowed=permissions(data,true);
    const before=sent;
    for(const args of [['race_action','start'],['box_action','craft'],['box_action','open'],['box_action','workshop'],
      ['market_action','family'],['equip_player'],['register_player'],['rename_player'],['gm_task'],['unknown']])await blocked(...args);
    assert.equal(sent,before);
    for(const args of [['my_profile'],['player_action','mine'],['market_action','refresh'],['bank_move'],['say']])await send(...args);
    assert.equal(sent,before+5);
  }
  assert.equal(permissions(null,false).size,0);
});
test('partial contract overrides beta and only explicit true enables a feature',async()=>{
  gate.allowed=permissions({...current,schema_version:null,features:{open:'true',craft:true,bank:true}},true);
  await blocked('box_action','open');
  await blocked('box_action','typo');
  await blocked('race_action','start');
  await send('box_action','craft');
  await send('bank_move');
});
test('schema drift stops repeats without suppressing unrelated RPCs or business errors',async()=>{
  gate.allowed=permissions(current,false);
  assert.equal(gate.allowed.size,features.length);
  await blocked('box_action','open','PGRST202');
  const before=sent;
  await blocked('box_action','open');
  assert.equal(sent,before);
  await send('box_action','workshop');
  assert.equal((await send('bank_move',null,'P0001')).error.code,'P0001');
  await send('bank_move');
});
