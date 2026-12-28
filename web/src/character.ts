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

function roundedMaterial(color: number | string, roughness = 0.82): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

function part(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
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
  private readonly bodyMesh: THREE.Mesh;
  private readonly shortHair = new THREE.Group();
  private readonly longHair = new THREE.Group();

  constructor(gender: Gender = "male") {
    this.gender = gender;
    this.root.name = "original-ajit-player-chibi";
    this.root.position.y = 0;

    const skin = roundedMaterial("#d99d78");
    const hair = roundedMaterial("#554231");
    const shirt = roundedMaterial(gender === "male" ? "#8b9674" : "#c88b77");
    const pants = roundedMaterial(gender === "male" ? "#75604e" : "#587c72");
    const packMat = roundedMaterial("#8b684a");
    const bootMat = roundedMaterial("#b9916d");
    const white = new THREE.MeshStandardMaterial({ color: "#fff8e8", roughness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: "#362d28", roughness: 0.6 });
    const geometry = new THREE.SphereGeometry(1, 16, 12);

    this.bodyPivot.name = "body-pivot";
    this.bodyPivot.position.y = 0.76;
    this.root.add(this.bodyPivot);
    const torso = part(new THREE.CapsuleGeometry(0.27, 0.42, 4, 8), shirt, "short-shirt");
    torso.position.y = 0.44;
    torso.scale.set(1, 0.93, 0.8);
    this.bodyMesh = torso;
    this.bodyPivot.add(torso);
    const belt = part(new THREE.TorusGeometry(0.24, 0.055, 6, 12), roundedMaterial("#665344"), "cloth-belt");
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.18;
    this.bodyPivot.add(belt);

    this.headPivot.name = "head-pivot";
    this.headPivot.position.y = 1.34;
    this.root.add(this.headPivot);
    const head = part(new THREE.SphereGeometry(0.47, 20, 16), skin, "large-round-head");
    head.scale.set(1.03, 0.98, 0.94);
    this.headPivot.add(head);
    const hairCap = part(new THREE.SphereGeometry(0.48, 16, 10, 0, Math.PI * 2, 0, 1.72), hair, "original-short-hair-cap");
    hairCap.position.y = 0.08;
    hairCap.rotation.x = -0.03;
    this.headPivot.add(hairCap);
    const fringe = part(new THREE.SphereGeometry(0.3, 12, 8), hair, "soft-fringe");
    fringe.scale.set(1.2, 0.43, 0.44);
    fringe.position.set(0, 0.24, 0.36);
    this.headPivot.add(fringe);
    this.headPivot.add(this.shortHair, this.longHair);
    const lockGeometry = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const lock = part(lockGeometry, hair, "short-hair-lock");
      lock.scale.set(0.14, 0.24, 0.13);
      lock.position.set(Math.sin(a) * 0.32, 0.32, Math.cos(a) * 0.32);
      lock.rotation.set(0.35 * Math.cos(a), 0, -0.4 * Math.sin(a));
      this.shortHair.add(lock);
    }
    for (const x of [-0.4, -0.23, 0, 0.23, 0.4]) {
      const lock = part(lockGeometry, hair, "bob-hair-lock");
      lock.scale.set(0.15, 0.39, 0.17);
      lock.position.set(x, -0.06, -0.29 + Math.abs(x) * 0.4);
      this.longHair.add(lock);
    }
    for (const x of [-0.45, 0.45]) {
      const ear = part(new THREE.SphereGeometry(0.105, 12, 9), skin, "ear");
      ear.scale.set(0.8, 1.15, 0.9); ear.position.set(x, -0.06, 0); this.headPivot.add(ear);
    }
    this.longHair.visible = gender === "female";
    this.shortHair.visible = gender === "male";

    for (const x of [-0.17, 0.17]) {
      const eyeWhite = part(new THREE.SphereGeometry(0.095, 10, 8), white, "eye-white");
      eyeWhite.scale.set(0.8, 1.15, 0.42);
      eyeWhite.position.set(x, -0.02, 0.415);
      this.headPivot.add(eyeWhite);
      const pupil = part(new THREE.SphereGeometry(0.052, 10, 8), eyeMat, "eye-pupil");
      pupil.scale.set(0.8, 1.1, 0.5);
      pupil.position.set(x, -0.035, 0.451);
      this.headPivot.add(pupil);
      const glint = part(new THREE.SphereGeometry(0.018, 6, 5), white, "eye-glint");
      glint.position.set(x - 0.012, -0.005, 0.47);
      this.headPivot.add(glint);
    }
    const nose = part(new THREE.SphereGeometry(0.035, 8, 6), skin, "small-nose");
    nose.position.set(0, -0.12, 0.46);
    this.headPivot.add(nose);
    const mouth = part(new THREE.SphereGeometry(0.065, 10, 8), roundedMaterial("#744942"), "smile");
    mouth.scale.set(0.75, 0.28, 0.32);
    mouth.position.set(0, -0.2, 0.435);
    this.headPivot.add(mouth);

    this.leftArm.name = "left-arm-pivot";
    this.rightArm.name = "right-arm-pivot";
    this.leftArm.position.set(-0.33, 1.03, 0);
    this.rightArm.position.set(0.33, 1.03, 0);
    this.root.add(this.leftArm, this.rightArm);
    for (const arm of [this.leftArm, this.rightArm]) {
      const sleeve = part(new THREE.CapsuleGeometry(0.105, 0.3, 3, 7), shirt, "short-sleeve-arm");
      sleeve.position.set(0, -0.2, 0);
      sleeve.rotation.z = arm === this.leftArm ? -0.18 : 0.18;
      arm.add(sleeve);
      const hand = part(new THREE.SphereGeometry(0.12, 10, 8), skin, "hand");
      hand.position.set(0, -0.43, 0.01);
      arm.add(hand);
    }

    this.leftLeg.name = "left-leg-pivot";
    this.rightLeg.name = "right-leg-pivot";
    this.leftLeg.position.set(-0.15, 0.53, 0);
    this.rightLeg.position.set(0.15, 0.53, 0);
    this.root.add(this.leftLeg, this.rightLeg);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const trouser = part(new THREE.CapsuleGeometry(0.125, 0.28, 3, 7), pants, "loose-trousers");
      trouser.position.y = -0.14;
      leg.add(trouser);
      const foot = part(new THREE.SphereGeometry(0.13, 10, 7), bootMat, "bare-foot");
      foot.scale.set(1.15, 0.48, 1.75);
      foot.position.set(0, -0.34, 0.12);
      leg.add(foot);
    }

    // Simple woven-style backpack with rounded canvas volumes.
    this.backpack.name = "backpack-with-resource-pouch";
    this.backpack.position.set(0, 1.04, -0.3);
    this.root.add(this.backpack);
    const bag = part(new THREE.CapsuleGeometry(0.2, 0.28, 3, 8), packMat, "worn-backpack");
    bag.scale.set(1.15, 1.05, 0.58);
    this.backpack.add(bag);
    const flap = part(new THREE.SphereGeometry(0.19, 10, 8), roundedMaterial("#a27b58"), "backpack-flap");
    flap.scale.set(1.15, 0.45, 0.6); flap.position.y = 0.18; this.backpack.add(flap);
    const strapLeft = part(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), roundedMaterial("#73543d"), "backpack-strap-left");
    strapLeft.position.set(-0.18, 0.02, 0.15); strapLeft.rotation.z = -0.2; this.bodyPivot.add(strapLeft);
    const strapRight = part(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), roundedMaterial("#73543d"), "backpack-strap-right");
    strapRight.position.set(0.18, 0.02, 0.15); strapRight.rotation.z = 0.2; this.bodyPivot.add(strapRight);

    // Original hand tool, kept visible in 3D from every direction.
    this.hoe.name = "handmade-hoe";
    this.hoe.position.set(0.46, 0.66, 0.12);
    this.hoe.rotation.z = -0.58;
    this.rightArm.add(this.hoe);
    const handle = part(new THREE.CylinderGeometry(0.045, 0.05, 0.95, 7), roundedMaterial("#806043"), "hoe-handle");
    handle.position.y = -0.45;
    this.hoe.add(handle);
    const blade = part(new THREE.BoxGeometry(0.43, 0.14, 0.1), roundedMaterial("#78817b", 0.5), "hoe-blade");
    blade.position.set(0, -0.9, 0);
    this.hoe.add(blade);

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }

  setGender(gender: Gender): void {
    this.gender = gender;
    this.shortHair.visible = gender === "male";
    this.longHair.visible = gender === "female";
    const shirt = this.bodyMesh.material as THREE.MeshStandardMaterial;
    shirt.color.set(gender === "male" ? "#8b9674" : "#c88b77");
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
    this.hoe.rotation.z = -0.58;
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
        case "wave": this.rightArm.rotation.z = -1.75; this.rightArm.rotation.x = wave * 0.38; break;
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
