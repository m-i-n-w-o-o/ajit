import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {toolFor} from "./tools.ts";
const cache=new Map<number,T.Group>();
export function toolMesh(id:number){
  const old=cache.get(id);if(old)return old.clone();
  const {shape,tier:t,kind}=toolFor(id),g=new T.Group();g.name=kind;
  const ash=0xcf9054,black=0x303238,metal=0xc6c8cb,bronze=0xc58857,red=0xe04532,
    steel=[0x797875,0x969ea5,0xe0ddd6][t],shaft=[ash,black,0x774432][t],
    accent=[0xeece99,0x59676b,shape===0?0x12947e:red][t];
  const paints=new Map<number,T.MeshStandardMaterial>();
  function add(geo:T.BufferGeometry,c:number,x:number,y:number,z=0){
    const shiny=[steel,metal,bronze].includes(c);
    if(!paints.has(c))paints.set(c,new T.MeshStandardMaterial({color:c,metalness:shiny?.38:.04,roughness:shiny?.32:.73}));
    const m=new T.Mesh(geo,paints.get(c)!);m.castShadow=true;m.position.set(x,y,z);g.add(m);return m;
  }
  const rod=(c:number,y:number,h:number,r:number,b=r,x=0,z=0)=>add(new T.CylinderGeometry(r,b,h,16),c,x,y,z);
  const box=(c:number,x:number,y:number,w:number,h:number,d:number,z=0)=>
    add(new RoundedBoxGeometry(w,h,d,2,.019),c,x,y,z);
  function rim(c:number,y:number,w:number,h:number,r:number){
    const m=add(new T.TorusGeometry(w,r,8,40),c,0,y);m.scale.y=h/w;return m;
  }
  if(shape===0){
    rod(shaft,.18,.68,.025,.033);
    for(const s of [-1,1]){
      const blade=add(new T.CylinderGeometry(s>0&&t?.065:.004,.04,.26,6),steel,s*.151,.444);
      blade.rotation.z=-s*1.84;blade.scale.z=.55;
      if(s>0&&t)box(steel,.275,.41,.022,.131,.04).rotation.z=-.26;
    }
    box(t?black:steel,0,.47,.102,.091,.105);
    if(t===2){box(steel,0,.17,.042,.52,.018,.026);box(accent,0,.17,.021,.495,.014,.04)}
  }else if(shape===1){
    const c=[ash,black,metal][t];
    rod(c,.04,.36,.026,.021);rod(c,.35,.26,.055,.026);rod(c,.57,.18,.055);
    rod(c,-.131,.026,.037);rod(accent,.22,.023,.03);
    for(let j=0;j<5;j++)rod(t?accent:0xffe9c9,-.09+j*.033,.009,.025);
  }else if(shape===2){
    rod(t?black:metal,.26,.8,.011);rod(black,-.028,.23,.022);
    const head=box([steel,black,bronze][t],.067,.643,.164,t?.109:.085,t?.138:.05);
    head.rotation.z=.29;
    for(let j=0;j<3;j++)box(t===1?steel:black,.073,.63+j*.015,.108,.005,.008,t?.069:.026).rotation.z=.29;
  }else if(shape===3){
    rod(t===1?0x515744:shaft,.17,.45,.022);
    rim(shaft,-.088,.075,.061,.017);
    const blade=new T.Shape();blade.moveTo(-.127,.34);blade.lineTo(.127,.34);blade.lineTo(.121,.52);
    blade.quadraticCurveTo(0,t===1?.57:.77,-.121,.52);blade.closePath();
    add(new T.ExtrudeGeometry(blade,{depth:.025,bevelSegments:2,bevelSize:.01,bevelThickness:.008}),t===1?0x73765c:steel,0,0);
    rod(shaft,.35,.18,.015,.037,0,.032);
    if(t===1)box(black,0,.315,.102,.063,.073);
    if(t===2)for(const s of [-1,1])box(0x979796,s*.077,.46,.009,.17,.008,.035).rotation.z=s*.16;
  }else if(shape===4){
    box(t===2?shaft:black,0,.039,.072,.35,.055);
    const c=[metal,black,bronze][t];
    add(new T.CylinderGeometry(.219,.181,.09,36),c,0,.4).rotation.x=Math.PI/2;
    add(new T.CylinderGeometry(.198,.198,.01,36),t===1?black:steel,0,.4,.046).rotation.x=Math.PI/2;
    rim(c,.4,.21,.21,.014).position.z=.055;
    if(t===1)rim(black,.63,.072,.035,.014);
    for(const x of [-.031,.031])rod(metal,.237,.017,.011,.011,x,.053);
  }else if(shape===5){
    rod(t===1?ash:shaft,.165,.6,.026,.039);
    box(t===0?ash:t===1?0x55575a:bronze,0,.443,t===2?.19:.345,t===0?.17:.136,.138);
    if(t)for(const s of [-1,1])rod(t===1?steel:bronze,.443,.092,.091,.077,s*.148).rotation.z=-s*Math.PI/2;
    if(t===2)box(black,0,.443,.111,.097,.147);
  }else{
    const c=[ash,0x173e50,metal][t];rod(t===2?0xfff3dc:shaft,0,.25,.027);
    for(const s of [-1,1])rod(c,.18,.21,.013,.018,s*.044).rotation.z=-s*.44;
    rim(c,.41,.155,.2,.016);
    for(let i=-6;i<=6;i++){
      const n=i/7,k=Math.sqrt(1-n*n);
      box(0xc5bca4,n*.155,.41,.003,k*.39,.003);
      box(0xc5bca4,0,.41+n*.2,k*.3,.003,.003,.002);
    }
    if(t)for(const s of [-1,1])box(t===2?red:0x238a91,.156*s,.41,.035,.104,.034);
  }
  if(t&&shape!==1){
    rod(t===2&&shape===6?metal:shaft,-.012,.19,.033);
    for(let j=0;j<5;j++)rod(accent,j*.033-.083,.007,.034);
    rod(steel,.102,.019,.034);
  }
  cache.set(id,g);return g.clone();
}
