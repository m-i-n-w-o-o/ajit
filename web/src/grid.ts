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
// Use the same logical IDs as existing saves. X and Z are in quarter-brick
// units, so half-laps, corner returns and jamb cuts all fall on exact edges.
const UNIT=DX/4;
export const FINE_X=WIDTH*4,FINE_Z=DEPTH*2;
export function footprint(id:number){
  const y=Math.floor(id/LAYER),col=id%WIDTH,row=Math.floor(id/WIDTH)%DEPTH;
  const lap=y%2*2;
  let x=col*4,z=row*2,w=4,d=2,side=false;
  // The automatic perimeter uses two long faces with short returns between.
  if((row===12||row===131)&&col>=6&&col<=65){
    z=row===12?25:261;
    const jamb=row===131&&y<34;
    const left=col===6||jamb&&col===41,right=col===65||jamb&&col===30;
    x+=left?0:lap;w+=(left?lap:0)-(right?lap:0);
  }else if((col===6||col===65)&&row>=15&&row<=129&&row%2===1){
    side=true;x++;w=2;
    const first=row===15,last=row===129;
    z=first?27:row*2-2+lap;
    d=(last?261:row*2+2+lap)-z;
  }else{
    // Stop offsets at the lot boundary, corners and door jambs.
    const end=(c:number)=>c===0||c===WIDTH||((row===12||row===131)&&
      (c===6||c===66||row===131&&y<34&&(c===31||c===41)));
    x+=end(col)?0:lap;
    w+= (end(col+1)?0:lap)-(end(col)?0:lap);
  }
  return {x,z,w,d,side,y};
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
  const {w,d,side}=footprint(id);
  return new Matrix4().makeRotationY(side?Math.PI/2:0)
    .scale(new Vector3((side?d:w)*UNIT,DY,(side?w:d)*UNIT-.009)).setPosition(center(id));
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
export function legacyCells(count:number){
  return Array.from({length:count},(_,i)=>{
    const {x,z,y}=legacy(i);
    return cell(x,z,y);
  });
}

// Four reusable course maps: below/above the lintel, even/odd.
// Resolve cut faces last so a tap on a jamb always snaps to that jamb.
const courseMaps=new Map<number,Int16Array>();
export function snapCell(x:number,y:number,z:number){
  const pattern=(y<34?0:34)+y%2;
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
