import {slot} from "./slots";
import * as THREE from "three";

export type CharacterAction = "idle" | "walk" | "run" | "jump" | "mine" | "deposit" | "emote" | "sit";
export type EmoteName = "wave" | "heart" | "bow" | "cry" | "angry" | "dance" | "sit";
export type Gender = "male" | "female";

export const EMOTES: Array<{ id: EmoteName; label: string; icon: string }> = [
  { id: "wave", label: "손인사", icon: "👋" },
  { id: "heart", label: "손하트", icon: "🫶" },
  { id: "bow", label: "꾸벅", icon: "🙇" },
  { id: "cry", label: "울기", icon: "😭" },
  { id: "angry", label: "화내기", icon: "😠" },
  { id: "dance", label: "춤추기", icon: "💃" },
  { id: "sit", label: "앉기", icon: "🪑" },
];

function paintedTexture(face: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = face ? "#ffc49f" : "#eed2a1";
  ctx.fillRect(0,0,1024,512);
  if (face) {
    const oval = (x:number,y:number,w:number,h:number,color:string) => {
      ctx.fillStyle=color; ctx.beginPath(); ctx.ellipse(x,y,w,h,0,0,Math.PI*2); ctx.fill();
    };
    ctx.lineCap="round";
    for (const side of [-1,1]) {
      const x=256+side*62;
      const blush=ctx.createRadialGradient(x+side*25,302,0,x+side*25,302,33);
      blush.addColorStop(0,"#ff856dba"); blush.addColorStop(1,"#ff856d00");
      ctx.fillStyle=blush; ctx.fillRect(x+side*25-34,268,68,68);
      oval(x,265,29,36,"#452821"); oval(x,270,29,34,"#fff6e9");
      oval(x-side*3,270,21,31,"#321e1c"); oval(x-side*3,282,16,16,"#814b33");
      oval(x-side*3,266,14,23,"#251719"); oval(x-6,252,6,8,"white"); oval(x+7,285,3,3,"white");
      ctx.strokeStyle="#57332b"; ctx.lineWidth=7; ctx.beginPath();ctx.moveTo(x-21,214);ctx.quadraticCurveTo(x,202,x+21,214);ctx.stroke();
    }
    ctx.strokeStyle="#90442e";ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(231,329);ctx.quadraticCurveTo(256,344,281,329);ctx.stroke();
  } else {
    ctx.fillStyle="#88592835";
    for(let i=0;i<1024;i+=5)ctx.fillRect(i,0,2,512);
    for(let i=0;i<512;i+=4)ctx.fillRect(0,i,1024,1);
  }
  const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace; return map;
}

export class ChibiCharacter {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly leftArm = new THREE.Group();
  readonly rightArm = new THREE.Group();
  readonly leftLeg = new THREE.Group();
  readonly rightLeg = new THREE.Group();
  readonly hoe = new THREE.Group();
  readonly backpack = new THREE.Group();
  private action: CharacterAction = "idle";
  private emote: EmoteName | null = null;
  private actionStarted = 0;
  private wasAirborne = false;
  private landedAt = -10_000;
  private gender: Gender = "male";
  private readonly models = new Map<Gender,Promise<THREE.Group>>();

  readonly ready:Promise<void>;
  constructor(gender: Gender = "male") {
    this.root.add(this.bodyPivot,this.headPivot,this.leftArm,this.rightArm,this.leftLeg,this.rightLeg,this.backpack);
    this.headPivot.position.y=1.475;
    this.leftArm.position.set(-.267,.928,0); this.rightArm.position.set(.267,.928,0);
    this.leftLeg.position.set(-.138,.49,0); this.rightLeg.position.set(.138,.49,0);
    this.backpack.position.set(0,.742,-.292);
    this.ready=this.setGender(gender);
  }

