import {flightBank} from "./traversal";
import {toolMesh} from "./toolMesh";
import {toolFor,swingDuration} from "./tools";
import {jetpack} from "./jetpack";
import {Vehicle} from "./vehicle";
import {staff} from "./regalia";
import {Appearance} from "./appearance";
import {samples,wardrobe,type Wardrobe} from "./wardrobe";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {Rig} from "./rig";
import * as THREE from "three";
import {loadModel} from "./assets";

export type CharacterAction = "fly" | "idle" | "walk" | "run" | "jump" | "mine" | "deposit" | "emote" | "sit";
export {EMOTES,type EmoteName,type Gender} from "./itemNames";
import type {EmoteName,Gender} from "./itemNames";
/** Height in metres after normalization of the skinned bind pose. */
export const CHARACTER_HEIGHT = 2.1;

interface BuiltModel { group: THREE.Group; rig: Rig; appearance:Appearance }

export class ChibiCharacter {
  readonly root = new THREE.Group();
  readonly visual = new THREE.Group();
  private mech?:ReturnType<typeof jetpack>;
  transparentOperator(hidden:boolean){
    this.mech?.opacity(hidden);
  }
  setOperator(on:boolean){
    if(on&&!this.mech){this.mech=jetpack();this.root.add(this.mech.root)}
    if(this.mech)this.mech.root.visible=on;
    this.visual.visible=!on;
  }
  readonly accessory = new THREE.Group();
  readonly hoe = new THREE.Group();
  private action: CharacterAction = "idle";
  private emote: EmoteName | null = null;
  private actionStarted = 0;
  private gender: Gender = "male";
  private pending = new Map<Gender, Promise<BuiltModel>>();
  private outfit=wardrobe();
  private current?: BuiltModel;
  private sitBlend = 0;
  private groundSit = false;
  readonly ready: Promise<void>;

  constructor(gender: Gender = "male", preloadOther = true) {
    this.root.add(this.visual);
    this.visual.add(this.accessory);
    this.ready = this.setGender(gender);
    if(preloadOther)void this.ensureModel(gender === "male" ? "female" : "male");
  }

  private ensureModel(gender: Gender) {
    let job = this.pending.get(gender);
    if (!job) {
      job = this.build(gender);
      this.pending.set(gender, job);
    }
    return job;
  }

  private async build(gender: Gender): Promise<BuiltModel> {
    const source = await loadModel(gender === "male" ? "char_male_clean_rigged" : "char_female_rigged");
    if(!source)throw Error("리깅 캐릭터를 불러오지 못했어요.");
    const group = clone(source) as THREE.Group;
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group, true);
    const scale = CHARACTER_HEIGHT / (box.max.y - box.min.y);
    group.scale.multiplyScalar(scale);
    group.position.copy(box.getCenter(new THREE.Vector3())).setY(box.min.y).multiplyScalar(-scale);
    group.updateMatrixWorld(true);
    const mesh = group.getObjectByProperty("isSkinnedMesh", true);
    if (!(mesh instanceof THREE.SkinnedMesh) || mesh.skeleton.bones.length!==65) throw Error("65본 리그가 필요합니다.");
    const rig = new Rig(mesh, group);

