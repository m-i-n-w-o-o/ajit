import {licenseFrameAt,stuntFrameAt,steer,point,examLength,length,apex,lead,loopEnd,downhillEnd,runIn} from "../src/tracks.ts";
import {advance,finish,failed,fell,journal} from "../src/circuit.ts";
import {BIKES} from "../src/bikes.ts";
import assert from "node:assert/strict";
const fmt=n=>n.toFixed(4),dt=1/120;
function log(...args){console.log(args.map(a=>typeof a==="number"?fmt(a):a).join(" | "))}
console.log("LICENSE 120Hz\nt | s/L | x | z | heading° | lateral | hits | speed");
let s=0,v=0,x=0,time=0,hits=0,contact=false,teleports=0,prev=point(licenseFrameAt(0)),next=0;
while(s<examLength&&!failed(hits,time*1000)){
  v=Math.min(6,v+5*dt);
  const step=steer(x,contact,v,.12*Math.cos(s*.55),dt);
  s=Math.min(examLength,s+step.ds);x=step.x;contact=step.contact;v=step.speed;time+=dt;
  hits+=+step.hit;
  const f=licenseFrameAt(s),p=point(f,x);
  if(Math.hypot(p.x-prev.x,p.z-prev.z)>1.5*v*dt)teleports++;
  if(s>=next||s===examLength){
    log(time,s/examLength,p.x,p.z,Math.atan2(f.t.x,f.t.z)*180/Math.PI,x,hits,v);next++;
  }
  prev=p;
}
assert(!hits&&!teleports&&time<60&&s===examLength);
console.log("FINISH hits=0 teleports=0\nSTUNT 120Hz\nt | % | y | tangent.y | normal.y | lateral | speed | fell | phase");
s=v=time=0;
const checkpoints=[...new Set([0,runIn,lead,apex,loopEnd,downhillEnd,length,...Array.from({length:32},(_,j)=>(j+1)*2)])].sort((a,b)=>a-b);
for(const target of checkpoints){
  while(s<target){
    v=advance(s,v,BIKES[3],1,dt);
    assert(v>0);
    s+=v*dt;time+=dt;
  }
  const f=stuntFrameAt(target);
  log(time-(s-target)/(v||1),target/length*100,f.p.y,f.t.y,f.n.y,0,v,String(fell(0)),
    target===apex?"inverted":target<runIn?"start":target<lead?"ramp":target<apex?"up":target<loopEnd?"down":target<downhillEnd?"descent":"exit");
}
const b=journal(0),prize=finish(b,{id:"driver",name:"driver",ms:time*1000,at:10000},BIKES[3],1);
assert.equal(prize,50000);
console.log("FINISH reverse=0 falls=0 duo prize="+prize);
