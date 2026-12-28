import * as THREE from "three";
import {loadModel} from "./assets";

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

/** Tripo GLB export height is 1.0; the plaza casts characters at 2.1 m like the approved preview. */
export const CHARACTER_HEIGHT = 2.1;
/** Model-space (0..1 height) bend lines used by the procedural sitting fold. */
const HIP_LINE = 0.25;
const KNEE_LINE = 0.12;
const SIT_BEND = 1.4;

const SIT_VERTEX_HEAD = `
uniform float uSit;
vec3 ajitRotX(vec3 p, vec3 pivot, float angle) {
  float c = cos(angle), s = sin(angle);
  vec3 q = p - pivot;
  return vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) + pivot;
}
`;

const SIT_NORMAL_BODY = `
if (uSit > 0.001) {
  float hipW = 1.0 - smoothstep(${(HIP_LINE - 0.035).toFixed(3)}, ${(HIP_LINE + 0.02).toFixed(3)}, position.y);
  float kneeW = 1.0 - smoothstep(${(KNEE_LINE - 0.03).toFixed(3)}, ${(KNEE_LINE + 0.02).toFixed(3)}, position.y);
  float ang = -uSit * ${SIT_BEND.toFixed(3)} * (hipW - kneeW);
  float c = cos(ang), s = sin(ang);
  objectNormal = vec3(objectNormal.x, objectNormal.y * c - objectNormal.z * s, objectNormal.y * s + objectNormal.z * c);
}
`;

const SIT_VERTEX_BODY = `
if (uSit > 0.001) {
  float hipW = 1.0 - smoothstep(${(HIP_LINE - 0.035).toFixed(3)}, ${(HIP_LINE + 0.02).toFixed(3)}, transformed.y);
  float kneeW = 1.0 - smoothstep(${(KNEE_LINE - 0.03).toFixed(3)}, ${(KNEE_LINE + 0.02).toFixed(3)}, transformed.y);
  float a1 = -uSit * ${SIT_BEND.toFixed(3)};
  vec3 hipPivot = vec3(0.0, ${HIP_LINE.toFixed(3)}, 0.0);
  vec3 kneePivot = ajitRotX(vec3(0.0, ${KNEE_LINE.toFixed(3)}, 0.0), hipPivot, a1);
  transformed = ajitRotX(transformed, hipPivot, a1 * hipW);
  transformed = ajitRotX(transformed, kneePivot, -a1 * kneeW);
}
`;

function injectSit(material: THREE.Material, uniform: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSit = uniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + SIT_VERTEX_HEAD)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + SIT_NORMAL_BODY)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + SIT_VERTEX_BODY);
  };
  material.customProgramCacheKey = () => "ajit-sit-v1";
  material.needsUpdate = true;
}

interface BuiltModel {
  group: THREE.Group;
  uniforms: Array<{ value: number }>;
}

function buildFallbackDoll(gender: Gender): THREE.Group {
  // Clean procedural stand-in when the GLB cannot be opened.
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#ffc49f", roughness: .85 });
  const hair = new THREE.MeshStandardMaterial({ color: gender === "male" ? "#4a322c" : "#8a452d", roughness: .6 });
  const cloth = new THREE.MeshStandardMaterial({ color: gender === "male" ? "#f3ead2" : "#f6e2b0", roughness: .9 });
  const pants = new THREE.MeshStandardMaterial({ color: gender === "male" ? "#6e5c4e" : "#527291", roughness: .9 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  add(sphere, skin, 0, 1.5, 0, .52, .5, .48);
  add(sphere, hair, 0, 1.68, -.04, .55, .44, .5);
  add(new THREE.CapsuleGeometry(.3, .5, 4, 12), cloth, 0, .85, 0, 1, 1, .8);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(.12, .38, 4, 10), skin, s * .42, .9, 0);
    add(new THREE.CapsuleGeometry(.13, .26, 4, 10), pants, s * .15, .3, 0);
  }
  return group;
}

export class ChibiCharacter {
  readonly root = new THREE.Group();
  /** Procedural motion container (hop, lean, squash) around the normalized GLB model. */
  readonly visual = new THREE.Group();
  /** Staff apron/cap/tie overlays (world scale, follows the body motion). */
  readonly accessory = new THREE.Group();
  /** Legacy anchor kept for compatibility with the equipment toggle. */
  readonly hoe = new THREE.Group();
  private action: CharacterAction = "idle";
  private emote: EmoteName | null = null;
  private actionStarted = 0;
  private wasAirborne = false;
  private landedAt = -10_000;
  private gender: Gender = "male";
  private readonly models = new Map<Gender, BuiltModel>();
  private readonly pending = new Map<Gender, Promise<BuiltModel>>();
  private current: BuiltModel | null = null;
  private sitBlend = 0;
  private sitTarget = 0;
  private groundSit = false;
  private readonly uniform = { value: 0 };