  async setGender(gender:Gender) {
    this.gender=gender;
    if(!this.models.has(gender)){
      this.models.set(gender,slot("char_"+gender,gender==="male"?"crop":"bob",["head","body","leftArm","rightArm","leftLeg","rightLeg","bag","tool"]).then(scene=>{
        if(!scene)throw Error("캐릭터 파일을 열 수 없어요.");
        scene.traverse(m=>{
          if(!(m instanceof THREE.Mesh))return;
          m.castShadow=true;
          if(scene.userData.original && (m.name==="face" || m.name==="linen"))m.material=new THREE.MeshStandardMaterial({map:paintedTexture(m.name==="face")});
        });
        return scene;
      }));
    }
    const model=await this.models.get(gender)!;
    if(this.gender!==gender)return;
    const pivots={head:this.headPivot,body:this.bodyPivot,leftArm:this.leftArm,rightArm:this.rightArm,leftLeg:this.leftLeg,rightLeg:this.rightLeg,bag:this.backpack,tool:this.hoe};
    for(const [name,pivot] of Object.entries(pivots))pivot.clear().add(model.getObjectByName(name)!.clone());
    this.rightArm.add(this.hoe);
    this.hoe.position.set(0,-.407,.035);
  }

  getAction(): CharacterAction { return this.action; }

  trigger(action: CharacterAction, now = performance.now()): void {
    this.action = action;
    this.actionStarted = now;
    if (action !== "emote") this.emote = null;
  }

  playEmote(emote: EmoteName, now = performance.now()): void {
    this.action = emote === "sit" ? "sit" : "emote";
    this.emote = emote;
    this.actionStarted = now;
  }

  update(elapsed: number, now: number, moveAmount: number, grounded: boolean): void {
    const time = now / 1000;
    if (!grounded) this.wasAirborne = true;
    else if (this.wasAirborne) { this.wasAirborne = false; this.landedAt = now; }
    const moving = moveAmount > 0.02;
    if (this.action !== "jump" && this.action !== "mine" && this.action !== "deposit" && this.action !== "emote" && this.action !== "sit") {
      this.action = moving ? (moveAmount > 0.72 ? "run" : "walk") : "idle";
    }

    const gaitRate = this.action === "run" ? 11.4 : 7.6;
    const gait = moving ? Math.sin(time * gaitRate) : Math.sin(time * 2.4) * 0.08;
    const idleBreath = Math.sin(time * 2.2) * 0.018;
    const progress = Math.min(1, Math.max(0, (now - this.actionStarted) / 850));

    this.bodyPivot.position.y = 0.76 + idleBreath + (moving && grounded ? Math.abs(gait) * 0.055 : 0);
    this.bodyPivot.rotation.z = moving ? Math.sin(time * gaitRate) * 0.04 : Math.sin(time * 1.1) * 0.015;
    this.headPivot.rotation.x = 0;
    this.headPivot.rotation.z = Math.sin(time * 1.15) * 0.018;
    this.leftLeg.rotation.x = moving ? gait * 0.68 : Math.sin(time * 1.4) * 0.02;
    this.rightLeg.rotation.x = moving ? -gait * 0.68 : -Math.sin(time * 1.4) * 0.02;
    this.leftArm.rotation.x = moving ? -gait * 0.45 : Math.sin(time * 1.3) * 0.025;
    this.rightArm.rotation.x = moving ? gait * 0.45 : -Math.sin(time * 1.3) * 0.025;
    this.leftArm.rotation.z = -0.08;
    this.rightArm.rotation.z = 0.08;
    this.hoe.rotation.z = -.18;
    this.bodyPivot.rotation.x = this.bodyPivot.rotation.y = this.leftLeg.rotation.z = 0;
    this.headPivot.position.y = 1.475 + idleBreath;
    if(moving && this.action==="sit") this.action="walk";
    this.backpack.rotation.x = moving ? Math.sin(time * gaitRate) * 0.035 : Math.sin(time * 1.8) * 0.012;
    const landingProgress = Math.min(1, Math.max(0, (now - this.landedAt) / 220));
    const landingSquash = now - this.landedAt < 220 ? Math.sin(landingProgress * Math.PI) : 0;
    this.root.scale.set(1 + landingSquash * 0.1, 1 - landingSquash * 0.16, 1 + landingSquash * 0.08);

    if (this.action === "mine") {
      const swing = Math.sin((now - this.actionStarted) / 150);
      this.bodyPivot.position.y = 0.61 + Math.max(0, swing) * 0.04;
      this.bodyPivot.rotation.x = 0.37;
      this.leftLeg.rotation.x = -0.6;
      this.rightLeg.rotation.x = 0.55;
      this.leftArm.rotation.x = -0.62;
      this.rightArm.rotation.x = -1.15 + swing * 0.28;
      this.hoe.rotation.z = -1.35 + swing * 0.55;
      if (progress >= 1) this.action = "idle";
    } else if (this.action === "deposit") {
      this.backpack.rotation.x = -0.7 * Math.sin(progress * Math.PI);
      this.rightArm.rotation.x = -0.55 * Math.sin(progress * Math.PI);
      if (progress >= 1) this.action = "idle";
    } else if (this.action === "emote" && this.emote) {
      const wave = Math.sin((now - this.actionStarted) / 90);
      switch (this.emote) {
        case "wave": this.rightArm.rotation.z = 1.75; this.rightArm.rotation.x = wave * 0.38; break;
        case "heart": this.leftArm.rotation.z = 1.2; this.rightArm.rotation.z = -1.2; this.leftArm.rotation.x = -0.9; this.rightArm.rotation.x = -0.9; break;
        case "bow": this.bodyPivot.rotation.x = 0.48 * Math.sin(Math.min(1, progress * 2) * Math.PI / 2); break;
        case "cry": this.headPivot.rotation.x = 0.22; this.leftArm.rotation.z = 1.2; this.rightArm.rotation.z = -1.2; break;
        case "angry": this.bodyPivot.rotation.z = Math.sin(time * 18) * 0.08; this.leftArm.rotation.z = 1.1; this.rightArm.rotation.z = -1.1; break;
        case "dance": this.bodyPivot.rotation.y = Math.sin(time * 5) * 0.4; this.leftArm.rotation.z = Math.sin(time * 5) * 1.1; this.rightArm.rotation.z = -Math.sin(time * 5) * 1.1; this.leftLeg.rotation.z = Math.sin(time * 5) * 0.35; break;
        default: break;
      }
      if (progress >= 1) { this.action = "idle"; this.emote = null; }
    } else if (this.action === "sit") {
      this.bodyPivot.position.y = 0.61;
      this.bodyPivot.rotation.x = 0.18;
      this.leftLeg.rotation.x = -1.05;
      this.rightLeg.rotation.x = -1.05;
      this.leftArm.rotation.x = -0.15;
      this.rightArm.rotation.x = -0.15;
    }

    if (this.action === "jump" && grounded) this.action = moving ? "walk" : "idle";
    this.root.updateMatrixWorld(true);
    void elapsed;
  }
}



