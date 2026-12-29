import {Matrix4,Vector3,InstancedBufferAttribute,type InstancedMesh,DynamicDrawUsage} from "three";

export const DX=.19,DZ=.095,DY=.088,WIDTH=72,DEPTH=144,LAYER=WIDTH*DEPTH;
export const floorY=.13;
export const MAX_BUILDING_HEIGHT=5*64*DY;
export const MAX_LAYERS=Math.round(MAX_BUILDING_HEIGHT/DY);

// A completion milestone is not an instance limit. Grow only the batch in use.
export function appendBrick(mesh:InstancedMesh,matrix:Matrix4){
  const buffer=mesh.instanceMatrix;
  if(mesh.count===buffer.count){
    const data=new Float32Array(buffer.array.length*2);
    data.set(buffer.array);
    mesh.dispose();
    mesh.instanceMatrix=new InstancedBufferAttribute(data,16).setUsage(DynamicDrawUsage);
  }
  mesh.setMatrixAt(mesh.count++,matrix);
}
export function cell(x:number,z:number,y:number){
  const col=Math.floor(x/DX+WIDTH/2),row=Math.floor(z/DZ+DEPTH/2);
  return col<0||col>=WIDTH||row<0||row>=DEPTH||y<0||y>=MAX_LAYERS?-1:y*LAYER+row*WIDTH+col;
}
export function center(id:number){
  return new Vector3((id%WIDTH+.5-WIDTH/2)*DX,floorY+(Math.floor(id/LAYER)+.5)*DY,
    (Math.floor(id/WIDTH)%DEPTH+.5-DEPTH/2)*DZ);
}
export function snapped(id:number){
  return new Matrix4().makeScale(.248,DY/.34,.248).setPosition(center(id));
}

// Older saves store only material order around a 60 × 60 perimeter.
const ring=Array.from({length:236},(_,i)=>{
  const side=Math.floor(i/59),p=(i%59-29.5)*DX,r=29.5*DX;
  return {x:[p,r,-p,-r][side],z:[-r,p,r,-p][side],side};
});
const lower=ring.filter(p=>p.side!==2||Math.abs(p.x)>.95);
function legacy(i:number){
  const top=i>=lower.length*34,course=top?ring:lower;
  const n=top?i-lower.length*34:i;
  return {...course[n%course.length],y:Math.floor(n/course.length)+(top?34:0)};
}
export function legacyMatrix(i:number){
  const {side,x,y,z}=legacy(i);
  return new Matrix4().makeRotationY(side*Math.PI/2).scale(new Vector3(.248,DY/.34,.25)).setPosition(x,floorY+DY*(y+.5),z);
}
export function legacyCells(count:number){
  return Array.from({length:count},(_,i)=>{
    const {x,z,y}=legacy(i);
    return cell(x,z,y);
  });
}
