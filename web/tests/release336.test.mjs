import {test,assert,src,methods} from './checks326.mjs';
import {practical,at,point,coneStations,practicalLength,slalom,taskAt,tasks,examContact,guideTarget,practicalLine,tyreHalf} from '../src/tracks.ts';
import {driveBike,BIKES} from '../src/bikes.ts';
import {raceTime,guideAssist,veteranBuff} from '../src/circuit.ts';
function simulate(skill,days=0){
  let s=0,lat=0,contact=false,speed=0,heading=Math.PI,hits=0,time=0,max=0;
  const dt=1/60,bike=BIKES[0];
  for(;time<75&&s<340&&hits<3;time+=dt){
    const pos=point(at(practical,s),lat);
    const aim=Math.min(340,s+1.25);
    const lane=taskAt(aim).id===4?-.68*Math.cos(Math.PI*(aim-slalom.start)/5.5):0;
    const target=point(at(practical,aim),lane);
    const yaw=skill?-Math.atan2(target.x-pos.x,target.z-pos.z):-Math.atan2(at(practical,s).t.x,at(practical,s).t.z)+.045;
    const ride=driveBike(bike,speed,heading,{moveZ:-.64,moveX:0,yaw},dt,time*1000,
      {assist:guideAssist(days),target:guideTarget(s,lat)},veteranBuff(100,100+days*86400000));
    heading=ride.heading;
    const p=new THREE.Vector3().copy(pos);
    world.slide(p,ride.dx,ride.dz,solids);
    const next=examContact(s,p.x,p.z,contact);
    s=next.s;lat=next.x;max=Math.max(max,Math.abs(lat));contact=next.contact;
    speed=ride.speed*(next.hit?.5:1);hits+=+next.hit;
  }
  return {time,hits,s,max,lat};
}
test("336 shared camera-relative steering and continuous course projection",()=>{
  assert.match(src("arena.ts"),/rotation.set\(0,Math.atan2\(t.x,t.z\),0\)/);
  assert.equal(practicalLength,340);assert.equal(raceTime(false),75000);
  assert(tasks.every(t=>t.span/2-tyreHalf-practicalLine>=.5));
  assert.equal(coneStations.length,10);
  assert(coneStations.slice(1).every((s,i)=>s-coneStations[i]>=5.5-1e-9));
  assert.deepEqual([0,1,7,30,90].map(guideAssist),[0,.1,.25,.45,.45]);
  assert.equal(src("main.ts").split("driveBike(").length,3);
  assert(src("main.ts").includes("this.world.slide(local,ride.dx,ride.dz"));
  assert(!src("arena.ts").includes("practicalStep("));
  assert.match(src("main.ts"),/stuntRide\)this.circuit.camera.*else this.updateCamera/);
  const skilled=simulate(true),fixed=simulate(false),guided=simulate(false,30);
  console.log({skilled,fixed,guided});
  assert(skilled.time<75&&skilled.s===340&&skilled.hits<3);
  assert(guided.hits<fixed.hits&&guided.max<fixed.max);
});

import {yardWall,bikes,gap} from '../src/grounds.ts';
import {passable} from '../src/bridge.ts';
import {rotate} from '../src/frontage.ts';
import * as THREE from 'three';
const solids=[...yardWall,bikes[1],{x:-4,z:-.9,w:1.05,d:.95}];
const world=methods('world.ts','  readonly limit=117','  ceilingLimit(',{rotate,passable,THREE});
test('336 complete driving envelope fits inside the existing exam fence',()=>{
  let clear=Infinity;
  for(const {s,p} of practical){
    const r=taskAt(s).span/2;
    for(const wall of yardWall)clear=Math.min(clear,gap(wall,{x:p.x,z:p.z,w:r,d:r}));
  }
  console.log({clear});assert(clear>.34);
});
