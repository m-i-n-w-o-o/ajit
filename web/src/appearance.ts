import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import type {EmoteName,Gender} from "./character";
import type {Rig} from "./rig";
import {samples,type Wardrobe} from "./wardrobe";

// Draw once per expression in a 0.8 m square centred at eye level.
const faces=new Map<string,T.CanvasTexture>();
function decal(name:EmoteName){
  const cached=faces.get(name);
  if(cached)return cached;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=256;
  const c=canvas.getContext("2d")!;
  c.lineCap="round";
  function oval(x:number,y:number,w:number,h:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fill();
  }
  function arc(x:number,y:number,w:number,h:number,color="#512d29",width=6){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x-w,y);
    c.quadraticCurveTo(x,y+h,x+w,y);c.stroke();
  }
  for(const s of [-1,1]){
    const x=128+s*54;
    if(name==="heart"){
      c.fillStyle="#e92856";c.beginPath();c.moveTo(x,154);
      c.bezierCurveTo(x-69,108,x-13,87,x,116);
      c.bezierCurveTo(x+13,87,x+69,108,x,154);c.fill();
      oval(x-12,116,5,4,"white");
    }
    if(name==="bow"||name==="dance"){
      oval(x,126,33,35,"#f5c49d");
      arc(x,128,25,name==="bow"?19:-34,"#2d1716",10);
    }
    if(name==="cry"){
      arc(x,85,25,9,"#68402e");
      oval(x+s*8,168,9,23,"#67caff");
      oval(x+s*8,173,3,8,"white");
    }else if(name==="angry"){
      c.strokeStyle="#482822";c.lineWidth=11;c.beginPath();
      c.moveTo(x-s*28,111);c.lineTo(x+s*27,77);c.stroke();
      oval(x+s*13,166,22,10,"#ff584d99");
    }else{
      oval(x+s*19,166,21,10,"#fe68867f");
      if(name==="wave")oval(x+6,130,6,6,"white");
    }
  }
  if(name==="cry"||name==="angry"){
    oval(128,186,31,14,"#f4bc93");arc(128,192,21,-21);
  }else if(name!=="bow"){
    oval(128,191,23,name==="dance"?21:13,"#822c34");
    oval(128,197,15,6,"#ff8892");
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  faces.set(name,texture);
  return texture;
}

