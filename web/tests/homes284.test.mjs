import test from "node:test";
import assert from "node:assert/strict";
import {activeGuards,stairBounds,slideRoom,doorReached} from "../src/roomMotion.ts";
import {suites} from "../src/themes.ts";
import {hipNames,names,price} from "../src/itemNames.ts";
import {records} from "../src/classification.ts";

test("five houses have fifteen distinct plans with clear landings, stairs and door",()=>{
  assert.deepEqual(suites.map(v=>v.length),[1,2,3,4,5]);
  const plans=suites.flat();
  assert.equal(new Set(plans.map(([n])=>n)).size,15);
  assert.equal(new Set(plans.map(([,p])=>JSON.stringify(p.map(([,x,z])=>[x,z])))).size,15);
  const seen=new Set();
  for(const [,plan] of plans){
    const cells=new Set();
    for(const [id,x,z] of plan){
      assert(names[id]&&id>=12&&Math.abs(x)<=4&&Math.abs(z)<=4);
      assert(x!==0||z<2);
      assert(!cells.has(x+","+z));cells.add(x+","+z);seen.add(id);
    }
  }
  assert.equal(hipNames.length,18);
  hipNames.forEach((name,i)=>{
    const id=24+i,r=records.get("d:"+id);
    assert(seen.has(id)&&r.sources.shop&&price(id)>0);
    assert.equal(r.name,name);assert.equal(r.price,price(id));
  });
});
test("only grounded inward approaches in the opening reach the door",()=>{
  for(const x of [-.8,0,.8])assert(doorReached(x,6.31,6.51,0,0,-.20));
  for(const args of [[1,6,6.2,0,0,-.2],[0,6,5.8,0,0,.2],[0,6,6.3,1,0,-.3],[0,6,6,0,.3,0]])
    assert(!doorReached(...args));
});
test("walking and diagonal sweeps stop at rails, only high jumps clear them",()=>{
  for(const d of [.85,1.35,1.68])for(const s of [-1,1])for(const k of ["x","z"]){
    const half=5*d+1.32,other=k==="x"?"z":"x";
    const guards=stairBounds([{[k]:5*s,[other]:0,step:5}],d,.28,half,half);
    for(const [jump,dy,clear] of [[false,0,false],[false,1,false],[true,.75,false],[true,.91,true]]){
      const p={[k]:5*s*d,[other]:0};
      slideRoom(p,k==="x"?-s*d:.15,k==="z"?-s*d:.15,activeGuards(guards,1.4+dy,jump),half,half);
      assert.equal(Math.abs(p[k])<4.5*d,clear,JSON.stringify({d,s,k,p,dy,guards}));
    }
    const p={[k]:5*s*d,[other]:0};
    slideRoom(p,k==="x"?s:0,k==="z"?s:0,activeGuards(guards,1.4,false),half,half);
    assert(Math.abs(p[k])<5.52*d);
  }
});
