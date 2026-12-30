import * as royal from "./regalia";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import type {EmoteName,Gender} from "./character";
import type {Rig} from "./rig";
import {completedSet,samples,type Wardrobe} from "./wardrobe";

// Draw once per expression in a 0.8 m square centred at eye level.
const faces=new Map<string,T.CanvasTexture>();
export const skinTones=["#facba5","#e4ad73","#b97b56"];
const moods=["neutral","smile","welcome","heart","shy","cry","angry","dance","surprise","sleep","wave","worry"];
export function decal(name:string,tone:number){
  const skin=skinTones[tone]??skinTones[0],key=skin+name;
  const cached=faces.get(key);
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
  // Opaque beneath both the original brows and eyes. Feather only outside
  // the features. Redraw one pair of eyes and a single brow per side.
  for(const side of [-1,1]){
    const x=128+side*54;
    const base=c.createRadialGradient(x,109,56,x,109,71);
    base.addColorStop(0,skin);base.addColorStop(1,skin+"00");
    c.fillStyle=base;c.fillRect(x-71,38,142,142);
    c.strokeStyle="#513028";c.lineWidth=6;c.beginPath();
    const tilt=name==="angry"?12:name==="cry"||name==="worry"?-10:0;
    c.moveTo(x-side*24,79+tilt);c.quadraticCurveTo(x,68,x+side*24,79-tilt);c.stroke();
    if(name==="heart"){
      c.fillStyle="#df2c55";c.beginPath();c.moveTo(x,151);
      c.bezierCurveTo(x-56,108,x-13,94,x,114);
      c.bezierCurveTo(x+13,94,x+56,108,x,151);c.fill();
      oval(x-12,116,4,4,"white");
    }else if(name==="bow"||name==="sleep"||name==="welcome"||name==="smile"||name==="dance"||(name==="wave"&&side===1)){
      arc(x,128,21,name==="bow"||name==="sleep"?17:-27,"#34201c",8);
    }else{
      oval(x,126,24,26,"#fff8eb");oval(x,127,17,25,"#492e24");
      oval(x,125,12,19,"#241918");oval(x-5,114,6,6,"white");
      oval(x+6,135,3,3,"#ffe2b8");
    }
    if(name==="cry"){
      oval(x+side*8,161,8,21,"#67caff");oval(x+side*8,165,3,8,"white");
    }else oval(x+side*16,161,19,name==="shy"?15:8,"#fe68867f");
  }
  c.save();c.translate(128,187);c.scale(1,.55);
  const lip=c.createRadialGradient(0,0,24,0,0,44);
  lip.addColorStop(0,skin);lip.addColorStop(1,skin+"00");
  c.fillStyle=lip;c.fillRect(-44,-44,88,88);c.restore();
  if(name==="surprise"||name==="sleep")oval(128,190,9,name==="sleep"?7:17,"#74372f");
  else if(name==="cry"||name==="worry"||name==="angry")arc(128,192,19,-20);
  else if(name==="bow"||name==="neutral"||name==="shy")arc(128,185,18,10);
  else{oval(128,189,21,name==="dance"?18:11,"#822c34");oval(128,194,13,5,"#ff8892")}
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  faces.set(key,texture);
  return texture;
}

