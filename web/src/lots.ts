import {bridgeBox,bridgeMatrix,bridgeSupported} from "./bridge";
import * as T from "three";
import type {Family} from "./family";
import type {Plot,ResourceKind} from "./types";
import {bricks} from "./economy";
import {ceiling,disposePart} from "./house";
import {blank,decorate} from "./decor";
import {STOREY,floorY,finished,footprint,center,DX,DY,snapped,legacyCells} from "./grid";
export const TEMP_DEMO_BUILDINGS=false;
const colors=["#bc624a","#dba84f","#8a9864","#65778e","#ebdfc8"];
function cottage(n:number){
  const group=new T.Group(),geometry=new T.BoxGeometry(),parts=new Map<string,T.Matrix4[]>();
  const add=(color:string,x:number,y:number,z:number,w:number,h:number,d:number,a=0)=>{
    if(!parts.has(color))parts.set(color,[]);
    parts.get(color)!.push(new T.Matrix4().makeRotationZ(a).scale(new T.Vector3(w,h,d)).setPosition(x,y,z));
  };
  const trim="#ffebcb",roof=["#ae5034","#845735","#535947","#434855","#e1d4bc"][n-1],h=n*3.4;
  add(colors[n-1],0,h/2,0,9,h,7);
  for(let i=0;i<n;i++){
    const y=i*3.4;
    add(trim,0,y+.13,0,9.4,.26,7.4);
    for(let j=1;j<11;j++)add("#ffffff",0,y+j*.31,3.504,9,.012,.01);
    for(const x of [-4.38,4.38])add(trim,x,y+1.7,3.51,.22,3.4,.18);
    for(const x of [-3,0,3]){
      const door=!i&&!x,cy=y+(door?1.37:1.8),dy=door?2.74:1.86;
      add(trim,x,cy,3.57,1.68,dy,.18);
      add(door?"#744b39":"#486271",x,cy,3.69,1.36,dy-.29,.08);
      if(!door){
        add(trim,x,cy,3.75,.08,dy,.08);add(trim,x,cy,3.75,1.5,.08,.08);
        add(trim,x,cy-1,3.64,1.9,.15,.52);
      }else add("#dbb976",.42,cy,3.8,.1,.38,.12);
    }
    for(const side of [-1,1])for(const z of [-2,1.8]){
      add(trim,4.52*side,y+1.7,z,.16,2,1.62);
      add("#486271",4.62*side,y+1.7,z,.1,1.72,1.32);
    }
  }
  add(trim,0,h,0,9.8,.34,7.8);
  if(n<5){
    for(const sign of [-1,1])add(roof,sign*2.4,h+1,0,5.38,.31,7.9,-sign*.4);
    for(let i=0;i<18;i++)add(colors[n-1],0,h+i*.114,0,9-i*.49,.12,7);
    add("#86513d",3,h+1.65,-1,.76,2,.84);add(trim,3,h+2.7,-1,.96,.22,1);
  }else for(let i=-11;i<=11;i++)for(const z of [-3.5,3.5]){
    add(trim,i*.4,h+.52,z,.14,1,.14);add(trim,i*.4,h+1,z,.41,.17,.23);
    if(!(i%3))add("#728852",i*.39,h+.76,z*.73,.88,1.36,.85);
  }
  // Entrance step, low planters and trim at the eaves.
  add(trim,0,.16,4.02,2.48,.28,.85);
  for(const side of [-1,1]){
    add(trim,side*3,.28,4.04,2.62,.42,.7);
    for(let i=0;i<6;i++){
      const x=side*(2+i*.4);
      add("#78904f",x,.54,4,.42,.42+.12*Math.cos(i),.54);
      add(i%2?"#e8ae72":"#ffdbc9",x,.79,4.04,.14,.13,.14);
    }
    if(n<5)for(let j=0;j<18;j++)
      add("#4e4037",side*(j+.5)*.269,h+2.15-j*.113,0,.027,.055,7.92,-side*.4);
  }
  for(const [color,list] of parts){
    const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color}),list.length);
    list.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;group.add(mesh);
  }
  group.name="sample-"+n;return group;
}
export function syncLots(root:T.Group,plots:Plot[],f:Family,meshes:Map<ResourceKind,T.InstancedMesh>,block:(b:{x:number;z:number;w:number;d:number;bottom?:number;top:number})=>void,connection:T.Group){
  const samples:T.Group[]=root.userData.samples??=TEMP_DEMO_BUILDINGS?colors.map((_,i)=>cottage(i+1)):[];
  for(const child of root.children)if(child instanceof T.InstancedMesh)child.dispose();
  for(const parent of [root,connection])for(const child of parent.children)if(child.name==="lot-facade")child.traverse(disposePart);
  root.clear();
  for(const child of connection.children)if(child instanceof T.InstancedMesh)child.dispose();
  connection.clear();
  const link=f.bridge;
  if(link&&f.roofsReady){
    const batches=bricks.map(()=>[] as T.Matrix4[]);
    for(const [key,kind] of Object.entries(link.tiles)){
      if(!batches[kind]||!bridgeSupported(+key,link.tiles,true))continue;
      const box=bridgeBox(+key,link.x,link.z);
      block(box);batches[kind].push(bridgeMatrix(box));
    }
    batches.forEach((batch,i)=>{
      if(!batch.length)return;
      const source=meshes.get(bricks[i])!;
      const group=new T.InstancedMesh(source.geometry,source.material,batch.length);
      batch.forEach((matrix,n)=>group.setMatrixAt(n,matrix));connection.add(group);
    });
  }
  const free=plots.filter(p=>!p.ownerId).sort((a,b)=>a.z-b.z||a.x-b.x);
  samples.forEach((g,i)=>{
    const p=free[i];if(!p)return;
    g.position.set(p.x,.13,p.z);root.add(g);block({x:p.x,z:p.z,w:4.6,d:3.75,top:3.4*(i+1)+2.2});
  });
  for(const p of plots){
    const parent=p===f.neighbor?connection:root;
    const own=p===f.plot,s=own?f.state:f.snapshot(p);
    if(!s?.wall)continue;
    const cells=s.cells??legacyCells(s.wall.length),columns=new Map<string,{id:number;bottom:number}>(),batches=new Map<ResourceKind,number[]>();
    if(!own){
      const facade=new T.Group();facade.name="lot-facade";facade.position.set(p.x,0,p.z);parent.add(facade);
      const levels=finished(cells);
      for(let i=0;i<levels;i++){
        const layout=s.decor?.[i];
        ceiling(facade,"#44594d",floorY+i*STOREY,layout??blank(),i===levels-1);
        decorate(facade,layout??blank(),5.6,true,floorY+i*STOREY);
      }
    }
    cells.forEach((id,i)=>{
      const b=footprint(id),key=[b.x,b.z,b.w,b.d].join();
      const prev=columns.get(key);
      columns.set(key,{id:prev&&footprint(prev.id).y>b.y?prev.id:id,bottom:Math.min(prev?.bottom??Infinity,center(id).y-DY/2)});
      if(!own){
        const k=bricks[+s.wall[i]];if(!batches.has(k))batches.set(k,[]);batches.get(k)!.push(id);
      }
    });
    for(const {id,bottom} of columns.values()){
      const v=center(id),b=footprint(id);
      block({x:p.x+v.x,z:p.z+v.z,w:b.w*DX/8,d:b.d*DX/8,bottom,top:v.y+DY/2});
    }
    for(const [k,ids] of batches){
      const source=meshes.get(k)!;
      const group=new T.InstancedMesh(source.geometry,source.material,ids.length);
      group.position.set(p.x,0,p.z);ids.forEach((id,i)=>group.setMatrixAt(i,snapped(id)));parent.add(group);
    }
  }
}
