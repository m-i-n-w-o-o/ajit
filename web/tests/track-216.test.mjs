import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {advance,fell,finish,journal,failed} from "../src/circuit.ts";
import {BIKES} from "../src/bikes.ts";
import * as m from "../src/tracks.ts";
const {license,stunt,point,examLength,length,lead,loopEnd,half,apex,limit}=m;
const V=a=>new T.Vector3(a.x,a.y,a.z);
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol,a+" vs "+b);
const angle=(a,b)=>V(a).angleTo(V(b))*180/Math.PI;
const rot=f=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(f.r),V(f.n),V(f.t)));
test("exam arc spacing, radius, bend and separation",()=>{
  let spacing=0,bend=0,k=0,min=Infinity;
  assert(examLength>=45&&examLength<=60);
  for(const [i,f] of license.entries()){
    for(const side of [-half,half]){
      const p=point(f,side);
      assert(Math.abs(p.x)<=7&&p.z>=-34&&p.z<=1e-6);
      assert(p.z<-1||p.x>-1.8);
    }
    if(!i)continue;
    const prev=license[i-1],d=f.s-prev.s,a=angle(f.t,prev.t);
    spacing=Math.max(spacing,d);bend=Math.max(bend,a);k=Math.max(k,a*Math.PI/180/d);
    for(const g of license)if(f.s-g.s>=3)min=Math.min(min,V(f.p).distanceTo(g.p));
  }
  console.log({examLength,spacing,bend,k,min});
  assert(spacing<=.25&&bend<=3&&k<=1/2.2&&min>=3);
});
test("shared deck vertices and stripe datums",()=>{
  for(const profile of [m.surface,m.stripe(-1),m.stripe(1)]){
    const {vertices,indices}=m.ribbon(license,profile);
    assert.equal(vertices.length,license.length*6);assert.equal(indices.length,(license.length-1)*6);
    const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
    const dirs=[];
    for(let j=0;j<license.length*2;j++){
      const p=new T.Vector3().fromBufferAttribute(g.attributes.position,j);
      const i=j>>1;
      near(m.signedLateralOffset(license[i],p),profile[j%2][0],.001);
      assert(g.attributes.normal.getY(j)>=.999);
      if(i){
        dirs[j]=p.sub(new T.Vector3().fromBufferAttribute(g.attributes.position,j-2));
        if(i>1)assert(angle(dirs[j],dirs[j-2])<=3);
      }
    }
  }
  near(m.stripe(1)[0][0]-m.RIDER_HALF,limit);near(limit,.53);
});
test("arc progression, repeated contacts, no teleport",()=>{
  for(const mode of ["center","safe","touch"]){
    let s=0,x=mode==="center"?0:limit-.05,hits=0,touching=false,maxRatio=0;
    for(let i=0;i<3600&&s<examLength&&!failed(hits,i*1000/60);i++){
      const prev=point(m.licenseFrameAt(s),x);
      const desired=i%20<10?limit+.02:limit-.12;
      const a=m.steer(x,touching,4,mode==="touch"?Math.sign(desired-x):0,1/60);
      x=a.x;touching=a.contact;hits+=+a.hit;s+=a.ds;
      maxRatio=Math.max(maxRatio,V(prev).distanceTo(point(m.licenseFrameAt(s),x))/(4/60));
      if(a.hit)near(a.speed,2);
    }
    console.log({mode,hits,maxRatio});assert(maxRatio<=1.5);
    assert.equal(hits,mode==="touch"?3:0);assert.equal(s>=examLength,mode!=="touch");
  }
});
test("stunt frame continuity and 3D orientation",()=>{
  let maxTurn=0,maxError=0,maxSlope=0;
  assert(stunt.length>=401);
  for(const [i,f] of stunt.entries()){
    const q=rot(f);
    for(const v of [f.r,f.n,f.t])near(V(v).length(),1);
    near(V(f.n).dot(f.t),0);
    maxError=Math.max(maxError,angle(f.t,new T.Vector3(0,0,1).applyQuaternion(q)),angle(f.n,new T.Vector3(0,1,0).applyQuaternion(q)));
    if(i){
      const d=f.s-stunt[i-1].s;assert(d>=.15&&d<=.25);
      maxTurn=Math.max(maxTurn,q.angleTo(rot(stunt[i-1]))*180/Math.PI);
    }
    if(f.s<lead||f.s>loopEnd)maxSlope=Math.max(maxSlope,Math.asin(Math.abs(f.t.y))*180/Math.PI);
  }
  console.log({length,samples:stunt.length,maxTurn,maxError,maxSlope});
  assert(maxError<=.01&&maxTurn<=4&&maxSlope<=20);
  for(const s of [0,m.runIn,lead,loopEnd,m.downhillEnd,length])near(m.stuntFrameAt(s).t.z,-1);
  near(V(stunt[0].p).length(),0);near(stunt.at(-1).p.y,0);
  const top=m.stuntFrameAt(apex);near(top.p.y,m.rise+2*m.radius,.02);near(top.t.y,0);
  assert(top.n.y<=-.999&&m.stuntFrameAt(lead-2).t.y>0&&m.stuntFrameAt(loopEnd+2).t.y<0);
});
test("stunt nonlocal pairs and lane edge clearance",()=>{
  let pairs=0,bad=0,edge=Infinity;
  for(const a of stunt)for(const b of stunt){
    if(b.s-a.s<2)continue;
    pairs++;
    if(Math.abs(a.p.y-b.p.y)<1.8&&Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)<.3)bad++;
    if(a.s<lead&&b.s>=apex||a.s<=apex&&b.s>loopEnd){
      for(const side of [-half,half])for(const other of [-half,half]){
        const l=point(a,side),r=point(b,other);
        if(Math.abs(l.y-r.y)<1.8)edge=Math.min(edge,Math.hypot(l.x-r.x,l.z-r.z));
      }
    }
  }
  console.log({pairs,bad,edge});assert.equal(bad,0);assert(edge>=.3);
});
test("trestle beam boxes vs rideable deck surfaces",()=>{
  let ground=0,bad=0,low=Infinity;
  const {vertices,indices}=m.ribbon(stunt,[[-.85,0],[.85,0],[.85,-.12],[-.85,-.12],[-.85,0]]);
  for(const {a,b,size} of m.trestles()){
    const d=V(b).sub(a),len=d.length();d.normalize();
    const x=new T.Vector3().crossVectors(Math.abs(d.y)>.98?new T.Vector3(0,0,1):new T.Vector3(0,1,0),d).normalize();
    const mat=new T.Matrix4().makeBasis(x,d.clone().cross(x),d).setPosition(V(a).lerp(b,.5));
    const box=new T.Box3().setFromCenterAndSize(new T.Vector3(),new T.Vector3(size,size,len));
    const bottom=box.clone().applyMatrix4(mat).min.y+m.thickness;
    low=Math.min(low,bottom);if(bottom<1e-6)ground++;
    mat.invert();
    const vs=Array.from({length:vertices.length/3},(_,i)=>new T.Vector3().fromArray(vertices,i*3).applyMatrix4(mat));
    const tri=new T.Triangle();
    for(let j=0;j<indices.length;j+=3)if(box.intersectsTriangle(tri.set(vs[indices[j]],vs[indices[j+1]],vs[indices[j+2]])))bad++;
  }
  console.log({ground,bad,low});assert(low>=-.001&&ground>=6&&bad===0);
});
test("acceleration at apex, forward traversal and duo prize",()=>{
  const accel=BIKES.map(b=>advance(apex,0,b,1,.1)*10);
  near(accel[0],5.5);near(accel.at(-1),23);assert(accel.every(v=>v>0));
  for(const b of BIKES){
    let s=0,v=0;
    for(let i=0;i<3600&&s<length;i++){v=advance(s,v,b,1,1/60);assert(v>0&&!fell(0));s+=v/60}
    assert(s>=length);
  }
  const b=journal(0),e={id:"rider",name:"rider",at:1000,ms:3000};
  assert.equal(finish(b,e,BIKES[3],1),50000);assert.equal(finish(b,e,BIKES[3],1),0);
});

