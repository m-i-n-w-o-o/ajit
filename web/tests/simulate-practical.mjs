import assert from "node:assert/strict";
import {at,point,practical,practicalLength,practicalStep,slalom,taskAt,exams} from "../src/tracks.ts";
import {failed} from "../src/circuit.ts";

for(const steer of [true,false]){
  let s=0,x=0,v=0,hits=0,contact=false,time=0,next=0;
  const dt=1/120;
  console.log(steer?"Slalom":"No steering","120Hz | seconds | meters | x | y | z | lateral | hits");
  while(s<practicalLength&&!failed(hits,time*1000)){
    const target=steer&&taskAt(s).id===4?-.65*Math.cos(Math.PI*(s-slalom.start)/4.5):0;
    const step=practicalStep(s,x,contact,Math.min(4.5,v+4*dt),(x-target)*18,dt);
    ({s,x,contact,speed:v}=step);
    hits+=Number(step.hit);
    time+=dt;
    if(s>=next||step.hit||s===practicalLength){
      const p=point(at(practical,s),x);
      console.log(exams[taskAt(s).id],...[time,s,p.x,p.y,p.z,x].map(n=>n.toFixed(4)),hits);
      next=Math.floor(s)+1;
    }
  }
  assert.equal(hits,steer?0:3);
  assert.equal(s===practicalLength,steer);
}
