import * as THREE from "three";
import { ChibiCharacter, type EmoteName, type Gender } from "./character";
import { InputController } from "./input";
import type { ResourceKind, ResourceStack, GameSnapshot } from "./types";
import { GameUI, type UIHandlers } from "./ui";
import { AjitWorld } from "./world";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#game-shell")!;
const worldRoot = document.querySelector<HTMLElement>("#world")!;
const overlay = document.querySelector<HTMLElement>("#overlay")!;
let game: AjitGame | null = null;

const handlers: UIHandlers = {
  onJump: () => game?.jump(),
  onMine: () => game?.mine(),
  onEmote: (name) => game?.emote(name),
  onBuild: (kind) => game?.buildBrick(kind),
  onRemoveBrick: () => game?.removeBrick(),
  onReplaceBrick: (kind) => game?.replaceBrick(kind),
  onSell: (kind) => game?.sellResource(kind),
  onBuyTool: () => game?.buyTool(),
  onDeposit: () => game?.deposit(),
  onCreateFam: () => game?.createFam(),
  onGender: (gender) => game?.setGender(gender),
  onNickname: (nickname) => game?.start(nickname),
};

const ui = new GameUI(overlay, handlers);

class AjitGame {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.12, 430);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly world: AjitWorld;
  private readonly player = new ChibiCharacter("male");
  private readonly input: InputController;
  private readonly raycaster = new THREE.Raycaster();
  private readonly clock = new THREE.Clock();
  private readonly sun = new THREE.DirectionalLight("#fff0d1", 2.65);
  private readonly fades = new Map<THREE.Material, { opacity: number; transparent: boolean; depthWrite: boolean }>();
  private readonly pack: ResourceStack[] = [];
  private readonly bank: ResourceStack[] = [];
  private readonly playerPosition = new THREE.Vector3(0, 0, 47);
  private velocityY = 0;
  private grounded = true;
  private started = false;
  private nickname = "새싹01";
  private gender: Gender = "male";
  private level = 1;
  private xp = 0;
  private coins = 0;
  private activeTool = "맨손";
  private familyName = "";
  private lastMineAt = 0;
  private lastInteractAt = 0;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    worldRoot.append(this.renderer.domElement);

    this.scene.background = new THREE.Color("#d7e9e4");
    const hemi = new THREE.HemisphereLight("#f5f8ff", "#84946c", 1.8);
    this.scene.add(hemi);
    const sun = this.sun;
    sun.position.set(-45, 85, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -52; sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 52; sun.shadow.camera.bottom = -52;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.00008;
    sun.shadow.normalBias = 0.035;
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun, sun.target);

    this.world = new AjitWorld(this.scene);
    this.player.root.position.copy(this.playerPosition);
    this.scene.add(this.player.root);
    this.input = new InputController(this.renderer.domElement, ui.joystick, ui.knob);
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => window.setTimeout(() => this.resize(), 120));
    window.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "e" && this.started) this.interact();
      if (event.key.toLowerCase() === "v") this.resetCamera();
    });
    this.animate();
  }

  start(nickname: string): void {
    this.nickname = nickname;
    this.started = true;
    ui.setMessage(`${nickname} · 빈 들판에 도착했어요`);
  }

  setGender(gender: Gender): void {
    this.gender = gender;
    this.player.setGender(gender);
  }

  jump(): void {
    if (!this.started || !this.grounded) return;
    this.velocityY = 6.8;
    this.grounded = false;
    this.player.trigger("jump");
  }

  mine(): void {
    if (!this.started) return;
    const now = performance.now();
    if (now - this.lastMineAt < 700) return;
    const node = this.world.nearestMiningNode(this.playerPosition, 4.7);
    if (!node) { ui.toast("산길의 바위를 찾아 가까이 가 주세요."); return; }
    this.lastMineAt = now;
    this.player.trigger("mine", now);
    this.world.hideMiningNode(node);
    const roll = Math.random();
    const resource: ResourceKind = roll < 0.73 ? "stone" : roll < 0.92 ? "brick" : roll < 0.99 ? "granite" : "marble";
    const accepted = this.addResource(resource, 1);
    this.xp += 1;
    this.level = 1 + Math.floor(this.xp / 20);
    ui.setMessage(accepted ? `${this.resourceName(resource)} 1개를 캤어요 · XP +1` : "봇짐과 은행이 꽉 찼어요.");
    this.updateUI();
  }

  emote(name: EmoteName): void {
    if (!this.started) return;
    this.player.playEmote(name);
  }

  buildBrick(kind: ResourceKind): void {
    if (!this.started) return;
    if (!this.onOwnPlot()) { ui.toast("내 부지(PLOT-001) 안에서만 놓을 수 있어요."); return; }
    if (!this.removeResource(kind, 1)) { ui.toast(`${this.resourceName(kind)}가 봇짐에 없어요.`); return; }
    if (!this.world.placeBrick(kind)) {
      this.addResource(kind, 1);
      ui.toast("부지의 벽돌 수용량에 도달했어요.");
      return;
    }
    ui.setMessage(`${this.resourceName(kind)} 한 장을 놓았어요.`);
    this.updateUI();
  }

  removeBrick(): void {
    if (!this.started || !this.onOwnPlot()) { ui.toast("내 부지 안에서만 건축을 바꿀 수 있어요."); return; }
    const removed = this.world.removeBrick();
    if (!removed) { ui.toast("아직 놓인 벽돌이 없어요."); return; }
    this.addResource(removed, 1);
    ui.toast("벽돌 한 장을 뺐어요.");
    this.updateUI();
  }

  replaceBrick(kind: ResourceKind): void {
    if (!this.started || !this.onOwnPlot()) { ui.toast("내 부지 안에서만 건축을 바꿀 수 있어요."); return; }
    if (!this.removeResource(kind, 1)) { ui.toast(`${this.resourceName(kind)}가 봇짐에 없어요.`); return; }
    const old = this.world.replaceBrick(kind);
    if (!old) {
      this.addResource(kind, 1);
      ui.toast("바꿀 벽돌이 없거나 부지 수용량에 도달했어요.");
      return;
    }
    this.addResource(old, 1);
    ui.toast(`${this.resourceName(old)}를 ${this.resourceName(kind)}로 바꿨어요.`);
    this.updateUI();
  }

  sellResource(kind: ResourceKind): void {
    if (!this.removeResource(kind, 1)) { ui.toast(`팔 ${this.resourceName(kind)}가 없어요.`); return; }
    const prices: Record<ResourceKind, number> = { stone: 2, brick: 4, granite: 10, marble: 24 };
    this.coins += prices[kind];
    ui.toast(`${this.resourceName(kind)}를 팔아 ${prices[kind]}코인을 받았어요.`);
    this.updateUI();
  }

  buyTool(): void {
    if (this.activeTool === "초급 곡괭이") { ui.toast("이미 초급 곡괭이를 갖고 있어요."); return; }
    if (this.coins < 12) { ui.toast("초급 곡괭이는 12코인이 필요해요."); return; }
    this.coins -= 12;
    this.activeTool = "초급 곡괭이";
    ui.toast("초급 곡괭이를 샀어요. (로컬 시제품)");
    this.updateUI();
  }

  deposit(): void {
    if (this.pack.length === 0) { ui.toast("은행에 맡길 자원이 없어요."); return; }
    let moved = 0;
    for (const stack of [...this.pack]) {
      while (stack.amount > 0 && this.bankTotal() < 100) {
        const bankStack = this.bank.find((entry) => entry.kind === stack.kind && entry.amount < 10);
        if (bankStack) bankStack.amount++;
        else if (this.bank.filter((entry) => entry.amount > 0).length < 10) this.bank.push({ kind: stack.kind, amount: 1 });
        else break;
        stack.amount--; moved++;
      }
      if (stack.amount <= 0) this.pack.splice(this.pack.indexOf(stack), 1);
    }
    if (moved > 0) this.player.trigger("deposit");
    ui.toast(moved ? `자원 ${moved}개를 은행에 맡겼어요.` : "은행 보관함이 꽉 찼어요.");
    this.updateUI();
  }

  createFam(): void {
    if (this.familyName) { ui.toast(`${this.familyName}이 이미 만들어져 있어요. (로컬 시제품)`); return; }
    if (this.coins < 25) { ui.toast("팸 개설에는 25코인이 필요해요."); return; }
    this.coins -= 25;
    this.familyName = `${this.nickname}팸`;
    ui.toast(`${this.familyName}을 만들었어요. (서버 저장 전)`);
    this.updateUI();
  }

  private interact(): void {
    const now = performance.now();
    if (now - this.lastInteractAt < 350) return;
    this.lastInteractAt = now;
    const shop = new THREE.Vector3(-22, 0, 12);
    const bank = new THREE.Vector3(22, 0, 12);
    if (this.playerPosition.distanceTo(shop) < 12) { ui.openPanel("shop"); return; }
    if (this.playerPosition.distanceTo(bank) < 12) { ui.openPanel("bank"); return; }
    const node = this.world.nearestMiningNode(this.playerPosition, 4.7);
    if (node) { this.mine(); return; }
    ui.toast("가까이 있는 시설이나 바위가 없어요.");
  }

  private updateMovement(input: ReturnType<InputController["frame"]>, dt: number): number {
    const intentLength = Math.hypot(input.moveX, input.moveZ);
    if (this.started) {
      const forwardX = -Math.sin(input.yaw);
      const forwardZ = Math.cos(input.yaw);
      const rightX = Math.cos(input.yaw);
      const rightZ = Math.sin(input.yaw);
      const moveX = rightX * input.moveX - forwardX * input.moveZ;
      const moveZ = rightZ * input.moveX - forwardZ * input.moveZ;
      const running = input.running || intentLength > 0.91;
      const speed = running ? 6.1 : 4.0;
      this.playerPosition.x += moveX * speed * dt;
      this.playerPosition.z += moveZ * speed * dt;
      // Keep the player inside the walkable boundary, before the mountain belt.
      this.playerPosition.x = THREE.MathUtils.clamp(this.playerPosition.x, -105, 105);
      this.playerPosition.z = THREE.MathUtils.clamp(this.playerPosition.z, -105, 105);
      if (intentLength > 0.08) this.player.root.rotation.y = Math.atan2(moveX, moveZ);
      if (input.jumpPressed) this.jump();
      if (input.interactPressed) this.interact();
    }

    this.velocityY -= 17.5 * dt;
    this.playerPosition.y += this.velocityY * dt;
    if (this.playerPosition.y <= 0) {
      this.playerPosition.y = 0;
      this.velocityY = 0;
      this.grounded = true;
    }
    this.player.root.position.copy(this.playerPosition);
    return intentLength;
  }

  private updateCamera(input: ReturnType<InputController["frame"]>): void {
    input.yaw = this.input.yaw;
    input.pitch = this.input.pitch;
    input.distance = this.input.distance;
    const pivot = this.playerPosition.clone().add(new THREE.Vector3(0, 1.08, 0));
    const horizontal = Math.cos(input.pitch) * input.distance;
    const desired = new THREE.Vector3(
      Math.sin(input.yaw) * horizontal,
      Math.sin(input.pitch) * input.distance,
      -Math.cos(input.yaw) * horizontal,
    );
    const direction = desired.clone().normalize();
    this.raycaster.set(pivot, direction);
    this.raycaster.far = input.distance;
    const hits = this.raycaster.intersectObjects(this.world.fadeables, false);
    const blocked = hits.find((hit) => hit.distance > 0.2 && hit.distance < input.distance);
    let cameraDistance = input.distance;
    this.resetFades();
    if (blocked) {
      cameraDistance = Math.max(2.3, blocked.distance - 0.55);
      this.fadeMesh(blocked.object as THREE.Mesh);
    }
    this.camera.position.copy(pivot).addScaledVector(direction, cameraDistance);
    this.camera.lookAt(pivot);
    const emotePoint = this.playerPosition.clone().add(new THREE.Vector3(0, 2.45, 0)).project(this.camera);
    ui.positionEmote((emotePoint.x * 0.5 + 0.5) * window.innerWidth, (-emotePoint.y * 0.5 + 0.5) * window.innerHeight);
  }

  private fadeMesh(mesh: THREE.Mesh): void {
    const material = mesh.material;
    const materials = Array.isArray(material) ? material : [material];
    for (const item of materials) {
      if (!(item instanceof THREE.Material)) continue;
      if (!this.fades.has(item)) this.fades.set(item, { opacity: item.opacity, transparent: item.transparent, depthWrite: item.depthWrite });
      item.transparent = true;
      item.opacity = 0.22;
      item.depthWrite = false;
      item.needsUpdate = true;
    }
  }

  private resetFades(): void {
    for (const [material, original] of this.fades) {
      material.opacity = original.opacity;
      material.transparent = original.transparent;
      material.depthWrite = original.depthWrite;
      material.needsUpdate = true;
    }
    this.fades.clear();
  }

  private resize(): void {
    const width = Math.max(1, worldRoot.clientWidth);
    const height = Math.max(1, worldRoot.clientHeight);
    const portrait = height > width;
    this.camera.aspect = width / height;
    this.camera.fov = portrait ? 56 : 48;
    this.camera.near = 0.12;
    this.camera.far = 430;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private onOwnPlot(): boolean {
    const plot = this.world.getOwnPlot();
    return Math.abs(this.playerPosition.x - plot.x) <= 7.2 && Math.abs(this.playerPosition.z - plot.z) <= 7.2;
  }

  private addResource(kind: ResourceKind, amount: number): boolean {
    for (let index = 0; index < amount; index++) {
      if (this.packTotal() >= 20) {
        if (this.bankTotal() >= 100) return false;
        this.addToBank(kind, 1);
      } else {
        const stack = this.pack.find((entry) => entry.kind === kind);
        if (stack) stack.amount++;
        else this.pack.push({ kind, amount: 1 });
      }
    }
    return true;
  }

  private addToBank(kind: ResourceKind, amount: number): void {
    for (let index = 0; index < amount; index++) {
      const existing = this.bank.find((entry) => entry.kind === kind && entry.amount < 10);
      if (existing) existing.amount++;
      else if (this.bank.length < 10) this.bank.push({ kind, amount: 1 });
    }
    this.player.trigger("deposit");
  }

  private removeResource(kind: ResourceKind, amount: number): boolean {
    const stack = this.pack.find((entry) => entry.kind === kind && entry.amount >= amount);
    if (!stack) return false;
    stack.amount -= amount;
    if (stack.amount <= 0) this.pack.splice(this.pack.indexOf(stack), 1);
    return true;
  }

  private packTotal(): number { return this.pack.reduce((sum, entry) => sum + entry.amount, 0); }
  private bankTotal(): number { return this.bank.reduce((sum, entry) => sum + entry.amount, 0); }

  private resourceName(kind: ResourceKind): string {
    return ({ stone: "돌맹이", brick: "빨간벽돌", granite: "화강암", marble: "대리석" })[kind];
  }

  private updateUI(): void {
    const snapshot: GameSnapshot = { level: this.level, xp: this.xp, coins: this.coins, backpack: this.pack, bank: this.bank, activeTool: this.activeTool };
    ui.update(snapshot);
  }

  private resetCamera(): void {
    this.input.yaw = 0;
    this.input.pitch = 0.34;
    this.input.distance = 10.5;
    ui.toast("시점을 기본 위치로 돌렸어요.");
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const input = this.input.frame();
    const moveAmount = this.updateMovement(input, dt);
    this.sun.target.position.set(this.playerPosition.x, 0, this.playerPosition.z);
    this.sun.position.set(this.playerPosition.x - 45, 85, this.playerPosition.z + 35);
    this.player.update(dt, performance.now(), moveAmount, this.grounded);
    this.updateCamera(input);
    this.renderer.render(this.scene, this.camera);
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.8) {
      const fps = Math.round(this.fpsFrames / this.fpsTime);
      const indicator = overlay.querySelector<HTMLElement>("#fps-indicator");
      if (indicator) indicator.textContent = `${fps} fps · 목표 60`;
      this.fpsFrames = 0; this.fpsTime = 0;
    }
  };
}

try {
  game = new AjitGame();
} catch (error) {
  console.error(error);
  root.innerHTML = `<div style="padding:2rem;color:#33443c;font-family:system-ui"><h1>3D 월드를 시작하지 못했어요</h1><p>WebGL을 지원하는 최신 브라우저에서 열어 주세요.</p></div>`;
}
