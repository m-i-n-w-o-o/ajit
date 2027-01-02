import * as T from "three";
import {boom,checkpoint,tires,fences,type Rect} from "./grounds";
import {architecture} from "./joinery";
export function barrier(parent:T.Group|T.Scene,segments:Rect[],rubber:boolean){
  const parts:T.Matrix4[][]=[[],[],[]],matrix=new T.Matrix4();
  const metal=architecture();
  for(const {x,z,w,d} of segments){
    const side=w<d,len=Math.max(w,d)*2,count=Math.ceil(len/(rubber?.83:2.3)),l=len/count;
    for(let i=0;i<count;i++){
      const u=(i+.5)*l-len/2,X=x+(side?0:u),Z=z+(side?u:0);
      if(rubber){
        for(let k=0;k<3;k++)parts[Math.floor(i/4)%3].push(matrix.makeRotationX(Math.PI/2).setPosition(X,.16+k*.275,Z).clone());
      }else{
        const beam=(a:number,h:number,m:number,t:number,b=.052)=>metal.box("#b4c4c9",X+(side?0:a),h,Z+(side?a:0),side?b:m,t,side?m:b);
        for(const h of [.22,1.19])beam(0,h,l-.025,.075,.075);
        for(let j=-4;j<=4;j++)beam(j*l/9,.71,.046,.96);
        for(const s of [-1,1]){beam(s*(l/2-.07),.63,.076,1.18);beam(s*(l/2-.07),.055,.14,.11,.43)}
      }
    }
  }
  if(!rubber){const m=metal.finish();m.name="steel-fence";parent.add(m);return}
  parts.forEach((list,i)=>{
    const m=new T.InstancedMesh(new T.TorusGeometry(.286,.138,7,14),new T.MeshStandardMaterial({color:[0x292934,0xf3ede0,0xc74b38][i]}),list.length);
    list.forEach((v,j)=>m.setMatrixAt(j,v));m.name="tire-wall";parent.add(m);
  });
}
export function grounds(scene:T.Scene){
  barrier(scene,tires,true);barrier(scene,fences,false);
  const a=architecture(),{x,z}=checkpoint;
  a.box("#d9c39b",x,.6,z,2.2,1.2,2);a.box("#659798",x,1.69,z,2.12,1,1.96);
  a.box("#335e53",x,2.29,z,2.5,.23,2.32);
  for(const s of [-1,1])for(const d of [-1,1])a.box("#faf1ce",x+s,1.7,z+d*.92,.11,1,.11);
  for(let i=0;i<6;i++)a.box(i%2?"#d04639":"#fff5e6",boom.x+(i-2.5)*.37,1,boom.z,.37,.13,.12);
  a.box("#69696a",-93,.055,88,3.5,.11,2.3);
  a.box("#505860",-87,.031,86,4,.062,12);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){
    a.box((i+j)%2?"#fcf7e7":"#222933",-88.8+i*.4,.07,87+j*.4,.4,.015,.4);
  }
  a.box("#376754",boom.x-boom.w,.55,boom.z,.14,1.1,.14);
  const pad=a.finish();pad.name="exam-booth";scene.add(pad);
}
