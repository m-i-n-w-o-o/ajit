import {civicLocal} from "./council.ts";
import {Vector3} from "three";
import type {AjitWorld} from "./world";

// Shared with the street atlas. The paved plaza is a pedestrian zone.
export const rings=[52,80,111];
type Lane={x:number;z:number};
export function road(x:number,z:number,links:Lane[]=[]){
  const r=Math.max(Math.abs(x),Math.abs(z));
  const p=civicLocal(x,z),councilWalk=Math.abs(p.x)<=2&&p.z>=17&&p.z<=34;
  return councilWalk||links.some(p=>Math.abs(x-p.x)<=1.5&&Math.abs(z-p.z)<=14)||r<=40||Math.min(Math.abs(x),Math.abs(z))<=3||
    rings.some(edge=>Math.abs(r-edge)<=(edge===111?1:3));
}
export function miningRoute(world:AjitWorld,start:Vector3,target:Vector3,exact=false){
  const links=world.plots.filter(p=>p.plotGroupId&&p.plotGroupId!==p.id).map(p=>({x:p.x-9,z:p.z}));
  const limit=world.limit,size=limit*2+1,total=size*size;
  const id=(x:number,z:number)=>(z+limit)*size+x+limit;
  const point=(i:number)=>new Vector3(i%size-limit,0,Math.floor(i/size)-limit);
  const cache=new Int8Array(total);
  const inside=(p:typeof world.plots[number],x:number,z:number)=>Math.abs(x-p.x)<7.45&&Math.abs(z-p.z)<7.45;
  let exitLot=world.plots.find(p=>inside(p,start.x,start.z));
  const safe=(x:number,z:number)=>!world.blocked(x,z,0,.5)&&
    !world.plots.some(p=>p!==exitLot&&inside(p,x,z));
  const open=(i:number)=>{
    if(!cache[i]){
      const p=point(i);
      cache[i]=safe(p.x,p.z)?1:-1;
    }
    return cache[i]>0;
  };
  const prev=new Int32Array(total).fill(-1);
  const queue:number[]=[];
  // An off-road start may only approach the nearest public lane. Once on
  // the network, never leave it, even when the pin is inside a private lot.
  for(let x=Math.floor(start.x);x<=Math.ceil(start.x);x++)
    for(let z=Math.floor(start.z);z<=Math.ceil(start.z);z++){
      const i=id(x,z);
      if(!open(i)||!safe((x+start.x)/2,(z+start.z)/2))continue;
      prev[i]=-2;queue.push(i);
    }
  const next=(i:number,lanes:boolean)=>{
    const p=point(i);
    for(const j of [i+1,i-1,i+size,i-size]){
      if(prev[j]!==-1)continue;
      const q=point(j);
      if(Math.abs(q.x-p.x)>1||lanes&&!road(q.x,q.z,links)||!open(j)||!safe((p.x+q.x)/2,(p.z+q.z)/2))continue;
      prev[j]=i;queue.push(j);
    }
  };
  let first=-1;
  for(let k=0;k<queue.length;k++){
    const i=queue[k],p=point(i);
    if(road(p.x,p.z,links)){first=i;break}
    next(i,false);
  }
  if(first<0)return [];
  const approach:number[]=[];
  for(let i=prev[first];i>=0;i=prev[i])approach.push(i);
  exitLot=undefined;cache.fill(0);prev.fill(-1);prev[first]=-2;
  queue.length=0;queue.push(first);
  let best=-1,dist=Infinity;
  // Unit-cost shortest paths. A blocked pin resolves to its nearest public approach.
  for(let k=0;k<queue.length;k++){
    const i=queue[k],p=point(i),d=Math.hypot(p.x-target.x,p.z-target.z);
    if(d<dist){dist=d;best=i}
    if(d<=(exact?.71:3.3))break;
    next(i,true);
  }
  if(!exact&&dist>3.5)return [];
  const path:Vector3[]=[];
  for(let i=best;i>=0;i=prev[i]){
    const p=point(i),last=path.at(-1),before=path.at(-2);
    if(last&&before&&((p.x===last.x&&last.x===before.x)||(p.z===last.z&&last.z===before.z)))path.pop();
    path.push(p);
  }
  const lanes=path.reverse();
  const clear=(a:Vector3,b:Vector3)=>{
    const n=Math.max(1,Math.ceil(a.distanceTo(b)/.12));
    for(let i=0;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
      if(!road(x,z,links)||!safe(x,z))return false;
    }
    return true;
  };
  // Shorten only the public lane section. Check every curved segment too.
  const stops=[lanes[0]];
  for(let i=0;i<lanes.length-1;){
    let j=lanes.length-1;
    while(j>i+1&&!clear(lanes[i],lanes[j]))j--;
    stops.push(lanes[j]);i=j;
  }
  const result=[...approach.reverse().map(point),stops[0]];
  for(let i=1;i<stops.length-1;i++){
    const a=stops[i-1],b=stops[i],c=stops[i+1];
    let rounded=false;
    for(const radius of [2,1,.5]){
      const left=b.clone().lerp(a,Math.min(.4,radius/b.distanceTo(a)));
      const right=b.clone().lerp(c,Math.min(.4,radius/b.distanceTo(c)));
      const arc=Array.from({length:9},(_,j)=>{
        const t=j/8;return left.clone().lerp(b,t).lerp(b.clone().lerp(right,t),t);
      });
      if(arc.every((p,j)=>!j||clear(arc[j-1],p))){result.push(...arc);rounded=true;break}
    }
    if(!rounded)result.push(b);
  }
  if(stops.length>1)result.push(stops.at(-1)!);
  return result;
}
