import test from "node:test";
import assert from "node:assert/strict";
import {pool,enabled} from "../src/itemDistribution.ts";
import {tools,swingDuration} from "../src/tools.ts";
import {toolMesh} from "../src/toolMesh.ts";
import {stats,starterTool,samples} from "../src/gear.ts";
import {plotPositions,signPose,charterPrice} from "../src/plots.ts";
import {courseVehicle,licensed} from "../src/bikes.ts";
import {failed,veteranBuff} from "../src/circuit.ts";
import {practicalLength,tasks,coneStations} from "../src/tracks.ts";

test("292 grants stay out of both regular and administrator storefronts",()=>{
  for(const admin of [true,false])assert(!pool("shop",admin).some(i=>!i.price||i.grade==="기본"));
  for(const key of ["i:"+starterTool,"family","rename","hoe",...Array.from({length:6},(_,i)=>"i:"+(396+i))])
    assert.equal(enabled(key,"shop"),false);
});
test("293 paid tools have three ascending tiers per shape, distinct models and working stats",()=>{
  assert.equal(tools.length,21);
  for(let shape=0;shape<7;shape++){
    const set=tools.filter(t=>t.shape===shape);
    assert.equal(new Set(set.map(t=>t.material)).size,3);
    for(const t of set){
      assert(enabled("i:"+t.id,"shop"));
      assert.equal(samples[t.id].slot,2);
      const w={selected:[-1,-1,t.id],equipped:[false,false,true]};
      assert.deepEqual(stats(w),[0,t.power,t.luck,0]);
      assert(toolMesh(t.id).children.length>0);
      if(t.tier){
        const prev=set[t.tier-1];
        assert(t.price>prev.price&&t.power>prev.power&&t.luck===0&&t.speed===prev.speed+1&&swingDuration(t.id)<swingDuration(prev.id));
      }
    }
  }
});
test("294–297 fees, legacy passes, unique plots and front normals",()=>{
  assert.deepEqual([0,1,2].map(i=>charterPrice(i)),[50000,100000,200000]);
  assert.deepEqual([0,1,2].map(i=>charterPrice(i,true)),[0,50000,150000]);
  const lots=plotPositions();
  assert.equal(new Set(lots.map(p=>p.x+","+p.z)).size,50);
  for(const p of lots){
    const {x,z,yaw}=signPose(p);
    assert(Math.abs((-x*Math.sin(yaw)-z*Math.cos(yaw))/Math.hypot(x,z)-1)<1e-12);
    assert(Math.abs(Math.hypot(x-p.x,z-p.z)-5.9)<1e-8);
    const built=signPose(p,{hx:7,hz:7});
    assert(Math.max(Math.abs(built.x-p.x),Math.abs(built.z-p.z))>7);
  }
});
test("298–299 loans never authorize unlicensed field use",()=>{
  assert.equal(courseVehicle(true,0,true).loan,true);
  assert.equal(courseVehicle(true,0,false).loan,false);
  assert.equal(courseVehicle(false,0).loan,true);
  for(let i=1;i<=4;i++){
    assert.equal(courseVehicle(false,i).style,i);
    assert.equal(courseVehicle(false,i).loan,false);
    assert(!licensed(i,false)&&licensed(i,true));
  }
});
test("300 course, timers and full days since passenger licence",()=>{
  assert.equal(practicalLength,340);
  assert.deepEqual(tasks.map(t=>t.id).filter(Boolean),[1,2,3,4,5,6]);
  assert.equal(coneStations.length,10);
  assert(!failed(2,74999)&&failed(0,75000)&&failed(3,0));
  assert(!failed(2,59999,true)&&failed(0,60000,true));
  const day=86400000;
  assert.deepEqual([0,1,6,7,29,30,100].map(n=>veteranBuff(day,(1+n)*day)),[0,.15,.15,.25,.25,.35,.35]);
  assert.equal(veteranBuff(undefined),0);
});

import {toolAvailability} from "../src/itemDistribution.ts";
import {permissions,featureFor} from "../src/compatibility.ts";
test("server extensions stay off unless explicitly advertised",()=>{
  assert.equal(featureFor("create_charter"),"familyCharter");
  const contract={protocol:1,contract_version:241,schema_version:241,features:{}};
  for(const k of ["familyCharter","toolTiers"]){
    assert(!permissions(contract,true).has(k));
    assert(permissions({...contract,features:{[k]:true}},true).has(k));
  }
  try{
    toolAvailability(()=>false);
    for(const t of tools)assert(!enabled("i:"+t.id,"shop"));
  }finally{toolAvailability(()=>true)}
});
