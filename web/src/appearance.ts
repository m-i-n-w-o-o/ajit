import {hat,jacket,satchel} from "./outfitThemes";
import * as royal from "./regalia";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import type {EmoteName,Gender} from "./character";
import type {Rig} from "./rig";
import {completedSet,samples,type Wardrobe} from "./wardrobe";

// Draw once per expression in a 0.8 m square centred at eye level.
const faces=new Map<string,T.CanvasTexture>();
// Linear albedo multipliers. Identity leaves the original GLB texture intact.
const skinTones=[[1,1,1],[.91,.72,.5],[.74,.49,.34],[.51,.31,.22]] as const;
const moods=["neutral","smile","welcome","heart","shy","cry","angry","dance","surprise","sleep","wave","worry"];
export function decal(name:string,look?:Wardrobe){
  const key=JSON.stringify([name,look?.eyes,look?.eyeColor,look?.mouth,look?.faceShape]);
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
  c.clearRect(0,0,256,256);
  if(look){
    const ink=["#542d1c","#267456","#2e629a"][look.eyeColor??0];
    for(const sign of [-1,1]){
      const x=128+sign*54;
      if(look.eyes===1)arc(x,130,15,-18,ink,8);
      else if(look.eyes!==undefined||look.eyeColor!==undefined){
        oval(x,128,12,look.faceShape?18:14,ink);oval(x-3,122,4,4,"white");
      }
      if(look.faceShape!==undefined)oval(x,160,look.faceShape?9:16,6,"#f5807966");
    }
    if(look.mouth===0)arc(128,169,16,13);else if(look.mouth===1)oval(128,173,8,9,"#903a38");
  }
  if(name!=="neutral"&&name!=="sit"){
    for(const side of [-1,1]){
      const x=128+side*54;
      // Keep the sculpted eyes and eyebrows. Only animate accents on top.
      if(name==="heart"){
        c.fillStyle="#df2c55";c.beginPath();c.moveTo(x,151);
        c.bezierCurveTo(x-56,108,x-13,94,x,114);
        c.bezierCurveTo(x+13,94,x+56,108,x,151);c.fill();
        oval(x-12,116,4,4,"white");
      }else if(name==="angry"){
        arc(x,101,22,side*2,"#7e3227",5);
      }else if(name==="welcome"||name==="dance"||(name==="wave"&&side===1)){
        const a=x+side*29;
        c.fillStyle="#fff5bd";c.beginPath();c.moveTo(a,88);
        for(const [dx,dy] of [[4,13],[14,17],[4,20],[0,34],[-4,20],[-14,17],[-4,13]])c.lineTo(a+dx,88+dy);
        c.fill();
      }else if(name==="worry"&&side===1)oval(x+32,104,6,11,"#8ce1ff");
      else if(name==="sleep"&&side===1){
        c.font="bold 25px system-ui";c.fillStyle="#44668c";c.fillText("z",x+23,99);
      }
      if(name==="cry"){
        oval(x+side*8,161,8,21,"#67caff");oval(x+side*8,165,3,8,"white");
      }else oval(x+side*16,161,19,name==="shy"?15:8,"#fe68867f");
    }
    if(name==="surprise"||name==="sleep")oval(128,190,9,name==="sleep"?7:17,"#74372f");
    else if(name==="cry"||name==="worry"||name==="angry")arc(128,192,19,-20);
    else if(name==="bow"||name==="shy")arc(128,185,18,10);
    else{oval(128,189,21,name==="dance"?18:11,"#822c34");oval(128,194,13,5,"#ff8892")}
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  faces.set(key,texture);
  return texture;
}

export class Appearance {
  private face={value:null as T.Texture|null};
  private opacity={value:0};
  private mood=0;
  private jaw={value:0};
  private skin={value:new T.Color()};
  private hair={value:new T.Color("white")};
  private pants={value:new T.Color("white")};
  private shirt={value:new T.Color()};
  private shoes={value:new T.Color()};
  private bag={value:new T.Color()};
  private pairs=new Map<number,T.Group[]>();
  private back=new T.Group();
  private cap=new T.Group();
  private garments=[new T.Group(),new T.Group(),new T.Group()];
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
      Object.assign(shader.uniforms,{bindPose:{value:bind},inversePose:{value:bind.clone().invert()},jaw:this.jaw,eye:{value:new T.Vector2(female?.01:.016,female?1.41:1.35)},
        hairTint:this.hair,skinTint:this.skin,pants:this.pants,face:this.face,expression:this.opacity,shirt:this.shirt,shoes:this.shoes,bag:this.bag});
      shader.vertexShader="uniform mat4 bindPose,inversePose; uniform float jaw; varying vec3 restPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrestPoint=(bindPose*vec4(position,1.)).xyz; transformed+=(inversePose*vec4(restPoint.x*jaw*smoothstep(1.04,1.23,restPoint.y)*(1.-smoothstep(1.3,1.56,restPoint.y)),0.,0.,0.)).xyz;");
      shader.fragmentShader=`varying vec3 restPoint;
        uniform vec2 eye;
        uniform vec3 hairTint, skinTint, pants, shirt, shoes, bag;
        uniform sampler2D face;
        uniform float expression;
      `+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        vec3 p=restPoint;
        if(p.y<.135) diffuseColor.rgb*=shoes;
        float waist=eye.y-.83;
        if(p.y>.135 && p.y<=waist-.02 && abs(p.x)<.31) diffuseColor.rgb*=pants;
        vec3 albedo=diffuseColor.rgb;
        // Feather the material mask through the neck and shoulders instead of
        // slicing across the arm at a fixed height. Never replace lighting.
        float warmth=smoothstep(.05,.18,(albedo.r-albedo.g)/max(.001,albedo.r))
                    *smoothstep(.03,.15,(albedo.g-albedo.b)/max(.001,albedo.g));
        float skin=warmth*smoothstep(.12,.35,albedo.r)*max(
          smoothstep(eye.y-.50,eye.y-.35,p.y),
          smoothstep(.24,.48,abs(p.x))*smoothstep(.30,.55,p.y));
        float hair=smoothstep(eye.y+.07,eye.y+.21,p.y)*(1.-smoothstep(.08,.27,albedo.r));
        diffuseColor.rgb*=mix(vec3(1.),skinTint,skin*(1.-hair));
        diffuseColor.rgb*=mix(vec3(1.),hairTint,hair);
        if(p.y>waist-.02 && p.y<waist+.53 && abs(p.x)<.26 && length(vec2(p.x,p.y-waist-.53))>.14){
          diffuseColor.rgb*=p.z<-.15 ? bag : shirt;
        }
        if(expression>0. && p.z>.18){
          vec2 delta=p.xy-eye;
          delta.x*=1.+.14*delta.x*delta.x;
          // Keep marks out of the fringe and align the mask with the brow ridge.
          delta.y+=.012*smoothstep(.06,.15,delta.y);
          vec2 point=delta/.8+.5;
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
    head.add(this.locks);this.locks.scale.copy(this.cap.scale);this.locks.quaternion.copy(this.cap.quaternion);
    const hairMat=new T.MeshStandardMaterial({color:"#633929"});
    for(let i=0;i<8;i++){
      const lock=new T.Mesh(new T.SphereGeometry(1,18,12),hairMat);
      lock.position.set((i%2?1:-1)*(.428-.032*Math.floor(i/2)),eyeY+.17,.035+.062*Math.floor(i/2));
      lock.scale.set(.092,i<2?.345:.16,.17);this.locks.add(lock);
    }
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
    const [hatRoot,coatRoot,bagRoot]=this.garments;
    if(female){coatRoot.scale.set(.95,1.08,.98);bagRoot.scale.setScalar(.94)}
    this.cap.add(hatRoot);hatRoot.position.y=y;
    trunk.add(coatRoot,bagRoot);coatRoot.position.y=bagRoot.position.y=mid;
    this.back.position.y=mid;
    trunk.add(this.back);
    for(const side of ["Left","Right"]){
      const hand=rig.joint(side+"Hand").bone;
      const glove=variant(7,0,hand);
      glove.scale.setScalar(1/hand.getWorldScale(new T.Vector3()).x);
      round(glove,this.trim[0],0,.04,0,.155,.18,.16);
    }
    const belt=variant(8,0,trunk);
    round(belt,this.trim[1],0,mid-.13,.017,.66,.085,.59);
    round(belt,brass,0,mid-.13,.332,.127,.096,.039);
    for(const sign of [-1,1])round(variant(9,0,trunk),brass,sign*.08,mid+.173,.309,.021,.219,.021).rotation.z=-sign*.73;
    round(variant(9,0,trunk),this.trim[2],0,mid+.09,.338,.12,.14,.045);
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

  private look?:Wardrobe;
  private locks=new T.Group();
  wear(state:Wardrobe){
    this.look=state;this.jaw.value=state.faceShape===1?-.10:state.faceShape===0?.045:0;
    this.locks.visible=state.hairStyle!==undefined;
    const mat=this.locks.children[0] as T.Mesh<T.SphereGeometry,T.MeshStandardMaterial>;
    if(mat)mat.material.color.set(["#633929","#272332","#d9ab6f"][state.hairColor??0]);
    this.locks.children.slice(0,2).forEach(lock=>lock.scale.y=[.18,.345,.285][state.hairStyle??0]);
    this.locks.children.forEach((m,i)=>m.visible=i<2||state.hairStyle===2);

    this.hair.value.fromArray([[1,1,1],[.38,.4,.46],[4.8,4.1,2.5],[3,1.65,.95]][state.hairColor??state.hair??0]??[1,1,1]);
    this.mood=state.face??0;
    this.skin.value.fromArray(skinTones[state.skin??0]??skinTones[0]);
    const tint=(i:number)=>state.equipped[i]?samples[state.selected[i]]?.color:undefined;
    for(const {slot,style,group} of this.variants)
      group.visible=!!tint(slot)&&(slot>=7||samples[state.selected[slot]]?.style===style);
    this.trim.forEach((m,i)=>m.color.set(tint(i+7)??"white"));
    this.aura.visible=!!completedSet(state);
    this.coat.color.set(tint(1)??"white");this.pack.color.set(tint(4)??"white");
    this.pants.value.set(tint(11)??"white");
    this.shirt.value.set(tint(1)??["white","#a2794e","#fff4df","#5683ad"][state.basic??0]);
    this.shoes.value.set(tint(0)??"white");
    this.bag.value.set(tint(4)??"white");
    for(const shoe of this.trainers)shoe.visible=!!tint(0);
    this.upper.color.copy(this.shoes.value);
    this.cap.visible=!!tint(3);
    const headpiece=samples[state.selected[3]];
    this.cap.children[0].visible=this.cap.children[1].visible=!headpiece?.theme&&headpiece?.style!==3;
    [3,1,4].forEach((slot,i)=>{
      const group=this.garments[i],part=tint(slot)?samples[state.selected[slot]]:undefined;
      if(group.userData.key===part?.setId)return;
      group.clear();group.userData.key=part?.setId;
      if(part?.theme&&part.number)[hat,jacket,satchel][i](group,part.number,part.color);
    });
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
    const styled=this.look&&[this.look.eyes,this.look.eyeColor,this.look.mouth,this.look.faceShape].some(v=>v!==undefined);
    this.face.value=!styled&&(mood==="neutral"||mood==="sit")?null:decal(mood,this.look);
    this.opacity.value=this.face.value?1:0;
  }
}
