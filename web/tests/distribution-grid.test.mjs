import test from "node:test";
import assert from "node:assert/strict";
import {above,TURN,LAYER,MAX_LAYERS,supported,eachTile,center,footprint,legacyCells,FIRST_FLOOR} from "../src/grid.ts";
import {items,byKey,defaults,saveRules,validate,channels,enabled,eventPool,boxReward,mineReward,pool} from "../src/itemDistribution.ts";
import {samples} from "../src/gear.ts";
import {kinds} from "../src/economy.ts";
import {names} from "../src/itemNames.ts";

test("centred cross, partial contact, no overhang without support and persistence",()=>{
  const cells=new Map(),base=1314;
  eachTile(base,k=>cells.set(k,base));
  const cross=above(base,true);
  assert.equal(footprint(cross).side,true);
  assert.equal(center(cross).x,center(base).x);
  assert.equal(center(cross).z,center(base).z);
  assert(supported(cross,cells));
  assert(!supported(cross,cells,base));
  assert(supported(cross+36,cells));
  assert(!supported(cross+72,cells));
  assert(!supported(TURN,cells));
  assert.equal(above((MAX_LAYERS-1)*LAYER+base,true),-1);
  eachTile(cross,k=>cells.set(k,cross));
  assert(supported(above(cross,true),cells));
  assert.deepEqual(footprint(JSON.parse(JSON.stringify(cross))),footprint(cross));
});
test("original running bond still builds around the doorway",()=>{
  const tiles=new Map();
  for(const id of legacyCells(FIRST_FLOOR)){
    assert(supported(id,tiles),String(id));
    eachTile(id,k=>tiles.set(k,id));
  }
});
test("complete, unique registry and independent switches including empty pools",()=>{
  globalThis.localStorage={setItem(){}};
  assert.equal(items.length,byKey.size);
  assert.equal(items.length,465);
  for(const key of [...kinds,...samples.map((_,i)=>"i:"+i),...names.map((_,i)=>"d:"+i)])assert(byKey.has(key));
  const rules=defaults();
  assert.throws(()=>validate({...rules,rope:{shop:"false"}}));
  assert.throws(()=>validate({}));
  for(const row of Object.values(rules))for(const c of channels)row[c]=false;
  saveRules(rules);
  assert.equal(mineReward(),undefined);
  assert.equal(boxReward(5),undefined);
  for(const c of channels){
    for(const k of channels)rules.rope[k]=k===c;
    saveRules(rules);
    for(const k of channels)assert.equal(enabled("rope",k),k===c);
    assert.equal(pool(c).length,1);
    assert.equal(mineReward()?.key,c==="mine"?"rope":undefined);
    assert.equal(boxReward(1)?.key,c==="box"?"rope":undefined);
    assert.equal(eventPool().length,Number(c==="event"));
  }
  saveRules(defaults());
  assert(!pool("shop").some(i=>i.category==="운영자"));
});
