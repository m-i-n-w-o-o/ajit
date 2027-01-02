// Local (metres), +Z model forward. Only the builders below evaluate the
// design curves. Meshes, controls, contact tests and poses use arc distance.
export type V={x:number;y:number;z:number};
export type Frame={s:number;p:V;t:V;n:V;r:V;pitch:number};
export const width=1.8,LINE_W=.12,RIDER_HALF=.25,limit=width/2-LINE_W-RIDER_HALF;
export const radius=4.8,rise=1.9,offset=3.4,runIn=11;
const pi=Math.PI,up={x:0,y:1,z:0};
const unit=({x,y,z}:V)=>{const d=Math.hypot(x,y,z);return {x:x/d,y:y/d,z:z/d}};
const cross=(a:V,b:V)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const lerp=(a:number,b:number,q:number)=>a+(b-a)*q;
const mix=(a:V,b:V,q:number)=>({x:lerp(a.x,b.x,q),y:lerp(a.y,b.y,q),z:lerp(a.z,b.z,q)});
const dist=(a:V,b:V)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function frame(s:number,p:V,tangent:V,normal:V,pitch=0):Frame{
  const t=unit(tangent),r=unit(cross(normal,t));
  return {s,p,t,n:cross(t,r),r,pitch};
}
export function at(path:Frame[],s:number):Frame{
  let lo=0,hi=path.length-1;
  if(s<=0)return path[0];
  if(s>=path[hi].s)return path[hi];
  while(hi-lo>1){const m=(hi+lo)>>1;if(path[m].s<=s)lo=m;else hi=m}
  const a=path[lo],b=path[hi],q=(s-a.s)/(b.s-a.s);
  return frame(s,mix(a.p,b.p,q),mix(a.t,b.t,q),mix(a.n,b.n,q),lerp(a.pitch,b.pitch,q));
}
export function point({p,r,n}:Frame,x=0,y=0):V{
  return {x:p.x+x*r.x+y*n.x,y:p.y+x*r.y+y*n.y,z:p.z+x*r.z+y*n.z};
}
export function signedLateralOffset(f:Frame,p:V){
  return (p.x-f.p.x)*f.r.x+(p.y-f.p.y)*f.r.y+(p.z-f.p.z)*f.r.z;
}
// Constant-curvature arc fillets, integrated analytically from the preceding
// exit tangent. Positive turn bends toward the rider's local +X.
const R=3.6;
const legs=[[10,0],[R*.61,-.61],[R*.61,.61],[5,0],[R*pi,pi],[5,0],[R*.65,.65],[R*.65,-.65],[6,0]];
export const examLength=legs.reduce((s,[d])=>s+d,0);
function exam(s:number){
  let x=0,z=0,a=0,left=s;
  for(const [d,angle] of legs){
    const step=Math.min(left,d),k=angle/d,b=a+k*step;
    x+=k?(Math.cos(b)-Math.cos(a))/k:-step*Math.sin(a);
    z+=k?(Math.sin(a)-Math.sin(b))/k:-step*Math.cos(a);
    a=b;left-=step;if(left<=0)break;
  }
  return frame(s,{x,y:0,z},{x:-Math.sin(a),y:0,z:-Math.cos(a)},up);
}
export const license=Array.from({length:342},(_,i)=>exam(examLength*i/341));
export const course=license.map(({p})=>[p.x,-p.z]);
export const licenseFrameAt=(s:number)=>at(license,s);
export function steer(x:number,contact:boolean,speed:number,axis:number,dt:number){
  const step=speed*dt,side=step*Math.max(-1,Math.min(1,axis))*.48;
  const next=x+side,hit=!contact&&Math.abs(next)>=limit;
  return {x:Math.max(-limit,Math.min(limit,next)),contact:hit||(contact&&Math.abs(next)>=limit-.08),
    hit,speed:hit?speed*.5:speed,ds:Math.sign(step)*Math.sqrt(Math.max(0,step*step-side*side))};
}

