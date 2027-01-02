import {STOREY} from "./grid.ts";
import type {Layout,Placement} from "./decor";

export const steps=20,rise=STOREY/steps;
const tread=(v:Placement)=>v.id===10||v.id===11;
export function flight(level:number,id=10):Placement[]{
  // Continue around the perimeter rather than doubling back through the opening.
  const s=level%2?-1:1;
  return Array.from({length:steps},(_,i)=>({
    id,step:i+1,turn:0,x:s*(i<10?5:14-i),z:s*(i<10?4-i:-5)
  }));
}
export function stairs(layout:Layout|undefined,level:number){
  const ordered=layout?.items.filter(tread).sort((a,b)=>a.step-b.step)??[];
  if(ordered.length===steps&&ordered.every((v,i)=>v.step===i+1&&
    (!i||Math.abs(v.x-ordered[i-1].x)+Math.abs(v.z-ordered[i-1].z)===1)))return ordered;
  return flight(level,ordered[0]?.id);
}
export function floorPlan(layout:Layout|undefined,level:number):Layout{
  const run=stairs(layout,level),end=run.at(-1)!;
  return {...layout,items:[...layout?.items.filter(p=>!tread(p))??[],...run],hole:(end.z+5)*11+end.x+5};
}
export function landing(layout:Layout|undefined,level:number){
  const run=stairs(layout,level),end=run.at(-1)!,prev=run.at(-2)!;
  const dx=end.x-prev.x,dz=end.z-prev.z;
  // The door opens perpendicular to the final tread, towards the roof centre.
  const side=dz*end.x-dx*end.z>0?-1:1;
  return {x:end.x*.91,z:end.z*.91,nx:side*dz,nz:-side*dx,end};
}
export function treadHeight(run:Placement[],x:number,z:number,pitch:number,top:number){
  let y=-Infinity;
  for(const t of run){
    if(!tread(t)||Math.abs(x/pitch-t.x)>.500001||Math.abs(z/pitch-t.z)>.500001)continue;
    if(t.step*rise<=top+.00001)y=Math.max(y,t.step*rise);
  }
  return y;
}
export type Rect={x:number;z:number;w:number;d:number};
export function carve(rect:Rect,cuts:Rect[]){
  let parts=[rect];
  for(const cut of cuts){
    const next:Rect[]=[];
    for(const p of parts){
      const l=p.x-p.w/2,r=l+p.w,b=p.z-p.d/2,t=b+p.d;
      const x=Math.max(l,cut.x-cut.w/2),X=Math.min(r,cut.x+cut.w/2);
      const z=Math.max(b,cut.z-cut.d/2),Z=Math.min(t,cut.z+cut.d/2);
      if(x>=X||z>=Z){next.push(p);continue}
      const add=(a:number,c:number,u:number,v:number)=>{
        if(c-a>.0001&&v-u>.0001)next.push({x:(a+c)/2,z:(u+v)/2,w:c-a,d:v-u});
      };
      add(l,x,b,t);add(X,r,b,t);add(x,X,b,z);add(x,X,Z,t);
    }
    parts=next;
  }
  return parts;
}
export const openings=(run:Placement[],d:number)=>run.filter(t=>tread(t)&&t.step>=13)
  .map(t=>({x:t.x*d,z:t.z*d,w:d,d}));