    return { group, rig, appearance:new Appearance(mesh,rig,gender) };
  }

  private attachHoe(rig: Rig) {
    const hand = rig.joint("RightHand").bone;
    const scale = hand.getWorldScale(new THREE.Vector3()).x;
    this.hoe.scale.setScalar(1 / scale);
    this.hoe.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion())).invert();
    hand.add(this.hoe);
    if(this.hoe.children.length)return;
    const grip = new THREE.Group();
    grip.position.set(-.027, -.047, .055);
    grip.rotation.set(1.22,-.28,0,"YXZ");
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.023, 0.56, 10),
      new THREE.MeshStandardMaterial({ color: 0x995627 }),
    );
    handle.position.y = 0.15;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, 0.033, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x59636a, metalness: 0.48, roughness: 0.48 }),
    );
    blade.position.set(0, 0.41, 0.062);
    blade.rotation.x = -0.25;
    blade.castShadow = handle.castShadow = true;
    const pick=new THREE.Group();
    const steel=new THREE.MeshStandardMaterial({metalness:.35,roughness:.45});
    for(const sign of [-1,1]){
      const tip=new THREE.Mesh(new THREE.ConeGeometry(.051,.21,8),steel);
      tip.rotation.x=sign*1.8;
      tip.position.set(0,.38,sign*.095);
      tip.castShadow=true;
      pick.add(tip);
    }
    grip.add(handle, blade, pick,staff());
    this.hoe.add(grip);
  }

  stunned=false;
  private rides=new Map<number,Vehicle>();
  private vehicle?:Vehicle;
  get style(){return this.vehicle?.style}
  get motor(){return !!this.vehicle?.motor}
  sitBehind(driver:ChibiCharacter){
    const bike=driver.vehicle;
    if(!bike?.motor)return;
    this.root.position.set(0,0,-.63).applyQuaternion(driver.root.quaternion).add(driver.root.position);
    this.root.quaternion.copy(driver.root.quaternion);
    this.visual.rotation.z=bike.root.rotation.z;
    this.current?.rig.ride(0,0,true,bike.spec);
    if(this.hoe.children.length)this.hoe.children[0].visible=false;
  }
  endRide(){this.visual.rotation.z=0;this.current?.rig.reset()}

  mount(style?:number){
    if(this.vehicle){
      this.vehicle.park();
      this.root.remove(this.vehicle.root);
      this.visual.rotation.z=0;
      this.current?.rig.reset();
      this.vehicle=undefined;
    }
    if(style===undefined)return;
    const bike=this.rides.get(style)??new Vehicle(style);
    this.rides.set(style,bike);this.vehicle=bike;
    this.root.add(bike.root);
  }

  private purchasedTool=false;
  wear(state:Wardrobe,purchasedTool=false){
    this.purchasedTool=purchasedTool;
    this.outfit=state;
    this.current?.appearance.wear(state);
    this.hoe.visible=state.equipped[2];
    const grip=this.hoe.children[0];
    if(!grip)return;
    const item=samples[state.selected[2]];
    grip.children[4]?.removeFromParent();
    const custom=state.equipped[2]&&toolFor(state.selected[2]);
    if(custom){grip.children.forEach(v=>v.visible=false);grip.add(toolMesh(custom.id));return}
    grip.children[1].visible=!item&&!purchasedTool;
    const royal=item?.style===3;
    grip.children[0].visible=!royal;
    grip.children[2].visible=!royal&&!grip.children[1].visible;
    grip.children[3].visible=royal;
    const tip=grip.children[2].children[0] as THREE.Mesh<THREE.ConeGeometry,THREE.MeshStandardMaterial>;
    grip.children[2].scale.setScalar(1+(item?.style??0)*.22);
    tip.material.color.set(item?.color??"#727d89");
  }

  get hipHeight() {
    return this.current?.rig?.hipHeight ?? 0.525;
  }

  async setGender(gender: Gender) {
    this.gender = gender;
    const built = await this.ensureModel(gender);
    if (this.gender !== gender) return;
    if (this.current) this.visual.remove(this.current.group);
    built.rig.reset();
    this.attachHoe(built.rig);
    this.current = built;
    this.visual.add(built.group);
    this.wear(this.outfit,this.purchasedTool);
  }

  getAction() {
    return this.action;
  }

  trigger(action: CharacterAction, now = performance.now()) {
    if (this.action === "sit" && action !== "sit") this.setSeated(false);
    this.action = action;
    this.actionStarted = now;
    this.emote = null;
  }

  playEmote(emote: EmoteName, now = performance.now()) {
    if (emote === "sit") {
      this.setSeated(true, true);
      return;
    }
    this.trigger("emote", now);
    this.emote = emote;
  }

  setSeated(seated: boolean, ground = false) {
    this.groundSit = seated && ground;
    this.action = seated ? "sit" : "idle";
    this.emote = null;
    if (!seated) {
      this.sitBlend = 0;
      this.current?.rig?.reset();
    }
  }

  waist(){
    const bone=this.current?.rig.joint("Hips").bone;
    return (bone??this.root).getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,bone?.06:.62,0));
  }
  strikePoint(){
    const [,blade,pick,,custom]=this.hoe.children[0].children;
    if(custom)return custom.localToWorld(new THREE.Vector3(0,.55,0));
    const tips=blade.visible?[blade.localToWorld(new THREE.Vector3(0,0,.09))]:
      pick.children.map(o=>o.localToWorld(new THREE.Vector3(0,.105,0)));
    const dir=this.root.getWorldDirection(new THREE.Vector3());
    return tips.sort((a,b)=>b.dot(dir)-a.dot(dir))[0];
  }
  private bank={pitch:0,roll:0};
  private lastYaw?:number;
  private swingStart=-Infinity;
  private combo=0;
  swing(now:number,index:number){this.swingStart=now;this.combo=index}
  lying=false;
  planning=false;
  private plan?:THREE.Mesh;
  update(dt: number, now: number, distance: number, grounded: boolean, vertical = 0, running = false, flying=false, strafe=0) {
    const moving = distance > 1e-6;
    if (this.action === "sit" && (moving || !grounded)) this.setSeated(false);
    const age = (now - this.actionStarted) / 1000;
    if (!grounded) this.action = flying?"fly":"jump";
    else if (
      this.action !== "sit" &&
      (moving ||
        age >= (this.action === "emote" ? 1.95 : 0.85) ||
        !["mine", "emote", "deposit"].includes(this.action))
    ) {
      this.action = moving ? (running ? "run" : "walk") : "idle";
    }
    if (this.action !== "emote") this.emote = null;
    if (this.action === "sit") this.sitBlend = Math.min(1, this.sitBlend + dt * 7);
    const phase=(now-this.swingStart)/swingDuration(this.outfit.selected[2]);
    const swinging=phase>=0&&phase<1&&!this.vehicle&&!this.planning;
    this.mech?.step(now/1000,distance,this.action,!!this.vehicle,age,swinging?phase:-1,this.combo);
    this.current?.appearance.flap(now/1000,flying);
    this.current?.appearance.express(this.emote,age);
    if (this.hoe.children.length)
      this.hoe.children[0].visible = this.action==="mine" || (this.action !== "emote" && this.action !== "sit");
    const yaw=this.root.rotation.y;
    if(flying||this.bank.pitch||this.bank.roll){
      this.bank=flightBank(this.bank.pitch,this.bank.roll,vertical,strafe,yaw-(this.lastYaw??yaw),dt,
        flying&&!grounded&&!this.stunned&&!this.vehicle);
    }
    this.lastYaw=yaw;
    this.visual.rotation.x=this.stunned?.34+.08*Math.sin(now*.009):this.vehicle?0:this.lying?-Math.PI/2:this.bank.pitch;
    if(this.stunned){this.visual.rotation.z=.14*Math.sin(now*.011);this.hoe.visible=false}
    else if(!this.vehicle)this.visual.rotation.z=this.bank.roll;
    if(this.vehicle&&this.current){
      const v=this.vehicle;
      v.step(distance,this.root.rotation.y,dt);
      this.visual.rotation.z=v.root.rotation.z;
      this.hoe.children[0].visible=false;
      this.current.rig.ride(v.crank.rotation.x,v.radius,false,v.spec);
      this.current.appearance.alignSoles(this.root,false);
      return;
    }
    this.current?.rig?.pose(
      this.action,
      this.emote,
      dt,
      now / 1000,
      age,
      distance,
      vertical,
      this.sitBlend,
      this.groundSit,
    );
    if(swinging)this.current?.rig.swing(phase,this.combo);
    if(this.plan)this.plan.visible=this.planning;
    if(this.planning&&this.current){
      if(!this.plan){
        const paper=document.createElement("canvas");paper.width=256;paper.height=160;
        const ctx=paper.getContext("2d")!;ctx.fillStyle="#437998";ctx.fillRect(0,0,256,160);
        ctx.strokeStyle="#ffffff55";
        for(let i=0;i<256;i+=16){ctx.strokeRect(i,0,16,160);ctx.strokeRect(0,i,256,16)}
        ctx.lineWidth=4;ctx.strokeStyle="#fff";
        for(const [x,y,w,h] of [[32,16,192,128],[32,16,80,64],[144,80,80,64]])ctx.strokeRect(x,y,w,h);
        this.plan=new THREE.Mesh(new THREE.PlaneGeometry(.69,.43),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(paper),side:THREE.DoubleSide}));
        this.root.add(this.plan);
      }
      this.current.rig.plan(now/1000);
      this.hoe.visible=false;
      this.plan.position.set(0,.91+.018*Math.sin(now/500),.41);
      this.plan.rotation.x=1.08+.06*Math.cos(now/600);
    }else this.hoe.visible=!this.stunned&&(this.outfit?.equipped[2]??true);
    this.current?.appearance.alignSoles(this.root,grounded&&this.action!=="sit");
  }
}

