import * as T from "three";
import {bricks} from "./economy";
import {enabled} from "./itemDistribution";
import {key,STEPS,type Layout,decorate} from "./decor";
import {floorY,STOREY,endCourse,legacyCells,snapped,mortar,MAX_BUILDING_HEIGHT} from "./grid";
import {ceiling} from "./house";
import type {Plot,ResourceKind} from "./types";

// Separate from the 50 auction parcels. Each upper landing is clear of
// the previous floor's opening, so the player can walk off in either direction.
export function displayFloor(level:number):Layout{
  const sign=level%2?1:-1;
  const id=[10,11].find(n=>enabled("d:"+n,"shop"));
  const items:Layout["items"]=[];
  if(id!==undefined)for(let i=1;i<=STEPS;i++){
    items.push({id,step:i,turn:0,x:sign*(i<=10?5:15-i),z:sign*(i<=10?i-5:5)});
  }
  for(const [n,x,z,turn] of [[15,-2,-2,0],[16,1,-1,0],[17,2,-1,3],[18,3,-3,0],[22,-3,2,0],[23,3,2,0],[21,0,1,0],[4,0,-sign*5,0],[0,3,-sign*5,0],[1,-3,-sign*5,0]]){
    if(enabled("d:"+n,"shop"))items.push({id:n,x,z,turn,step:0});
  }
  return {items,hole:id===undefined?undefined:key(-sign*5,sign*5)};
}
export interface DisplayHome {plot:Plot;levels:number;cells:number[];decor:Layout[]}
export function showhomes(scene:T.Scene,sources:Map<ResourceKind,T.InstancedMesh>,joints:T.InstancedMesh){
  const homes=new Map<string,DisplayHome>();
  const materials=bricks.filter(k=>enabled(k,"shop"));
  if(!materials.length)return homes;
  // At village distances the bores are sub-pixel. Share a low-poly shell
  // while preserving the same brick transforms, openings and materials.
  const shell=new T.BoxGeometry(.76,.34,.38);
  shell.setAttribute("color",new T.Float32BufferAttribute(new Float32Array(shell.attributes.position.count*3).fill(1),3));
  for(let i=0;i<Math.round(MAX_BUILDING_HEIGHT/STOREY);i++){
    const levels=i+1,plot={id:"display-"+levels,plotGroupId:"display",number:0,x:(i-2)*18,z:-105,ownerId:null};
    const lod=new T.LOD(),root=new T.Group(),far=new T.Group();
    lod.name=plot.id;lod.position.set(plot.x,0,plot.z);scene.add(lod);
    lod.addLevel(root,0);lod.addLevel(far,24,.08);
    const cells=legacyCells(endCourse(levels)),decor=Array.from({length:levels},(_,j)=>displayFloor(j));
    const source=sources.get(materials[i%materials.length])!;
    const wall=new T.InstancedMesh(source.geometry,source.material,cells.length);
    const seams=new T.InstancedMesh(joints.geometry,joints.material,cells.length);
    cells.forEach((cell,k)=>{
      wall.setMatrixAt(k,snapped(cell));seams.setMatrixAt(k,mortar(cell));
    });
    const distant=new T.InstancedMesh(shell,source.material,cells.length);
    distant.instanceMatrix=wall.instanceMatrix;far.add(distant);
    ceiling(far,"#8b8579",floorY+(levels-1)*STOREY,decor[levels-1]);
    root.add(seams);
    wall.computeBoundingSphere();root.add(wall);
    decor.forEach((layout,j)=>{
      ceiling(root,"#8b8579",floorY+j*STOREY,layout);
      decorate(root,layout,5.6,true,floorY+j*STOREY);
    });
    homes.set(plot.id,{plot,levels,cells,decor});
  }
  return homes;
}
