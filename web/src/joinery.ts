import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
// Bake fixed architecture into a single vertex-coloured mesh per building.
export function architecture(){
  const parts:T.BufferGeometry[]=[];
  function add(source:T.BufferGeometry,color:string,x:number,y:number,z:number){
    const g=source.index?source.toNonIndexed():source;
    g.deleteAttribute("uv");g.translate(x,y,z);g.computeVertexNormals();
    const tint=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let n=0;n<colors.length;n+=3)tint.toArray(colors,n);
    g.setAttribute("color",new T.BufferAttribute(colors,3));parts.push(g);
  }
  const box=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
  function finish(){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide}));
    mesh.receiveShadow=mesh.castShadow=true;
    return mesh;
  }
  return {add,box,finish};
}

export const WALL=.30;
const oak="#b67a49",dark="#815031",light="#e4b882",cream="#faebce";

// Face coordinates use the outside wall plane as depth zero. Side runs
// terminate at the two end walls. One post covers each butt joint.
export function oakShell(parent:T.Group,hx:number,hz:number,h:number,base:number,opening:number,brick=false){
  const {box,finish}=architecture();
  h-=.155; // tuck the wall into the slab by 5 mm, with trim below its underside
  for(const side of [-1,1]){
    const front=side===1?opening:0;
    const wall=brick?.28:0;
    const a=hx-wall,b=hz-wall;
    if(front){
      for(const s of [-1,1])box(cream,s*(a+front)/2,h/2,b-WALL/2,a-front,h,WALL);
      const head=brick?3:2.8;
      box(cream,0,(h+head)/2,b-WALL/2,2*front,h-head,WALL);
      for(const s of [-1,1])box(oak,s*front,head/2,hz+.13,.16,head,.36);
      box(dark,0,head+.09,hz+.14,front*2+.24,.18,.37);
    }else box(cream,0,h/2,side*(b-WALL/2),a*2,h,WALL);
    box(cream,side*(a-WALL/2),h/2,0,WALL,h,2*(b-WALL));
    for(const s of [-1,1]){
      box(oak,side*(hx-.035),(h-.49)/2,s*(hz-.035),.39,h-.49,.39);
      box(light,side*(hx+.18),(h-.5)/2,s*(hz-.02),.05,h-.51,.085);
    }
    for(const [y,thick,lip,c] of [[.13,.21,.12,dark],[h-.39,.14,.17,oak],[h-.20,.216,.29,dark],[h-.048,.076,.33,light]] as const){
      const gap=y<1?front:0;
      const extent=hx+lip,depth=hz+lip;
      for(const s of [-1,1])box(c,s*(extent+gap)/2,y,side*(depth-.1),extent-gap,thick,.2);
      box(c,side*(extent-.1),y,0,.2,thick,2*depth-.4);
    }
  }
  const mesh=finish();mesh.position.y=base;mesh.name="oak-shell";
  parent.add(mesh);return mesh;
}

// Deep reveal, with the glass set 18 cm behind the leading edge.
export function casement(width:number,height:number,door=false){
  const {box,finish}=architecture();
  for(const s of [-1,1]){
    box(dark,s*(width/2+.065),height/2,.13,.13,height,.32);
    box(light,s*(width/2+.066),height/2,.31,.082,height,.04);
  }
  box(oak,0,height+.08,.14,width+.38,.16,.38);
  box(dark,0,0,.18,width+.44,.13,.47);
  if(!door){
    box("#afcfd3",0,height/2,.081,width,height,.08);
    for(const x of [-1,0,1])box(oak,x*width*.44,height/2,.168,.075,height,.08);
    box(oak,0,height*.52,.203,width,.08,.094);
    box(light,0,.10,.219,width,.09,.28);
  }
  const m=finish();
  Object.assign(m.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return m;
}