export class Appearance {
  private face={value:null as T.Texture|null};
  private opacity={value:0};
  private shirt={value:new T.Color()};
  private shoes={value:new T.Color()};
  private bag={value:new T.Color()};
  private cap=new T.Group();
  private trainers:T.Group[]=[];
  private upper=new T.MeshStandardMaterial();
  private fabric=new T.MeshStandardMaterial();
  constructor(mesh:T.SkinnedMesh,rig:Rig,gender:Gender){
    const female=gender==="female";
    const material=(mesh.material as T.MeshStandardMaterial).clone();
    mesh.material=material;
    // Project in normalized bind space so the texture follows the skinned
    // surface, including turns, without a floating billboard or z fighting.
    const bind=mesh.matrixWorld.clone();
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{bindPose:{value:bind},eye:{value:new T.Vector2(female?.01:.016,female?1.41:1.35)},
        face:this.face,expression:this.opacity,shirt:this.shirt,shoes:this.shoes,bag:this.bag});
      shader.vertexShader="uniform mat4 bindPose; varying vec3 restPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrestPoint=(bindPose*vec4(position,1.)).xyz;");
      shader.fragmentShader=`varying vec3 restPoint;
        uniform vec2 eye;
        uniform vec3 shirt, shoes, bag;
        uniform sampler2D face;
        uniform float expression;
      `+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        vec3 p=restPoint;
        if(p.y<.135) diffuseColor.rgb*=shoes;
        float waist=eye.y-.83;
        if(p.y>waist-.02 && p.y<waist+.53 && abs(p.x)<.26 && length(vec2(p.x,p.y-waist-.53))>.14){
          diffuseColor.rgb*=p.z<-.15 ? bag : shirt;
        }
        if(expression>0. && p.z>.18){
          vec2 point=(p.xy-eye)/.8+.5;
          vec4 mark=texture2D(face,point);
          diffuseColor.rgb=mix(diffuseColor.rgb,mark.rgb,mark.a*expression);
        }`);
    };
    const head=rig.joint("Head").bone;
    this.cap.scale.setScalar(1/head.getWorldScale(new T.Vector3()).x);
    this.cap.quaternion.copy(head.getWorldQuaternion(new T.Quaternion())).invert();
    head.add(this.cap);
    const y=1.78-rig.joint("Head").point.y;
    const crown=new T.Mesh(new T.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2),this.fabric);
    crown.scale.set(.51,.36,.52);crown.position.y=y;
    const brim=new T.Mesh(new T.SphereGeometry(1,32,12),this.fabric);
    brim.scale.set(.43,.032,.32);brim.position.set(0,y,.4);
    const band=new T.Mesh(new T.CylinderGeometry(.513,.518,.065,48),this.fabric);
    band.position.y=y-.018;
    this.cap.add(crown,brim,band);
    for(const side of ["Left","Right"]){
      const {bone,point}=rig.joint(side+"Foot");
      const shoe=new T.Group();
      shoe.scale.setScalar(1/bone.getWorldScale(new T.Vector3()).x);
      shoe.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion())).invert();
      bone.add(shoe);
      const width=female?.204:.228,depth=female?.344:.37;
      const x=female?0:side==="Left"?.015:-.022,z=female?.05:.049;
      const sole=new T.MeshStandardMaterial({color:"#fff7ec"});
      const part=(w:number,h:number,d:number,y:number,dz:number,material:T.Material)=>{
        const box=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,.065),material);
        box.position.set(x,y-point.y,z+dz);
        shoe.add(box);
      };
      part(width,.128,depth,.076,0,this.upper);
      part(width+.004,.037,depth+.003,.0185,0,sole);
      for(const dz of [.005,.048])part(.115,.012,.017,.143,dz,sole);
      shoe.visible=false;
      this.trainers.push(shoe);
    }
    this.cap.visible=false;
  }
  // Different ankle binds give the rigid soles a small vertical offset
  // from the skinned feet. Correct only world Y, retaining stride and lift.
  private bounds=new T.Box3();
  private inverse=new T.Matrix4();
  alignSoles(root:T.Group,standing:boolean){
    if(!this.trainers[0].visible)return;
    for(const shoe of this.trainers)shoe.position.setScalar(0);
    if(!standing)return;
    this.bounds.makeEmpty();
    for(const shoe of this.trainers){
      shoe.updateWorldMatrix(true,false);
      this.bounds.expandByObject(shoe.children[1],true);
    }
    const dy=root.matrixWorld.elements[13]-this.bounds.min.y;
    for(const shoe of this.trainers){
      const m=this.inverse.copy(shoe.parent!.matrixWorld).invert().elements;
      shoe.position.set(m[4]*dy,m[5]*dy,m[6]*dy);
    }
  }

  wear(state:Wardrobe){
    const tint=(i:number)=>state.equipped[i]?samples[state.selected[i]]?.color:undefined;
    this.shirt.value.set(tint(1)??"white");
    this.shoes.value.set(tint(0)??"white");
    this.bag.value.set(tint(4)??"white");
    for(const shoe of this.trainers)shoe.visible=!!tint(0);
    this.upper.color.copy(this.shoes.value);
    this.cap.visible=!!tint(3);
    this.fabric.color.set(tint(3)??"white");
  }
  express(name:EmoteName|null,age:number){
    if(name)this.face.value=decal(name);
    this.opacity.value=name?T.MathUtils.clamp(Math.min(age,1.95-age)/.13,0,1):0;
  }
}