const smooth=(q:number)=>q*q*(3-2*q);
const ramp=8,entryZ=-runIn-ramp;
const rail:Frame[]=[];
function section(count:number,sample:(q:number)=>Frame){
  // Invert the dense chord-length table once. Keep exact joins and apex.
  const table:Frame[]=[];
  let s=rail.at(-1)?.s??0;
  for(let j=0;j<=count*12;j++){
    const f=sample(j/(count*12));
    if(j)s+=dist(f.p,table[j-1].p);
    f.s=s;table.push(f);
  }
  for(let j=rail.length?1:0;j<=count;j++)rail.push(at(table,lerp(table[0].s,s,j/count)));
  return s;
}
const straight=(x:number,z:number,d:number)=>(q:number)=>frame(0,{x,y:0,z:z-d*q},{x:0,y:0,z:-1},up,x?2*pi:0);
function slope(down:boolean){
  return (q:number)=>{
    const y=rise*smooth(q),dy=rise*6*q*(1-q);
    return frame(0,{x:down?offset:0,y:down?rise-y:y,z:(down?entryZ:-runIn)-q*ramp},
      {x:0,y:down?-dy:dy,z:-ramp},up,down?2*pi:0);
  };
}
section(69,straight(0,0,runIn));
export const lead=section(51,slope(false));
export const loopEnd=section(190,q=>{
  const a=q*2*pi,c=Math.cos(a),s=Math.sin(a);
  return frame(0,{x:offset*smooth(q),y:rise+radius*(1-c),z:entryZ-radius*s},
    {x:offset*6*q*(1-q)/(2*pi*radius),y:s,z:-c},{x:0,y:c,z:s},a);
});
export const apex=(lead+loopEnd)/2;
export const downhillEnd=section(51,slope(true));
export const length=section(50,straight(offset,entryZ-ramp,8));
export const stunt=rail;
export const stuntFrameAt=(s:number)=>at(stunt,s);
export function loop(s:number){
  const f=stuntFrameAt(s);return {...f,...f.p};
}

// Each profile edge has its own vertex pair for hard cross-section normals.
// Consecutive spans share the pair at the common station.
export type Section=[number,number];
export function ribbon(path:Frame[],profile:Section[]){
  const vertices:number[]=[],indices:number[]=[];
  for(let e=1;e<profile.length;e++){
    for(let i=0;i<path.length;i++){
      const j=vertices.length/3;
      for(const corner of [profile[e-1],profile[e]]){
        const p=point(path[i],...corner);vertices.push(p.x,p.y,p.z);
      }
      if(i)indices.push(j-2,j,j-1,j-1,j,j+1);
    }
  }
  return {vertices,indices};
}
export const half=width/2,thickness=.12;
export const surface:Section[]=[[-half,0],[half,0]];
export const deck:Section[]=[...surface,[half,-thickness],[-half,-thickness],[-half,0]];
export function stripe(side:number):Section[]{
  const mid=side*(half-LINE_W/2);
  return [[mid-LINE_W/2,.012],[mid+LINE_W/2,.012]];
}
export function guard(side:number):Section[]{
  const edge=side*half;
  return [[edge-.04,0],[edge-.04,.45],[edge+.04,.45],[edge+.04,0]];
}

// Anchor tall trestles outside both lanes so their legs and diagonal ties
// never cross the lower return track. Arms terminate at the underside edges.
export type Beam={a:V;b:V;size:number};
export function trestles(){
  const beams:Beam[]=[];
  const beam=(a:V,b:V,size=.105)=>beams.push({a,b,size});
  const stations=[runIn+2.8,runIn+6.1,...[24,65,107,145,180,215,253,295,336].map(angle=>
    stunt.reduce((a,b)=>Math.abs(a.pitch-angle*pi/180)<Math.abs(b.pitch-angle*pi/180)?a:b).s),
    loopEnd+2.2,loopEnd+5.5];
  for(const side of [-1,1]){
    let prev:V|undefined;
    for(const s of stations){
      const f=stuntFrameAt(s),anchor=point(f,side*half,-thickness);
      // Lower arms stop in the central gap; they never span the other lane.
      const inner=side===(s<apex?-1:1)&&f.p.y<rise+radius;
      const end={...anchor,x:inner?offset/2:side>0?-1.35:offset+1.35};
      const foot={...end,y:-thickness};
      beam(anchor,end,.075);beam(foot,end,.125);
      if(prev&&prev.x===end.x&&Math.abs(prev.z-end.z)>.7){
        const y=Math.min(prev.y,end.y)*.83;
        beam({...prev,y},{...end,y},.08);
        beam({...prev,y:0},{...end,y},.055);beam({...prev,y},{...end,y:0},.055);
      }
      prev=end;
    }
  }
  return beams;
}

