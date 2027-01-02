import {rotate} from "./frontage.ts";
import type {Surface} from "./traversal";
export const guardHeight=.96;
export function rails(s:Surface,bridge:(x:number,z:number,y:number)=>boolean=()=>false){
  const yaw=s.yaw??0,hx=s.hx!,hz=s.hz!;
  const boxes=[];
  for(const side of [-1,1])for(const alongX of [true,false]){
    const half=alongX?hx:hz-.055;
    const pos=(v:number)=>rotate(alongX?v:side*hx,alongX?side*hz:v,yaw);
    const n=Math.ceil(half*20);
    let start=-half;
    for(let j=0;j<=n;j++){
      const a=-half+2*half*j/n,b=-half+2*half*(j+1)/n;
      const open=!alongX&&bridge(s.x+side*(hx+.01),s.z+(a+b)/2,s.top);
      if(!open&&j<n)continue;
      if(a-start>.001){
        const p=pos((a+start)/2);
        boxes.push({x:s.x+p.x,z:s.z+p.z,yaw,bottom:s.top+.004,top:s.top+guardHeight,
          w:alongX?(a-start)/2:.055,d:alongX?.055:(a-start)/2});
      }
      start=b;
    }
  }
  // The centre section retracts for a nearby flyer only. Walking never opens it.
  return boxes.flatMap(b=>{
    if(Math.abs(b.w-hx)>.001||b.d!==.055||hx<=1.1)return [{...b,gate:false}];
    const p=rotate(b.x-s.x,b.z-s.z,-yaw);
    if(p.z>0)return [{...b,gate:false}];
    return [-1,0,1].map(sign=>{
      const v=rotate(sign*(hx+.9)/2,0,yaw);
      return {...b,x:b.x+v.x,z:b.z+v.z,w:sign?(hx-.9)/2:.9,gate:!sign};
    });
  });
}
