import {Matrix4,Vector3} from "three";
import {DX,DY,DZ,WIDTH,DEPTH,MAX_LAYERS,TURN,floorY} from "./grid.ts";
import type {Plot} from "./types";

export const columns=11,plane=columns*DEPTH,start=4*TURN;
export const pitch=(18-WIDTH*DX)/columns;
export const roadWarning="기존 길은 1층에 지을 수 없어요 — 1층 천장 자리부터 쌓을 수 있어요";
export type Merge={left:string;right:string;owner:string;tiles:Record<number,number>};
export function adjacent(a:Plot,b:Plot){return a.z===b.z&&Math.abs(a.x-b.x)===18}
export function pair(a:Plot,b:Plot,owner:string):Merge{
  if(!owner||a.ownerId!==owner||b.ownerId!==owner)throw Error("같은 팸이 두 부지를 모두 소유해야 해요.");
  if(!adjacent(a,b))throw Error("같은 줄에서 좌우로 18m 떨어진 부지만 합칠 수 있어요.");
  return {left:a.x<b.x?a.id:b.id,right:a.x<b.x?b.id:a.id,owner,tiles:{}};
}
export function resolveMerge(plots:Plot[],merge?:Merge){
  if(!merge)return;
  const a=plots.find(p=>p.id===merge.left),b=plots.find(p=>p.id===merge.right);
  if(!a||!b||a.x>=b.x||!adjacent(a,b)||!merge.owner||a.ownerId!==merge.owner||b.ownerId!==merge.owner)return;
  return {a,b,x:a.x+9,z:a.z,tiles:merge.tiles};
}
export function bridgeCell(col:number,row:number,y:number){
  return [col,row,y].every(Number.isInteger)&&col>=0&&col<columns&&row>=0&&row<DEPTH&&y>=0&&y<MAX_LAYERS?
    start+y*plane+row*columns+col:-1;
}
export function bridgeBox(id:number,x:number,z:number){
  const index=id-start,level=Math.floor(index/plane),col=index%columns,row=Math.floor(index/columns)%DEPTH;
  const bottom=floorY+level*DY;
  // End bricks extend across the setback to meet each 5.86m roof edge.
  const lip=WIDTH*DX/2-5.86;
  const lo=(col-columns/2)*pitch-(col===0?lip:0),hi=(col+1-columns/2)*pitch+(col===columns-1?lip:0);
  return {x:x+(lo+hi)/2,z:z+(row+.5-DEPTH/2)*DZ,w:(hi-lo)/2,d:DZ/2,bottom,top:bottom+DY,level,col,row};
}
export function bridgeMatrix(b:ReturnType<typeof bridgeBox>){
  return new Matrix4().makeScale((2*b.w-.006)/.76,(DY-.005)/.34,(DZ-.002)/.38)
    .setPosition(new Vector3(b.x,b.bottom+DY/2,b.z));
}
export function bridgeSupported(id:number,tiles:Merge["tiles"],bothComplete:boolean){
  const {col,row,level}=bridgeBox(id,0,0);
  if(!bothComplete||level<32||bridgeCell(col,row,level)!==id)return false;
  if(level>32)return Object.hasOwn(tiles,id-plane);
  // At ceiling level a continuous run to either roof is sufficient.
  for(const step of [-1,1]){
    let i=col;
    while(i+step>=0&&i+step<columns&&Object.hasOwn(tiles,id+i+step-col))i+=step;
    if(i===0||i===columns-1)return true;
  }
  return false;
}
export function passable(b:{bottom?:number;top?:number;level?:number},y:number){
  // The first bridge course rests on the roof, one brick above the slab.
  if(b.level===32&&b.bottom!==undefined&&y>=b.bottom-.01)return true;
  return b.bottom!==undefined&&b.bottom>y+2.1||b.top!==undefined&&y>=b.top-.06;
}

// The first ceiling is an aiming plane only. A ray can also hit the open road below.
export function bridgeAim(ray:import("three").Ray,link:NonNullable<ReturnType<typeof resolveMerge>>){
  if(ray.direction.y>=-1e-5)return;
  const p=new Vector3();
  for(let y=MAX_LAYERS;y>=0;y--){
    if(y>0&&y<32)continue;
    const t=(floorY+y*DY-ray.origin.y)/ray.direction.y;
    if(t<0)continue;
    ray.at(t,p);
    const x=p.x-link.x;
    if(Math.abs(x)>=9-5.86)continue;
    const col=Math.max(0,Math.min(columns-1,Math.floor(x/pitch+columns/2)));
    const row=Math.floor((p.z-link.z)/DZ+DEPTH/2);
    if(row<0||row>=DEPTH)continue;
    const below=bridgeCell(col,row,y-1);
    const hit=Object.hasOwn(link.tiles,below)?below:-1;
    if(hit>=0||y===32||y===0)return {target:bridgeCell(col,row,y),hit};
  }
}