// Standalone NPCs use a ground-level origin, independent of the player rig.
export async function attendant(shop:boolean){
  const custom=await slot(shop?"npc_shop":"npc_bank");
  if(custom){
    custom.traverse(m=>{if(m instanceof THREE.Mesh)m.castShadow=true});
    return custom;
  }
  const doll=new ChibiCharacter(shop?"female":"male");
  await doll.ready;
  doll.update(0,0,0,true);
  doll.hoe.visible=doll.backpack.visible=false;
  const accent=shop?"#386044":"#29394e";
  function piece(color:string,x:number,y:number,z:number,w:number,h:number,d:number){
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),new THREE.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    doll.root.add(mesh);
    return mesh;
  }
  if(shop){
    piece(accent,0,1.87,0,.558,.292,.52);
    piece(accent,0,1.91,.4,.46,.052,.34);
    piece("#edc277",0,2.01,.494,.065,.064,.021);
    piece(accent,0,.694,.14,.283,.32,.115);
    piece("#e3b877",0,.665,.253,.129,.077,.018);
  }else{
    for(const side of [-1,1]){
      piece(accent,side*.13,.761,.133,.132,.267,.105).rotation.z=-side*.18;
    }
    piece("#a43138",0,.835,.231,.042,.135,.026);
    piece("#bf4540",0,.956,.227,.06,.046,.035);
    piece("#e1c277",.16,.84,.243,.058,.023,.012);
  }
  return doll.root;
}
