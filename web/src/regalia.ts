import * as T from "three";

const gold=new T.MeshStandardMaterial({color:0xffc449,metalness:.58,roughness:.27,emissive:0x794100});
const light=(color:number)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.52,roughness:.26});
const gems=[0x34ede0,0xff568b,0xffbd40,0x927cff,0x7ec5ff].map(light);
function add(parent:T.Group,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
  const part=new T.Mesh(g,m);part.position.set(x,y,z);parent.add(part);return part;
}
export function crown(group:T.Group,y:number){
  const base=y+.22;
  add(group,new T.CylinderGeometry(.44,.405,.14,32),gold,0,base,0);
  for(let i=0;i<10;i++){
    const angle=i*Math.PI/5,x=Math.sin(angle)*.42,z=Math.cos(angle)*.42;
    const h=i%2?.15:.24;
    add(group,new T.ConeGeometry(.13,h,5),gold,x,base+.05+h/2,z);
    add(group,new T.OctahedronGeometry(.055),gems[i%5],x,base+.05+h,z);
    add(group,new T.OctahedronGeometry(.06),gems[i%5],x*1.06,base,z*1.06);
  }
}
export function cape(group:T.Group,y:number){
  const velvet=new T.MeshStandardMaterial({color:"#701951",side:T.DoubleSide});
  const mantle=add(group,new T.CylinderGeometry(.27,.53,.77,32,1,true,Math.PI/2,Math.PI),velvet,0,y-.22,-.09);
  mantle.rotation.x=.19;
  add(group,new T.CylinderGeometry(.53,.545,.046,32,1,true,Math.PI/2,Math.PI),gold,0,y-.594,-.168);
  for(const s of [-1,1]){
    add(group,new T.SphereGeometry(.118,14,10),gold,s*.237,y+.166,0).scale.y=.53;
    add(group,new T.BoxGeometry(.027,.43,.024),gold,s*.083,y,.23).rotation.z=-s*.28;
  }
  add(group,new T.OctahedronGeometry(.073),gems[0],0,y+.11,.257);
}
export function boots(group:T.Group,x:number,y:number){
  add(group,new T.CylinderGeometry(.143,.124,.17,12),gold,x,y,0);
  for(const dy of [-.08,.06])add(group,new T.TorusGeometry(.144,.018,6,22),gems[0],x,y+dy,0).rotation.x=Math.PI/2;
}
export function staff(){
  const group=new T.Group();
  add(group,new T.CylinderGeometry(.025,.03,1.05,12),gold,0,.15,0);
  add(group,new T.TorusGeometry(.165,.026,8,28),gold,0,.74,0);
  add(group,new T.OctahedronGeometry(.109),gems[0],0,.74,0).scale.y=1.4;
  for(let i=0;i<5;i++)add(group,new T.OctahedronGeometry(.05),gems[i],.16*Math.cos(i*.785),.74+.16*Math.sin(i*.785),0);
  return group;
}

export function wings(parent:T.Group,style:number,y:number){
  const pair:T.Group[]=[];
  const colors=[[0x457cc9,0x9edbff],[0xdd366f,0xff9b5f],[0x146284,0x39d2b2],[0xf09529,0xffdf74]][style];
  const palette=[light(colors[0]),light(colors[1]),light(0xfffaea)];
  for(const side of [-1,1]){
    const wing=new T.Group();
    wing.name=side<0?"wing-left":"wing-right";
    wing.position.set(side*.16,y,-.47);wing.scale.x=side;
    parent.add(wing);pair.push(wing);
    const count=[7,4,8,10][style];
    for(let i=0;i<count;i++){
      const f=i/(count-1),a=.79-1.47*f,len=(1.42-.74*f)*(style===3?1.22:1);
      const shape=new T.Shape();
      shape.moveTo(0,0);
      const w=style===1?.42:.16;
      shape.bezierCurveTo(len*.35,w,len*.82,w,len,style===1?.02:.19);
      shape.bezierCurveTo(len*.81,-w,len*.22,-w,0,0);
      const g=new T.ExtrudeGeometry(shape,{depth:.028,bevelThickness:.012,bevelSize:.012,bevelSegments:2,curveSegments:8});
      const feather=add(wing,g,palette[i%2],0,0,-i*.012);
      feather.rotation.z=a;
      const inner=add(wing,g,palette[2],0,0,-.16-i*.01);
      inner.rotation.z=a+.065;inner.scale.set(.63,.61,1);
      if(style===3)add(wing,new T.OctahedronGeometry(.049),gems[i%5],len*.68*Math.cos(a),len*.68*Math.sin(a),-.22);
    }
    add(wing,new T.OctahedronGeometry(.124),gold,0,0,-.23);
  }
  return pair;
}