// Korean class 2 small motorcycle skills test, Road Traffic Act Enforcement
// Rule annex 23 §2. The four marked tasks are linked by unscored access roads.
export const practicalLine=.10,tyreHalf=.06;
export const exams=["연결로","1. 굴절 코스","2. 연속 S자","3. 좁은길 감속","4. 콘 슬라럼","5. 급회전","6. 도착 · 급정거"];
export type Task={id:number;start:number;end:number;span:number};
export const tasks:Task[]=[],practical:Frame[]=[];
function buildExam(){
  let x=0,z=0,yaw=0,s=0;
  function path(id:number,span:number,legs:[number,number][]){
    const start=s;
    for(const [len,turn] of legs){
      const count=Math.ceil(len/.035),k=turn/len;
      for(let i=practical.length?1:0;i<=count;i++){
        const d=len*i/count,a=yaw+k*d;
        const u=s+d-start;
        const y=id===3?.05*Math.min(1,u/.4,Math.max(0,15.8-u)/.4):0;
        const slope=id===3?(u<.4?.125:u>15.4?-.125:0):0;
        const p={x:x+(k?(Math.cos(a)-Math.cos(yaw))/k:-d*Math.sin(yaw)),y,z:z+(k?(Math.sin(yaw)-Math.sin(a))/k:-d*Math.cos(yaw))};
        practical.push(frame(s+d,p,{x:-Math.sin(a),y:slope,z:-Math.cos(a)},up));
      }
      ({x,z}=practical.at(-1)!.p);yaw+=turn;s+=len;
    }
    tasks.push({id,start,end:s,span});
  }
  path(0,3,[[5,0]]);
  // 3 m legs and 10 m between virtual corners, 1 m inner fillet.
  path(1,2.2,[[.5,0],[2.5*pi/2,-pi/2],[5,0],[2.5*pi/2,pi/2],[.5,0]]);
  path(0,3,[[33,0],[8*pi,-pi]]);
  // Two alternating bends return to the original tangent and lateral offset.
  path(2,2.2,[[5.5,-1],[11,2],[11,-2],[11,2],[5.5,-1]]);
  path(0,3,[[6*pi,pi],[10,0]]);
  path(3,1.4,[[.4,0],[15,0],[.4,0]]);
  path(0,3,[[14.5,0],[6*pi,-pi]]);
  path(4,3,[[56.5,0]]);
  path(5,3,[[5*pi,pi],[25,0],[6*pi,-pi]]);
  path(6,3,[[340-s,0]]);
}
buildExam();
export const practicalLength=practical.at(-1)!.s;
export const slalom=tasks.find(t=>t.id===4)!;
export const coneStations=Array.from({length:10},(_,i)=>slalom.start+(i+1)*5.5);
export const taskAt=(s:number)=>tasks.find(t=>s<t.end)??tasks.at(-1)!;
export function practicalStep(s:number,x:number,contact:boolean,v:number,axis:number,dt:number){
  const speed=taskAt(s).id===3?Math.min(3.6,v):v;
  const ds=Math.max(0,speed)*dt,next=Math.min(practicalLength,s+ds),task=taskAt(next);
  const raw=x-Math.max(-1,Math.min(axis,1))*ds*.55;
  const edge=task.span/2-tyreHalf-(task.id===3?0:practicalLine);
  const crossing=coneStations.findIndex(d=>s<d&&next>=d);
  const obstacle=crossing>=0&&raw*(crossing%2?-1:1)<.28;
  const hit=obstacle||(!contact&&Math.abs(raw)>=edge);
  return {s:next,x:Math.max(-edge,Math.min(edge,raw)),contact:Math.abs(raw)>=(contact?edge-.05:edge),
    hit,speed:hit?speed*.5:speed,obstacle};
}

// Project the actual tyre displacement onto nearby segments only. Progress cannot
// jump to another lane even when the return leg passes within a few metres.
export function examContact(s:number,x:number,z:number,contact:boolean){
  let lo=0,hi=practical.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(practical[m].s<s-3)lo=m;else hi=m}
  let best=Infinity,next=s;
  for(let i=lo;i<practical.length-1&&practical[i].s<s+3;i++){
    const a=practical[i],b=practical[i+1],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
    const u=Math.max(0,Math.min(1,((x-a.p.x)*dx+(z-a.p.z)*dz)/(dx*dx+dz*dz)));
    const d=(x-a.p.x-u*dx)**2+(z-a.p.z-u*dz)**2;
    if(d<best){best=d;next=a.s+u*(b.s-a.s)}
  }
  const f=at(practical,next),task=taskAt(next);
  const lat=(x-f.p.x)*f.r.x+(z-f.p.z)*f.r.z;
  const edge=task.span/2-tyreHalf-(task.id===3?0:practicalLine);
  const crossing=coneStations.findIndex(d=>s<d&&next>=d);
  const obstacle=crossing>=0&&lat*(crossing%2?-1:1)<.28;
  const blocked=Math.abs(lat)>=edge;
  const offset=Math.max(-edge,Math.min(edge,lat));
  return {s:next,x:offset,hit:obstacle||(!contact&&blocked),obstacle,
    contact:Math.abs(lat)>=(contact?edge-.05:edge),position:point(f,offset)};
}
export function guideTarget(s:number,lat:number){
  const t=at(practical,Math.min(s+.65,practicalLength)).t;
  const lane=taskAt(s).id===4?-.88*Math.cos(Math.PI*(s+1.4-slalom.start)/5.5):0;
  return Math.atan2(t.x,t.z)-.55*(lat-lane);
}