export class Appearance {
  private face={value:null as T.Texture|null};
  private opacity={value:0};
  private tone=0;
  private mood=0;
  private skin={value:new T.Color(skinTones[0])};
  private pants={value:new T.Color("white")};
  private shirt={value:new T.Color()};
  private shoes={value:new T.Color()};
  private bag={value:new T.Color()};
  private pairs=new Map<number,T.Group[]>();
  private back=new T.Group();
  private cap=new T.Group();
  private variants:{slot:number;style:number;group:T.Group}[]=[];
  private trim=[0,1,2].map(()=>new T.MeshStandardMaterial());
  private aura=new T.Mesh(new T.TorusGeometry(.54,.024,8,40),new T.MeshBasicMaterial({color:"#f8de98",transparent:true,opacity:.48,depthWrite:false}));
  private coat=new T.MeshStandardMaterial();
  private pack=new T.MeshStandardMaterial();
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
        skinTint:this.skin,pants:this.pants,face:this.face,expression:this.opacity,shirt:this.shirt,shoes:this.shoes,bag:this.bag});
      shader.vertexShader="uniform mat4 bindPose; varying vec3 restPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrestPoint=(bindPose*vec4(position,1.)).xyz;");
      shader.fragmentShader=`varying vec3 restPoint;
        uniform vec2 eye;
        uniform vec3 skinTint, pants, shirt, shoes, bag;
        uniform sampler2D face;
        uniform float expression;
      `+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        vec3 p=restPoint;
        if(p.y<.135) diffuseColor.rgb*=shoes;
        float waist=eye.y-.83;
        if(p.y>.135 && p.y<=waist-.02 && abs(p.x)<.31) diffuseColor.rgb*=pants;
        vec3 albedo=diffuseColor.rgb;
        bool skinPixel=albedo.r>.36 && albedo.g>.16 && albedo.r>albedo.g*1.07 && albedo.g>albedo.b*1.07;
        bool headSkin=p.y>eye.y-.32 && p.y<eye.y+.32 && p.z>.09;
        bool handSkin=abs(p.x)>.49 && p.y<eye.y-.18;
        if(p.y>waist-.02 && p.y<waist+.53 && abs(p.x)<.26 && length(vec2(p.x,p.y-waist-.53))>.14){
          diffuseColor.rgb*=p.z<-.15 ? bag : shirt;
        }
      `).replace("#include <tonemapping_fragment>",`#include <tonemapping_fragment>
        // Composite after lighting: the GLBs also sculpt the original brows,
        // so changing only albedo would leave a second specular outline.
        if(skinPixel && (headSkin||handSkin)) gl_FragColor.rgb=skinTint;
        if(expression>0. && p.z>.18){
          vec2 delta=p.xy-eye;
          delta.x*=1.+.14*delta.x*delta.x;
          // Keep marks out of the fringe and align the mask with the brow ridge.
          delta.y+=.012*smoothstep(.06,.15,delta.y);
          vec2 point=delta/.8+.5;
          vec4 mark=texture2D(face,point);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mark.rgb,mark.a*expression);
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
    const variant=(slot:number,style:number,parent:T.Object3D)=>{
      const group=new T.Group();
      group.visible=false;parent.add(group);this.variants.push({slot,style,group});
      return group;
    };
    const ivory=new T.MeshStandardMaterial({color:"#fff4d8"});
    const round=(group:T.Group,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,.065),material);
      m.position.set(x,y,z);group.add(m);return m;
    };
    const leather=new T.MeshStandardMaterial({color:"#684539",roughness:.96});
    const brass=new T.MeshStandardMaterial({color:"#ddae66",roughness:.82});
    const glasses=variant(10,0,head);
    glasses.scale.copy(this.cap.scale);glasses.quaternion.copy(this.cap.quaternion);
    const eyeY=(female?1.41:1.35)-rig.joint("Head").point.y;
    glasses.position.x=0;
    for(const side of [-1,1]){
      const lens=new T.Mesh(new T.TorusGeometry(.119,.013,8,36),leather);
      lens.position.set((female?.01:.016)+.164*side,eyeY,.42);lens.rotation.y=side*.24;glasses.add(lens);
      round(glasses,leather,.28*side,eyeY,.235,.016,.018,.34);
    }
    round(glasses,leather,.01,eyeY,.448,.105,.018,.023);
    this.cap.add(crown,band);
    round(variant(3,0,this.cap),ivory,0,y+.055,.495,.14,.095,.035);
    round(variant(3,0,this.cap),this.fabric,0,y+.336,0,.08,.06,.08);
    royal.crown(variant(3,3,this.cap),y);
    variant(3,0,this.cap).add(brim);
    const sunhat=new T.Mesh(new T.CylinderGeometry(.64,.66,.045,48),this.fabric);
    sunhat.position.y=y;variant(3,1,this.cap).add(sunhat);
    const winter=variant(3,2,this.cap);
    const pom=new T.Mesh(new T.SphereGeometry(.109,16,12),ivory);
    pom.position.y=y+.39;winter.add(pom);
    const cuff=new T.Mesh(new T.CylinderGeometry(.537,.55,.105,48),this.fabric);
    cuff.position.y=y;winter.add(cuff);

    const chest=rig.joint("Spine1");
    const trunk=new T.Group();
    trunk.scale.setScalar(1/chest.bone.getWorldScale(new T.Vector3()).x);
    trunk.quaternion.copy(chest.bone.getWorldQuaternion(new T.Quaternion())).invert();
    chest.bone.add(trunk);
    const mid=(female?.84:.77)-chest.point.y;
    this.back.position.y=mid;
    trunk.add(this.back);
    for(const side of ["Left","Right"]){
      const hand=rig.joint(side+"Hand").bone;
      const glove=variant(7,0,hand);
      glove.scale.setScalar(1/hand.getWorldScale(new T.Vector3()).x);
      round(glove,this.trim[0],0,.04,0,.155,.18,.16);
    }
    const belt=variant(8,0,trunk);
    round(belt,this.trim[1],0,mid-.13,0,.61,.085,.48);
    round(belt,brass,0,mid-.13,.26,.127,.096,.039);
    for(const sign of [-1,1])round(variant(9,0,trunk),brass,sign*.08,mid+.173,.246,.021,.219,.021).rotation.z=-sign*.73;
    round(variant(9,0,trunk),this.trim[2],0,mid+.09,.26,.12,.14,.045);
    this.aura.rotation.x=Math.PI/2;this.aura.position.y=mid-.38;
    this.aura.visible=false;trunk.add(this.aura);
    const court=variant(1,3,trunk);
    round(court,this.coat,0,mid,0,.58,.48,.45);
    royal.cape(court,mid);
    for(let style=0;style<3;style++){
      const coat=variant(1,style,trunk),bag=variant(4,style,trunk);
      if(style===2){
        for(let j=-1;j<=1;j++)round(coat,this.coat,0,mid+j*.157,0,.593,.18,.48);
      }else{
        for(const sign of [-1,1]){
          round(coat,this.coat,sign*.144,mid,0,.239,.42+style*.08,.402);
          if(style===1)round(coat,ivory,sign*.109,mid+.136,.21,.088,.19,.037).rotation.z=-sign*.46;
        }
      }
      round(coat,ivory,0,mid,.244,.017,.4,.015);
      for(const sign of [-1,1]){
        const sleeve=round(coat,this.coat,sign*.297,mid+.08,0,.16,.24,.29);
        sleeve.rotation.z=sign*.38;
        round(coat,ivory,sign*.091,mid+.18,.19,.16,.079,.081).rotation.z=sign*.5;
        round(coat,this.coat,sign*.145,mid-.091,.207,.142,.106,.061);
        round(bag,leather,sign*.145,mid,-.472,.048,.345,.055);
        round(bag,brass,sign*.145,mid-.023,-.534,.066,.052,.025);
      }
      for(const dy of [-.12,-.022,.075])round(coat,brass,0,mid+dy,.26,.038,.038,.021);
      round(bag,leather,0,mid+.235,-.305,.213,.125,.048);
      round(bag,this.pack,0,mid+.079,-.435,.454,.149,.117);
      round(bag,this.pack,0,mid,-.32,.51+style*.04,.41+style*.081,.25);
      round(bag,this.pack,0,mid-.062,-.475,.39,.19,.099);
      if(style===1)for(const sign of [-1,1])round(bag,ivory,sign*.29,mid,-.34,.086,.25,.15);
      if(style===2){
        const roll=new T.Mesh(new T.CylinderGeometry(.107,.107,.62,16),ivory);
        roll.rotation.z=Math.PI/2;roll.position.set(0,mid+.233,-.407);bag.add(roll);
      }
    }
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
      part(width*.95,.072,.12,.094,depth*.365,sole);
      part(width,.074,.07,.117,-depth*.41,this.upper);
      for(const dz of [-.026,.012,.05])part(.115,.012,.017,.143,dz,sole);
      for(const style of [1,2]){
        const ankle=variant(0,style,shoe);
        round(ankle,this.upper,x,.14-point.y+style*.024,-.005,width,.079+style*.058,.198);
        if(style===2)round(ankle,sole,x,.28-point.y,-.005,width+.015,.055,.21);
      }
      royal.boots(variant(0,3,shoe),x,.209-point.y);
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
    this.tone=state.skin??0;
    this.mood=state.face??0;
    this.skin.value.set(skinTones[this.tone]??skinTones[0]);
    const tint=(i:number)=>state.equipped[i]?samples[state.selected[i]]?.color:undefined;
    for(const {slot,style,group} of this.variants)
      group.visible=!!tint(slot)&&(slot>=7||samples[state.selected[slot]]?.style===style);
    this.trim.forEach((m,i)=>m.color.set(tint(i+7)??"white"));
    this.aura.visible=!!completedSet(state);
    this.coat.color.set(tint(1)??"white");this.pack.color.set(tint(4)??"white");
    this.pants.value.set(tint(11)??"white");
    this.shirt.value.set(tint(1)??"white");
    this.shoes.value.set(tint(0)??"white");
    this.bag.value.set(tint(4)??"white");
    for(const shoe of this.trainers)shoe.visible=!!tint(0);
    this.upper.color.copy(this.shoes.value);
    this.cap.visible=!!tint(3);
    this.cap.children[0].visible=this.cap.children[1].visible=samples[state.selected[3]]?.style!==3;
    const style=tint(5)?samples[state.selected[5]].style:-1;
    if(style>=0&&!this.pairs.has(style))this.pairs.set(style,royal.wings(this.back,style,0));
    for(const [id,pair] of this.pairs)for(const wing of pair)wing.visible=id===style;
    this.fabric.color.set(tint(3)??"white");
  }
  flap(time:number,flying:boolean){
    for(const pair of this.pairs.values())if(pair[0].visible){
      for(const wing of pair){
        wing.rotation.y=wing.scale.x*(flying?.36+.59*Math.sin(time*9):.36+.05*Math.sin(time*2));
        wing.rotation.z=wing.scale.x*(flying?.13*Math.cos(time*9):-.11);
      }
    }
  }
  express(name:EmoteName|null,age:number){
    const mood=name&&age>=0?name:moods[this.mood];
    this.face.value=decal(mood,this.tone);
    this.opacity.value=name||this.mood?1:0;
  }
}