test("Korean motorcycle test yard: four separate tasks, no overlapping lanes",()=>{
  const {tasks,at,practical,coneStations,practicalLength}=m;
  const [turn,s,bridge,cones]=tasks.filter(t=>t.id>=1&&t.id<=4);
  assert.deepEqual([turn.span,s.span,bridge.span,cones.span],[1,1,.4,3]);
  const start=at(practical,turn.start).p,end=at(practical,turn.end).p;
  near(end.x-start.x,10);near(start.z-end.z,6);
  near(s.end-s.start,5.5*1.5*Math.PI);
  near(bridge.end-bridge.start,15.8);near(at(practical,bridge.start+.4).p.y,.05);
  near(cones.end-cones.start,27);assert.equal(coneStations.length,5);
  for(let i=1;i<5;i++)near(coneStations[i]-coneStations[i-1],4.5);
  const samples=practical.filter((_,i)=>i%3===0);
  for(const f of samples)for(const g of samples){
    if(g.s-f.s<5)continue;
    assert(Math.hypot(g.p.x-f.p.x,g.p.z-f.p.z)>(m.taskAt(g.s).span+m.taskAt(f.s).span)/2);
  }
  assert(practicalLength>100);
});
test("practical exam: steer alternating sides, reject a straight run",()=>{
  for(const follow of [true,false]){
    let s=0,v=0,x=0,hits=0,contact=false,t=0;
    while(s<m.practicalLength&&!failed(hits,t*1000)){
      v=Math.min(4.5,v+4/60);
      const target=follow&&m.taskAt(s).id===4?-.65*Math.cos(Math.PI*(s-m.slalom.start)/4.5):0;
      const step=m.practicalStep(s,x,contact,v,Math.max(-1,Math.min(1,(x-target)*18)),1/60);
      ({s,x,contact,speed:v}=step);hits+=+step.hit;t+=1/60;
    }
    console.log({follow,hits,t,s});
    assert.equal(hits,follow?0:3);assert.equal(s>=m.practicalLength,follow);
  }
});
