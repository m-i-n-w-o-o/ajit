import {Matrix4,Vector3,InstancedBufferAttribute,type InstancedMesh,DynamicDrawUsage} from "three";

export const DX=.38,DZ=.19,DY=.176,WIDTH=36,DEPTH=72,LAYER=WIDTH*DEPTH;
export const floorY=.13;
export const MAX_BUILDING_HEIGHT=5*32*DY;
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
// Quarter-brick units are shared by the render, ray traversal and collision bounds.
const UNIT=DX/4;
export const FINE_X=WIDTH*4,FINE_Z=DEPTH*2;
// Bits above the legacy range encode a quarter turn and the opposite course offset.
// Preserve the lower brick's centre when crossing between staggered courses.
export const TURN=MAX_LAYERS*LAYER;
export function footprint(id:number){
  const bank=Math.floor(id/TURN),rotated=bank%2===1;
  id%=TURN;
  const y=Math.floor(id/LAYER),col=id%WIDTH,row=Math.floor(id/WIDTH)%DEPTH;
  const lap=(y%2^(bank>>1))*2;
  let x=col*4,z=row*2,w=4,d=2,side=false;
  if((col===3||col===32)&&row>=7&&row<=63&&row%2){
    side=true;x++;w=2;
    z=row*2+(row===7?0:lap);
    d=(row===63?130:row*2+4+lap)-z;
  }else{
    const edge=(c:number)=>c===0||c===WIDTH||c===3||c===33||row===65&&y<17&&(c===15||c===21);
    x+=edge(col)?0:lap;
    w+=(edge(col+1)?0:lap)-(edge(col)?0:lap);
  }
  if(rotated){
    x+=(w-d)/2;z+=(d-w)/2;
    return {x,z,w:d,d:w,side:!side,y};
  }
  return {x,z,w,d,side,y};
}
export function above(hit:number,rotate:boolean){
  const base=hit%TURN+LAYER;
  if(base>=TURN)return -1;
  const bank=Math.floor(hit/TURN);
  const retainCenter=rotate||bank%2===1;
  return base+(Number(rotate)+(retainCenter?(2^(bank&2)):0))*TURN;
}
export const address=(x:number,y:number,z:number)=>(y*FINE_Z+z)*FINE_X+x;
export function eachTile(id:number,fn:(key:number)=>void){
  const b=footprint(id);
  for(let i=b.x;i<b.x+b.w;i++)for(let j=b.z;j<b.z+b.d;j++)fn(address(i,b.y,j));
}
export function supported(id:number,tiles:Map<number,number>,ignore=-1){
  if(id<0||id>=TURN*4)return false;
  const {x,y,z,w,d}=footprint(id);
  if(x<0||z<0||x+w>FINE_X||z+d>FINE_Z)return false;
  if(!y)return true;
  let contact=false;
  eachTile(id,key=>{
    const lower=tiles.get(key-FINE_X*FINE_Z);
    if(lower!==undefined&&lower!==ignore)contact=true;
  });
  // A lintel spans the door only when the two jambs are in place.
  if(lintel(id)&&!contact){
    const left=id-id%WIDTH+14,right=left+7;
    return [left,right].every(j=>{
      let base=false;
      eachTile(j,key=>{
        const lower=tiles.get(key-FINE_X*FINE_Z);
        if(lower!==undefined&&lower!==ignore)base=true;
      });
      return base;
    });
  }
  return contact;
}
export function center(id:number){
  const {x,z,w,d,y}=footprint(id);
  return new Vector3((x+w/2-FINE_X/2)*UNIT,floorY+(y+.5)*DY,(z+d/2-FINE_Z/2)*UNIT);
}
export function snapped(id:number){
  const {w,d,side}=footprint(id);
  return new Matrix4().makeRotationY(side?Math.PI/2:0)
    .scale(new Vector3(((side?d:w)*UNIT-.006)/.76,(DY-.005)/.34,((side?w:d)*UNIT-.002)/.38))
    .setPosition(center(id));
}
export function mortar(id:number){
  const {w,d,side,y}=footprint(id);
  // Recess only the top of the joint where a finished course meets the slab.
  const inset=y%32===31?.003:0,at=center(id);
  at.y-=inset/2;
  return new Matrix4().makeRotationY(side?Math.PI/2:0)
    .scale(new Vector3((side?d:w)*UNIT,DY-inset,(side?w:d)*UNIT-.009)).setPosition(at);
}
// 118 blocks per full course, six omitted below the door lintel.
export const FIRST_FLOOR=118*32-6*17;
export function legacyCells(count:number){
  const result:number[]=[];
  for(let y=0;result.length<count&&y<MAX_LAYERS;y++){
    const push=(col:number,row:number)=>result.push(y*LAYER+row*WIDTH+col);
    for(const row of [6,65])for(let col=3;col<=32;col++){
      if(row===65&&col>=15&&col<21&&y<17)continue;
      push(col,row);
    }
    for(const col of [3,32])for(let row=7;row<=63;row+=2)push(col,row);
  }
  return result.slice(0,count);
}
// Four reusable course maps: below/above the lintel, even/odd.
// Resolve cut faces last so a tap on a jamb always snaps to that jamb.
const courseMaps=new Map<number,Int16Array>();
export function snapCell(x:number,y:number,z:number){
  const pattern=(y<17?0:18)+y%2;
  let map=courseMaps.get(pattern);
  if(!map){
    map=new Int16Array(FINE_X*FINE_Z).fill(-1);
    for(const cut of [false,true])for(let i=0;i<LAYER;i++){
      const b=footprint(i+pattern*LAYER);
      if((b.side||b.z%2!==0)!==cut)continue;
      for(let j=b.z;j<b.z+b.d;j++)map.fill(i,j*FINE_X+b.x,j*FINE_X+b.x+b.w);
    }
    courseMaps.set(pattern,map);
  }
  const i=map[z*FINE_X+x];
  return i<0?-1:y*LAYER+i;
}

export const STOREY=32*DY;
const perimeter=legacyCells(FIRST_FLOOR+4*118*32);
export const endCourse=(floor:number)=>FIRST_FLOOR+(floor-1)*118*32;
export function finished(cells:number[]){
  if(cells.length<FIRST_FLOOR)return 0;
  const occupied=new Set(cells);
  let i=0;
  for(let level=1;level<=5;level++){
    if(cells.length<endCourse(level))return level-1;
    for(;i<endCourse(level);i++)if(!occupied.has(perimeter[i]))return level-1;
  }
  return 5;
}
export function lintel(id:number){
  return Math.floor(id/LAYER)===17&&Math.floor(id/WIDTH)%DEPTH===65&&id%WIDTH>=15&&id%WIDTH<21;
}
