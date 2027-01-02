import type {Bike} from "./bikes";
import * as T from "three";
import type { CharacterAction, EmoteName } from "./character";

const tau = Math.PI * 2;
const clamp = T.MathUtils.clamp;
const sides = ["Left", "Right"] as const;
const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1);

interface Joint {
  bone: T.Bone;
  rest: T.Quaternion;
  axes: T.Quaternion;
  point: T.Vector3;
  local:T.Vector3;
}

/** Model-space rotations are conjugated into the joint's bind frame.
 * The two exports share names, but not local axes or limb proportions. */
export class Rig {
  readonly joints = new Map<string, Joint>();
  readonly hipHeight: number;
  private readonly origin: T.Vector3;
  private readonly hipSpace: T.Matrix4;
  private readonly rotation = new T.Quaternion();
  private readonly angles = new T.Euler();
  private readonly tmp = new T.Vector3();
  private readonly sole: number[] = [];
  private readonly seatContacts: number[] = [];
  private phase = 0;
  private readonly mixer:T.AnimationMixer;
  private readonly clips=new Map<string,T.AnimationAction>();
  private playing?: T.AnimationAction;
  private landing = 1;
  private airborne = false;

  constructor(
    private mesh: T.SkinnedMesh,
    private model: T.Group,
  ) {
    for (const bone of mesh.skeleton.bones) {
      const name = bone.name.replace(/^mixamorig:?/, "");
      this.joints.set(name, {
        bone,
        rest: bone.quaternion.clone(),
        axes: bone.parent!.getWorldQuaternion(new T.Quaternion()),
        local:bone.position.clone(),
        point: bone.getWorldPosition(new T.Vector3()),
      });
    }
    const hip = this.joint("Hips");
    this.hipHeight = hip.point.y;
    this.origin = hip.bone.position.clone();
    this.hipSpace = hip.bone.parent!.matrixWorld.clone().invert();
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const y = mesh.getVertexPosition(i, this.tmp).applyMatrix4(mesh.matrixWorld).y;
      if (y < 0.055) this.sole.push(i);
      // Hips and heels can both touch the ground when seated with legs extended.
      if (y < this.hipHeight + 0.22) this.seatContacts.push(i);
    }
    mesh.frustumCulled = false;
    this.mixer=new T.AnimationMixer(model);
    for(const name of ["walk","run","mine"] as const)this.armClip(name);
  }

  joint(name: string) {
    const j = this.joints.get(name);
    if (!j) throw new Error("Missing Mixamo joint " + name);
    return j;
  }

  private turn(name: string, x = 0, y = 0, z = 0) {
    const { bone, axes, rest } = this.joint(name);
    const q = this.rotation.setFromEuler(this.angles.set(x, y, z, "YXZ"));
    bone.quaternion.copy(axes).invert().multiply(q).multiply(axes).multiply(rest);
  }

  // Bake original arm tracks in this skeleton's bind space. The mixer is
  // sampled by travelled distance (gait) or strike time (mine), not FPS.
  private armClip(name:"walk"|"run"|"mine"){
    const tracks:T.QuaternionKeyframeTrack[]=[];
    const run=name==="run";
    for(const side of sides){
      const s=side==="Left"?1:-1;
      for(const limb of ["Arm","ForeArm","Hand"]){
        const key=side+limb;
        const {bone,rest}=this.joint(key);
        const times:number[]=[],values:number[]=[];
        for(let i=0;i<=48;i++){
          const t=i/48,beat=s*Math.cos(tau*t);
          const wind=smooth(t/.32)*(1-smooth((t-.32)/.16));
          const hit=smooth((t-.32)/.16)*(1-smooth((t-.56)/.26));
          const recoil=Math.sin(Math.PI*clamp((t-.56)/.17,0,1));
          let arm=beat*(run?.57:.53),elbow=(run?-.65:-.32)+beat*.16,wrist=beat*.15;
          if(name==="mine"){
            arm=s<0?-2.64*wind-.49*hit-.42*recoil:-.43*wind-.86*hit;
            elbow=-.08-.74*wind-.28*recoil;
            wrist=-.29*wind+.72*hit-.33*recoil;
          }
          this.turn(key,limb==="Arm"?arm:limb==="ForeArm"?elbow:wrist,0,limb==="Arm"?-s*.2:0);
          times.push(t);values.push(...bone.quaternion.toArray());
        }
        bone.quaternion.copy(rest);
        tracks.push(new T.QuaternionKeyframeTrack(bone.name+".quaternion",times,values));
      }
    }
    this.clips.set(name,this.mixer.clipAction(new T.AnimationClip(name,1,tracks)));
  }

  reset() {
    this.playing?.stop();
    this.playing=undefined;
    for (const j of this.joints.values()){j.bone.quaternion.copy(j.rest);j.bone.position.copy(j.local)}
    this.joint("Hips").bone.position.copy(this.origin);
    this.phase = 0;
  }

  // Two-link IK in the vehicle frame. Keep knees forward and elbows out.
  ride(angle:number,radius:number,passenger=false,bike?:Bike){
    this.reset();
    this.shiftHip((passenger?.855:.785)-this.hipHeight);
    const lean=(bike?.seatPose??.12)*(passenger?.55:1);
    const [x,y,z]=bike?.handGripOffset??[.26,1.045,.29];
    this.turn("Spine",lean);this.turn("Neck",-lean*.75);
    const frame=this.model.parent!;
    frame.updateWorldMatrix(true,true);
    const inv=frame.matrixWorld.clone().invert();
    const position=(b:T.Bone)=>new T.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
    const orient=(b:T.Bone,from:T.Vector3,to:T.Vector3)=>{
      const axes=b.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(frame.getWorldQuaternion(new T.Quaternion()));
      const delta=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
      b.quaternion.premultiply(axes.clone().multiply(delta).multiply(axes.invert()));
      b.updateMatrixWorld(true);
    };
    for(const side of sides){
      const s=side==="Left"?1:-1;
      const reach=(limbs:string[],goal:T.Vector3,pole:T.Vector3)=>{
        const [a,b,c]=limbs.map(l=>this.joint(side+l).bone);
        const start=position(a),mid=position(b),end=position(c);
        // A passenger wraps both elbows outside the driver's waist.
        if(passenger||bike){
          const scale=clamp(start.distanceTo(goal)*(passenger?1.09:1.001)/(start.distanceTo(mid)+mid.distanceTo(end)),1,1.95);
          b.position.multiplyScalar(scale);c.position.multiplyScalar(scale);
          a.updateMatrixWorld(true);mid.copy(position(b));end.copy(position(c));
        }
        const upper=start.distanceTo(mid),lower=mid.distanceTo(end);
        const axis=goal.clone().sub(start);
        const d=clamp(axis.length(),Math.abs(upper-lower)+.0001,upper+lower-.0001);
        axis.normalize();
        const x=(upper*upper-lower*lower+d*d)/(2*d);
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        const target=axis.multiplyScalar(x).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-x*x)));
        const rest=c.getWorldQuaternion(new T.Quaternion());
        orient(a,mid.sub(start),target);
        const joint=position(b);
        orient(b,position(c).sub(joint),goal.sub(joint));
        c.quaternion.copy(b.getWorldQuaternion(new T.Quaternion()).invert().multiply(rest));
      };
      reach(["UpLeg","Leg","Foot"],new T.Vector3(s*(passenger?.24:.175),.465+s*radius*Math.cos(angle),(passenger?.27:bike?.footPos??.075)+s*radius*Math.sin(angle)),new T.Vector3(.14*s,0,1));
      reach(["Arm","ForeArm","Hand"],passenger?new T.Vector3(s*.2,.96,.665+lean*.15):new T.Vector3(s*x,y,z),passenger?new T.Vector3(s,-.32,0):new T.Vector3(s*.55,-1,0));
    }
  }

  private shiftHip(y: number) {
    const a = this.hipSpace.elements;
    this.joint("Hips")
      .bone.position.copy(this.origin)
      .add(this.tmp.set(a[4], a[5], a[6]).multiplyScalar(y));
  }

  // Read actual skinned soles rather than assuming the ankle is at ground level.
  private ground(offset: number, seated: boolean) {
    this.model.parent!.updateWorldMatrix(true, false);
    this.model.updateMatrixWorld(true);
    const base = this.model.parent!.matrixWorld.elements[13];
    let min = Infinity;
    for (const i of seated ? this.seatContacts : this.sole) {
      const y = this.mesh.getVertexPosition(i, this.tmp).applyMatrix4(this.mesh.matrixWorld).y;
      if (y < min) min = y;
    }
    if (Number.isFinite(min)) this.shiftHip(offset + base - min);
  }

  // Solve in the sagittal plane. The stance ankle travels backwards by
  // exactly the distance the character advances; only the returning foot lifts.
  private step(side: string, p: number, stride: number, drop: number, hipPitch: number, run: boolean) {
    const a = this.joint(side + "UpLeg").point,
      b = this.joint(side + "Leg").point,
      c = this.joint(side + "Foot").point;
    const l1 = Math.hypot(a.y - b.y, b.z - a.z),
      l2 = Math.hypot(b.y - c.y, c.z - b.z);
    const swing = p > 0.5,
      t = swing ? 2 * p - 1 : 2 * p;
    const lift = swing ? Math.sin(Math.PI * t) ** 2 : 0;
    const hip = this.joint("Hips").point;
    const pivotZ = (a.y - hip.y) * Math.sin(hipPitch) + (a.z - hip.z) * (Math.cos(hipPitch) - 1);
    const z = -pivotZ + stride * (swing ? smooth(t) - 0.5 : 0.5 - t) * 0.5;
    const down = a.y - c.y - drop - lift * (run ? 0.09 : 0.095);
    const reach = clamp(Math.hypot(z, down), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.0001);
    const knee = Math.acos(clamp((reach * reach - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    const thigh = Math.atan2(z, down) + Math.atan2(l2 * Math.sin(knee), l1 + l2 * Math.cos(knee));
    const upper = -thigh + Math.atan2(b.z - a.z, a.y - b.y);
    const lower = knee - thigh + Math.atan2(c.z - b.z, b.y - c.y);
    this.turn(side + "UpLeg", upper - hipPitch);
    this.turn(side + "Leg", lower - upper);
    this.turn(side + "Foot", -lower + lift * (run ? 0.28 : 0.26));
  }

  // Author the silhouette in the same forward frame for both rigs.
  private directArm(side: string, upper: T.Vector3, lower: T.Vector3, w: number) {
    const a = this.joint(side + "Arm"),
      b = this.joint(side + "ForeArm"),
      c = this.joint(side + "Hand");
    const q = new T.Quaternion().setFromUnitVectors(
      b.point.clone().sub(a.point).normalize(),
      upper.normalize(),
    );
    const r = new T.Quaternion().setFromUnitVectors(
      c.point.clone().sub(b.point).normalize(),
      lower.normalize(),
    );
    const apply = (j: Joint, delta: T.Quaternion) => {
      const target = j.axes.clone().invert().multiply(delta).multiply(j.axes).multiply(j.rest);
      j.bone.quaternion.slerp(target, w);
    };
    apply(a, q);
    apply(b, q.invert().multiply(r));
  }

  swing(t:number,index:number){
    const arc=Math.sin(Math.PI*t),sweep=Math.cos(Math.PI*t);
    const yaw=index===1?sweep*1.4:index===2?-.45:.65*sweep;
    this.turn("Spine",.1*arc,yaw*.48*arc);
    this.turn("RightArm",-(index===1?1.35:1.65+(index===2?-1:1)*1.55*sweep)*arc,yaw*arc,-.25*arc);
    this.turn("RightForeArm",-.44*arc);
    this.turn("RightHand",.34*sweep*arc);
  }
  plan(t:number){
    this.turn("Head",.21+.05*Math.cos(t*2),.23*Math.sin(t));
    for(const [side,s] of [["Left",1],["Right",-1]] as const)
      this.directArm(side,new T.Vector3(s*.035,-.16,.10),new T.Vector3(-s*.05,.05+.02*Math.sin(2*t),.21),1);
  }

  pose(
    action: CharacterAction,
    emote: EmoteName | null,
    dt: number,
    time: number,
    age: number,
    distance: number,
    vertical: number,
    sit: number,
    onFloor: boolean,
  ) {
    const run = action === "run",
      stride = run ? .96 : 0.78;
    const moving = run || action === "walk";
    if (moving) this.phase = (this.phase + distance / stride) % 1;
    const clip=this.clips.get(action);
    if(clip!==this.playing){
      this.playing?.stop();
      this.playing=clip;
      clip?.reset().play();
    }
    if(clip){
      clip.time=moving?this.phase:clamp(age,0,.999);
      this.mixer.update(0);
    }
    const cycle = tau * this.phase,
      beat = Math.cos(cycle),
      breath = Math.sin(time * 2.5);
    const flying=action==="fly",jump = action === "jump"||flying;
    if (this.airborne && !jump) this.landing = 0;
    this.airborne = jump;
    this.landing = Math.min(1, this.landing + dt / 0.2);
    const land = Math.sin(Math.PI * this.landing);
    const takeoff = clamp(vertical / 6.8, 0, 1),
      fall = clamp(-vertical / 6.8, 0, 1);
    const air = 1 - Math.abs(takeoff - fall);
    const windup = action === "mine" ? smooth(age / 0.3) * (1 - smooth((age - 0.3) / 0.2)) : 0;
    const mine = action === "mine" ? smooth((age - 0.3) / 0.22) * (1 - smooth((age - 0.55) / 0.27)) : 0;
    const weight = emote ? smooth(age / 0.16) * smooth((1.95 - age) / 0.28) : 0;
    const gesture = (id: EmoteName) => (emote === id ? weight : 0);
    const dance = gesture("dance"),
      bow = gesture("bow"),
      cry = gesture("cry"),
      angry = gesture("angry");
    const groove = Math.sin(age * 10),
      bounce = dance * (0.5 + 0.5 * Math.sin(age * 20));
    const hipPitch = moving ? 0.045 * Math.sin(cycle * 2) : (onFloor?sit*.13:0) + mine * 0.035 + land * 0.14;
    const twist = moving ? beat * 0.1 : dance * groove * 0.28;
    const lean = moving
      ? run
        ? 0.095
        : 0.065
      : (1-sit) * 0.013 * breath +
        bow * 0.76 +
        cry * 0.25 +
        angry * 0.18 +
        mine * 0.115 -
        windup * 0.035 +
        land * 0.21 +
        (flying?.28:jump ? 0.16 * air : 0) +
        (action === "deposit" ? 0.38 * Math.sin(age * 3.7) : 0);
    this.turn("Hips", hipPitch, dance * groove * 0.15, dance * groove * 0.08);
    this.turn("Spine", lean - hipPitch, twist, dance * 0.16 * groove);
    this.turn("Spine1", lean * 0.22, angry * 0.08 * Math.sin(age * 24), cry * 0.035 * Math.sin(age * 15));
    this.turn("Head", cry * 0.25 + bow * 0.17 - lean * (sit ? .84 : .18), (1-sit) * breath * 0.035, dance * groove * 0.12);

    // Short chibi legs require a lower pelvis at the extremes of a stride.
    const span = this.joint("LeftUpLeg").point.y - this.joint("LeftFoot").point.y;
    const extent = stride * 0.25 * Math.abs(1 - 4 * (this.phase % 0.5));
    const drop = span - Math.sqrt(Math.max(0.001, span * span - extent * extent)) + 0.012;
    const offset = moving ? -drop : onFloor ? -sit * (this.hipHeight - 0.135) : 0;
    this.shiftHip(offset);
    for (const side of sides) {
      const s = side === "Left" ? 1 : -1;
      if (moving) this.step(side, (this.phase + (s < 0 ? 0.5 : 0)) % 1, stride, drop, hipPitch, run);
      else {
        let thigh = -0.42 * land - 0.5 * bounce,
          knee = 0.84 * land + bounce;
        if(flying){
          thigh=.17+s*.11*Math.sin(time*3);knee=.46;
        }else if (jump) {
          thigh = -0.28 - 0.72 * air - 0.38 * takeoff + s * 0.19 * air;
          knee = 0.43 + 0.92 * air + 0.25 * fall;
        } else if (sit) {
          thigh = (onFloor ? -1.79 : -1.55) * sit;
          knee = (onFloor ? 0.18 : 1.48) * sit;
        }
        this.turn(side + "UpLeg", thigh - hipPitch, 0, s * (onFloor ? 0.18 : 0) * sit);
        this.turn(side + "Leg", knee);
        this.turn(side + "Foot", jump ? 0.25 : -thigh - knee + sit * (onFloor ? -0.9 : 0.1));
      }

      // Reach over the thigh with the short chibi arms, without bending the torso.
      const bench=onFloor?0:sit;
      for(const part of ["ForeArm","Hand"]){
        const j=this.joint(side+part);
        j.bone.position.copy(j.local).multiplyScalar(1+bench*(this.hipHeight<.56?.21:.09));
      }
      if(clip)continue;
      // Positive X swings a downward-facing arm backwards (+Z is forward).
      let arm = 0.04 * breath;
      let elbow = -0.08;
      let spread = -0.2,
        wrist = 0.06 * breath,
        yaw = 0,
        handRoll = 0;
      if(flying){
        spread=.77+.075*Math.sin(time*9);arm=.32;elbow=-.12;
      }else if (jump) {
        spread = 0.48 + air * 0.48;
        arm = -0.4 + fall * 0.55;
        elbow = -0.38;
      }
      if(action==="idle"&&s<0){spread=.095;arm-=.21;elbow=-.28}
      if (sit) {
        arm = -0.65 * sit;
        elbow = -0.35 * sit;
        spread = -0.35;
      }
      const wave = s < 0 ? gesture("wave") : 0;
      const heart = gesture("heart");
      arm -= cry * 0.88 + angry * 0.22 + bow * 0.08;
      elbow -= cry * 1.46 + angry * 1.14;
      yaw -= cry * 0.67;
      spread += angry * 0.35;
      handRoll += cry * 0.2;
      arm += dance * (-0.86 + s * groove * 0.94);
      spread += dance * (1.18 + s * 0.75 * Math.cos(age * 10));
      elbow -= dance * (0.7 + 0.48 * groove);
      wrist += dance * 0.4 * Math.sin(age * 20);
      this.turn(side + "Arm", arm, s * yaw, s * spread);
      this.turn(side + "ForeArm", elbow);
      this.turn(side + "Hand", wrist, 0, s * handRoll);
      if(sit&&!onFloor){
        this.directArm(side,new T.Vector3(-s*.012,-.18,.029),
          new T.Vector3(-s*.079,-.146,.147),sit);
        this.turn(side+"Hand",-.48*sit,0,s*.25*sit);
      }
      if (wave || heart) {
        const sweep = Math.sin(age * 15);
        const upper = wave ? new T.Vector3(-0.16, 0.035, 0.06) : new T.Vector3(s * 0.015, -0.12, 0.13);
        const lower = wave
          ? new T.Vector3(0.065 * sweep, 0.18, 0.04)
          : new T.Vector3(-s * 0.185, 0.092, 0.078);
        this.directArm(side, upper, lower, wave || heart);
        this.turn(side + "Hand", -0.18 * weight, 0, wave ? 0.58 * sweep * wave : s * 0.5 * heart);
      }
    }
    if (onFloor || (!jump && !sit && (moving || land > 0 || dance || mine))) this.ground(offset, onFloor);
  }
}
