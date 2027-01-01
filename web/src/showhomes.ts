import {suites} from "./themes";
import * as T from "three";
import {bricks} from "./economy";
import {enabled} from "./itemDistribution";
import {key,STEPS,type Layout,decorate} from "./decor";
import {floorY,STOREY,endCourse,legacyCells,snapped,mortar,MAX_BUILDING_HEIGHT} from "./grid";
import {ceiling} from "./house";
import type {Plot,ResourceKind} from "./types";

// Separate from the 50 auction parcels. Each upper landing is clear of
// the previous floor's opening, so the player can walk off in either direction.
export function displayFloor(level:number,building=level+1):Layout{
  const reverse=level%2===1;
  const id=[10,11].find(n=>enabled("d:"+n,"shop"));
  const items:Layout["items"]=[];
  if(id!==undefined)for(let i=1;i<=STEPS;i++){
    // Alternate direction along the same two walls. The front stays
    // clear on every floor and step one is beside the previous hatch.
    const k=reverse?20-i:i;
    items.push({id,step:i,turn:0,x:k<=10?5:15-k,z:k<=10?5-k:-5});
  }
  for(const [n,x,z,turn] of [...suites[building-1][level][1],[level?2:4,0,5,0],[0,3,5,0],[1,-3,5,0],[0,-5,-2,1],[0,-5,1,1]]){
    if(enabled("d:"+n,"shop"))items.push({id:n,x,z,turn,step:0});
  }
  return {items,theme:suites[building-1][level][0],hole:id===undefined?undefined:key(reverse?5:-5,reverse?5:-5)};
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
    const lod=new T.LOD(),root=new T.Group(),far=new T.Group(),facade=new T.Group();
    facade.name=plot.id;facade.position.set(plot.x,0,plot.z);scene.add(facade);facade.add(lod);
    lod.addLevel(root,0);lod.addLevel(far,24,.08);
    const cells=legacyCells(endCourse(levels)),decor=Array.from({length:levels},(_,j)=>displayFloor(j,levels));
    const source=sources.get(materials[i%materials.length])!;
    const wall=new T.InstancedMesh(source.geometry,source.material,cells.length);
    const seams=new T.InstancedMesh(joints.geometry,joints.material,cells.length);
    cells.forEach((cell,k)=>{
      wall.setMatrixAt(k,snapped(cell));seams.setMatrixAt(k,mortar(cell));
    });
    const distant=new T.InstancedMesh(shell,source.material,cells.length);
    distant.instanceMatrix=wall.instanceMatrix;far.add(distant);

    root.add(seams);
    wall.computeBoundingSphere();root.add(wall);
    decor.forEach((layout,j)=>{
      ceiling(facade,"#8b8579",floorY+j*STOREY,layout);
      decorate(facade,layout,5.6,true,floorY+j*STOREY);
    });
    homes.set(plot.id,{plot,levels,cells,decor});
  }
  return homes;
}