  readonly ready: Promise<void>;

  constructor(gender: Gender = "male") {
    this.root.add(this.visual);
    this.visual.add(this.accessory);
    this.ready = this.setGender(gender);
    void this.ensureModel(gender === "male" ? "female" : "male");
  }

  private ensureModel(gender: Gender): Promise<BuiltModel> {
    let job = this.pending.get(gender);
    if (!job) {
      job = loadModel("char_" + gender).then((scene) => {
        const built = scene ? this.fromScene(scene) : { group: buildFallbackDoll(gender), uniforms: [] };
        this.models.set(gender, built);
        return built;
      });
      this.pending.set(gender, job);
    }
    return job;
  }

  private fromScene(scene: THREE.Group): BuiltModel {
    const model = scene.clone(true);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = CHARACTER_HEIGHT / Math.max(0.0001, size.y);
    model.scale.setScalar(scale);
    model.position.set(
      -((box.min.x + box.max.x) / 2) * scale,
      -box.min.y * scale,
      -((box.min.z + box.max.z) / 2) * scale,
    );
    const group = new THREE.Group();
    group.add(model);
    const uniforms: Array<{ value: number }> = [];
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const mapped = materials.map((source) => {
        const material = source.clone();
        if (material instanceof THREE.MeshStandardMaterial) {
          material.roughness = Math.min(1, material.roughness + 0.08);
          material.envMapIntensity = 0.9;
        }
        injectSit(material, this.uniform);
        uniforms.push(this.uniform);
        return material;
      });
      object.material = Array.isArray(object.material) ? mapped : mapped[0];
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      injectSit(depth, this.uniform);
      object.customDepthMaterial = depth;
    });
    return { group, uniforms };
  }

  async setGender(gender: Gender): Promise<void> {
    this.gender = gender;
    const built = await this.ensureModel(gender);
    if (this.gender !== gender) return;
    if (this.current) this.visual.remove(this.current.group);
    this.current = built;
    this.visual.add(built.group);
    this.accessory.position.set(0, 0, 0);
    this.visual.add(this.accessory);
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
    if (emote === "sit") {
      this.sitTarget = 1;
      this.groundSit = true;
    }
  }

  /** Seated on a bench (shader leg fold) or stands back up. */
  setSeated(seated: boolean, ground = false): void {
    this.sitTarget = seated ? 1 : 0;
    if (!seated) {
      // Stand up immediately: snap the folded-knee pose off in the same frame, no easing.
      this.sitBlend = 0;
      this.uniform.value = 0;
      this.groundSit = false;
    } else {
      this.groundSit = ground;
    }
    if (seated) {
      this.action = "sit";
      this.emote = null;
      this.actionStarted = performance.now();
    } else if (this.action === "sit") {
      this.action = "idle";
    }
  }

  update(elapsed: number, now: number, moveAmount: number, grounded: boolean): void {
    const time = now / 1000;
    if (!grounded) this.wasAirborne = true;
    else if (this.wasAirborne) { this.wasAirborne = false; this.landedAt = now; }

    const moving = moveAmount > 0.02;
    if (this.action === "sit" && moving) {
      // Moving away cancels any sit pose (ground emote or lingering bench sit) at once: never move with folded knees.
      this.sitTarget = 0; this.sitBlend = 0; this.uniform.value = 0; this.groundSit = false;
      this.action = moveAmount > 0.72 ? "run" : "walk";
    }
    if (this.action !== "jump" && this.action !== "mine" && this.action !== "deposit" && this.action !== "emote" && this.action !== "sit") {
      this.action = moving ? (moveAmount > 0.72 ? "run" : "walk") : "idle";
    }

    const dt = Math.min(0.05, Math.max(0.001, elapsed));
    const progress = Math.min(1, Math.max(0, (now - this.actionStarted) / 850));
    this.sitBlend += Math.sign(this.sitTarget - this.sitBlend) * Math.min(Math.abs(this.sitTarget - this.sitBlend), dt * 7);
    this.uniform.value = this.sitBlend;
    const sit = this.sitBlend;

    const active = moving && grounded && this.action !== "sit";
    const gaitRate = this.action === "run" ? 11.4 : 8.2;
    const breath = Math.sin(time * 2.2) * 0.012;

    let bob = 0, lift = 0, leanX = 0, twistY = 0, rollZ = 0;
    let stretchY = 1 + breath, stretchXZ = 1 - breath * 0.5;

    if (active) {
      const run = this.action === "run";
      // Feet stay glued to the ground and shadow while walking/running: no vertical bob.
      bob = 0;
      rollZ = Math.sin(time * gaitRate * 0.5) * (run ? 0.085 : 0.055);
      twistY = Math.sin(time * gaitRate * 0.5) * (run ? 0.12 : 0.07);
      leanX = run ? 0.18 : 0.065;
    } else if (this.action === "idle" || this.action === "sit") {
      rollZ = Math.sin(time * 1.1) * 0.012;
    }

    if (!grounded) {
      stretchY = 1.06; stretchXZ = 0.97; leanX = Math.max(leanX, 0.07);
    }

    if (this.action === "mine") {
      const phase = (now - this.actionStarted) / 110;
      const swing = Math.sin(phase);
      leanX = 0.30 + swing * 0.17;
      twistY = Math.sin(phase * 0.5) * 0.34;
      bob = Math.max(0, swing) * 0.05;
      rollZ = swing * 0.045;
      if (progress >= 1) this.action = "idle";
    } else if (this.action === "deposit") {
      leanX = 0.42 * Math.sin(progress * Math.PI);
      if (progress >= 1) this.action = "idle";
    } else if (this.action === "emote" && this.emote) {
      const wave = Math.sin((now - this.actionStarted) / 95);
      switch (this.emote) {
        case "wave": rollZ = wave * 0.11; twistY = wave * 0.16; bob = Math.abs(wave) * 0.04; break;
        case "heart": bob = Math.abs(Math.sin(time * 6)) * 0.13; stretchY = 1 + breath + Math.abs(Math.sin(time * 6)) * 0.03; break;
        case "bow": leanX = 0.62 * Math.sin(Math.min(1, progress * 2) * Math.PI / 2); break;
        case "cry": leanX = 0.16; twistY = Math.sin(time * 32) * 0.035; rollZ = Math.sin(time * 9) * 0.03; break;
        case "angry": twistY = Math.sin(time * 30) * 0.08; rollZ = Math.sin(time * 15) * 0.05; bob = Math.abs(Math.sin(time * 15)) * 0.03; break;
        case "dance": twistY = Math.sin(time * 6) * 0.62; rollZ = Math.sin(time * 12) * 0.12; leanX = Math.sin(time * 6) * 0.07; bob = Math.abs(Math.sin(time * 6)) * 0.17; break;
        default: break;
      }
      if (progress >= 1) { this.action = "idle"; this.emote = null; }
    } else if (this.action === "sit") {
      if (this.groundSit) lift = -0.25 * sit;
      leanX += 0.05 * sit;
      bob += 0;
    }

    this.visual.position.set(0, bob + lift, 0);
    this.visual.rotation.set(leanX, twistY, rollZ);
    this.visual.scale.set(stretchXZ, stretchY, stretchXZ);

    const landingProgress = Math.min(1, Math.max(0, (now - this.landedAt) / 220));
    const landingSquash = now - this.landedAt < 220 ? Math.sin(landingProgress * Math.PI) : 0;
    this.root.scale.set(1 + landingSquash * 0.1, (1 - landingSquash * 0.16) * (grounded ? 1 : 1.045), 1 + landingSquash * 0.08);

    if (this.action === "jump" && grounded) this.action = moving ? "walk" : "idle";
    void elapsed;
  }
}

// Standalone NPCs use a ground-level origin, independent of the player rig.
export async function attendant(shop: boolean) {
  const doll = new ChibiCharacter("female");
  await doll.ready;
  const accent = shop ? "#386044" : "#29394e";
  function piece(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: .82 }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    doll.accessory.add(mesh);
    return mesh;
  }
  if (shop) {
    piece(accent, 0, 1.94, 0.02, .64, .31, .6);
    piece(accent, 0, 1.98, .43, .5, .06, .34);
    piece("#edc277", 0, 2.05, .53, .07, .07, .024);
    piece(accent, 0, .72, .33, .31, .34, .15);
    piece("#e3b877", 0, .68, .43, .14, .085, .02);
  } else {
    for (const side of [-1, 1]) piece(accent, side * .145, .78, .30, .145, .28, .135).rotation.z = -side * .18;
    piece("#a43138", 0, .85, .42, .048, .15, .028);
    piece("#bf4540", 0, .975, .415, .066, .05, .04);
    piece("#e1c277", .155, .86, .43, .062, .025, .014);
  }
  return doll.root;
}
