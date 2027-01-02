import {carve,type Rect} from "./stairwell";
import * as T from "three";
import {architecture,casement,WALL} from "./joinery";
import {pitch,stair,type Layout} from "./decor";
import {STOREY} from "./grid";

const cream="#f7e7cf",oak="#be8553",dark="#8d5935",cap="#dca36c";
export function cozyRoom(group:T.Group,layout:Layout,hx:number,hz:number,cuts:Rect[]=[],ground=true){
  const floor=architecture(),walls:T.Group[]=[];
  function plank(c:string,x:number,y:number,z:number,w:number,h:number,d:number){
    for(const p of carve({x,z,w,d},cuts))floor.box(c,p.x,y,p.z,p.w,h,p.d);
  }
  const n=Math.ceil(hx*3.7),w=2*hx/n;
  for(let i=0;i<n;i++){
    const x=-hx+(i+.5)*w;
    for(let z=-hz;z<hz;){
      const end=Math.min(hz,z+(z===-hz?1+(i*7%6):5));
      plank(["#d4a375","#dbaf80","#e0b78b","#d9a87b"][(i+Math.round(z+hz))%4],x,-.055,(end+z)/2,w-.009,.11,end-z-.014);
      z=end;
    }
  }
  plank(dark,0,-.13,0,hx*2,.04,hz*2);
  if(ground)plank("#7a985a",0,.017,hz-1.03,2,.032,1.64);
  group.add(floor.finish());
  const d=pitch(Math.min(hx,hz));
  for(let i=0;i<4;i++){
    const wall=new T.Group(),side=i%2,half=side?hz:hx,normal=side?hx:hz;
    wall.rotation.y=i*Math.PI/2;
    wall.position.set(-Math.sin(wall.rotation.y)*normal,0,-Math.cos(wall.rotation.y)*normal);
    const {box,finish}=architecture(),length=half-(side?WALL/2:0),gap=ground&&i===2?1:0;
    for(const s of [-1,1]){
      const x=s*(length+gap)/2;
      box(cream,x,STOREY/2,0,length-gap,STOREY,WALL);
      box(dark,x,.135,.19,length-gap,.27,.13);
      box(cap,x,.29,.23,length-gap,.05,.12);
      if(!side)box(oak,s*(half-.22),STOREY/2,.17,.29,STOREY,.32);
      if(gap)box(oak,s*1.065,1.55,.23,.16,3.1,.36);
    }
    if(gap){
      box(cream,0,(STOREY+3.1)/2,0,2,STOREY-3.1,WALL);
      box(dark,0,3.1,.22,2.4,.17,.37);
    }
    box(dark,0,STOREY-.43,.185,length*2,.11,.125);
    box(oak,0,STOREY-.25,.21,length*2,.24,.20);
    box(cap,0,STOREY-.045,.02,length*2,.13,.55);
    wall.add(finish());
    const onRun=layout.items.some(p=>stair(p.id)&&
      [p.z===-5,p.x===-5,p.z===5,p.x===5][i]&&Math.abs(side?p.z:p.x)<5);
    if(!onRun&&!gap){
      for(const x of [-half*.54,0,half*.54]){
        if(layout.items.some(p=>stair(p.id)&&[p.z===-5,p.x===-5,p.z===5,p.x===5][i]&&
          Math.abs((side?p.z:p.x)*d-x)<2.25))continue;
        const window=casement(Math.min(2.54,half*.43),2.52);
        window.position.set(x,1.25,.16);wall.add(window);
        for(const a of [-1,1])for(const b of [1,2]){
          floorLight(group,wall,x+a*.56,1.6+b*1.08);
        }
      }
    }
    wall.name="room-wall";group.add(wall);walls.push(wall);
  }
  return walls;
}
function floorLight(group:T.Group,wall:T.Group,x:number,z:number){
  const m=new T.Mesh(new T.PlaneGeometry(.96,.91),new T.MeshBasicMaterial({
    color:0xffe5ad,opacity:.19,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.rotation.z=wall.rotation.y;
  m.position.set(x,.009,z).applyQuaternion(wall.quaternion).add(wall.position);
  group.add(m);
}
