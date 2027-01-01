import {practical,practicalLength,at,point,tasks} from "./tracks.ts";
import {display} from "./board.ts";
export type Rect={x:number;z:number;w:number;d:number};
export const gap=(a:Rect,b:Rect)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-a.w-b.w),Math.max(0,Math.abs(a.z-b.z)-a.d-b.d));
export const loopView={x:90.4,y:6.7,z:70};
export const audience=Array.from({length:4},(_,row)=>{
  const x=100+row*1.72,top=(row+1)*.56;
  return {x,top,seats:[-1,1].flatMap(side=>[-1,0,1].map(j=>{
    const z=loopView.z+side*3+j*1.32;
    return {x,z,w:.35,d:.5,seatY:top+.54,facing:Math.atan2(loopView.x-x,loopView.z-z)};
  }))};
});
export const boards=[-87,87].map((x,i)=>({x:x+display.centerX[i],z:89,w:display.width/2+display.frame,d:display.frameDepth/2}));
export const trees=[[109,85],[98,106]];
export const checkpoint={x:-98,z:88,w:1.25,d:1.16};
export const boom={x:-95.775,z:85.25,w:1.11,d:.06};
export const bikes=[{x:-93,z:88,w:1.35,d:.85},{x:-2.5,z:6,w:1.35,d:.85}];
export function perimeter(cx:number,half:number,north:number,south:number,entry:number){
  const w=half,c=(south+north)/2,d=(south-north)/2;
  return [{x:cx,z:north,w,d:.22},...[-1,1].flatMap(s=>{
    const edge=cx+s*w,lip=entry+s*2;
    return [{x:edge,z:c,w:.22,d},{x:(edge+lip)/2,z:south,w:Math.abs(edge-lip)/2,d:.22}];
  })];
}
export const tires=perimeter(-89,14,54,92,-87);
export const fences=perimeter(87,10,51.5,91,87);
export const yardWall=perimeter(36,42,-57,17,0);
export const examSigns=[
 ...tasks.filter(t=>t.id>=1&&t.id<=6).map(t=>({s:t.start,side:t.id===4?-3:2.35})),
 {s:1.8,side:-3},{s:4,side:0},{s:1,side:0},{s:practicalLength-.5,side:0}
].map(({s,side})=>{
  const f=at(practical,s),p=point(f,side),r=side?1.325:1.825;
  return {x:p.x,z:p.z,w:r*Math.abs(f.r.x)+.16,d:r*Math.abs(f.r.z)+.16};
});
examSigns.push({x:36,z:-59,w:1.9,d:.2});