// Standalone NPCs use a ground-level origin, independent of the player rig.
import {merchants} from "./merchants";
export async function attendant(service:keyof typeof merchants){
  const [gender,skin,hair,face,accent,prop]=merchants[service];
  const doll=new ChibiCharacter(gender);await doll.ready;
  const state=wardrobe();
  Object.assign(state,{hair,skin,face,hairStyle:[1,0,2,0,0,1][Object.keys(merchants).indexOf(service)],basic:1});
  state.equipped[2]=false;
  if(service==="estate"){state.selected[10]=376;state.equipped[10]=true}
  doll.wear(state);
  function piece(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: .82 }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    doll.accessory.add(mesh);
    return mesh;
  }
  const cream="#fff1cc",brass="#dda648";
  piece(accent,0,.79,.04,.337,.31,.31);
  for(const side of [-1,1])piece(cream,side*.11,.96,.28,.12,.047,.06).rotation.z=side*.6;
  if(prop==="basket"||prop==="mallet"){
    const hat=prop==="basket"?cream:accent;
    piece(hat,0,1.98,0,.56,.235,.55);
    piece(hat,0,1.91,.36,.43,.042,.31);
    piece("#754428",0,.68,.343,.16,.09,.018);
  }else if(prop==="gavel")piece("#422b27",0,1.16,.33,.31,.122,.09);
  else piece(accent,0,.9,.356,.043,.117,.03);
  if(prop==="basket")piece("#d39b62",-.45,.61,.28,.194,.16,.16);
  if(prop==="deed")piece(cream,-.42,.71,.32,.155,.21,.035).rotation.z=-.25;
  if(prop==="mirror"||prop==="key"){
    piece(brass,.46,.71,.33,.024,.19,.024);
    piece(brass,.46,.94,.33,.135,.157,.03);
    piece(prop==="key"?accent:"#bde0ee",.46,.94,.357,.105,.127,.012);
    if(prop==="key")piece(brass,.51,.57,.33,.061,.025,.024);
  }
  if(prop==="gavel"||prop==="mallet"){
    piece("#754428",.45,.72,.31,.033,.23,.034);
    piece(prop==="gavel"?brass:"#ac6337",.45,.93,.31,.186,.1,.092);
  }
  return doll;
}
