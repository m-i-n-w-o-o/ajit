import {drop,goods,won,expansionPrices} from "./economy";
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
  onTransfer: (bank,index)=>game?.transfer(bank,index),
  onExpand: ()=>game?.expand(),
  onGear: index=>game?.gear(index),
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
  private readonly playerPosition = new THREE.Vector3(-21, .04, 23);
  private velocityY = 0;
  private grounded = true;
  private started = false;
  private nickname = "새싹01";
  private gender: Gender = "male";
  private level = 1;
  private xp = 0;
  private money = 0;
  private activeTool = "호미";
  private equipped = [false,false,true];
  private expansions=0;
  private get capacity(){return 100+10*this.expansions}

  gear(index:number){
    this.equipped[index]=!this.equipped[index];
    this.player.hoe.visible=this.equipped[2];
    this.updateUI();
  }

  expand(){
    if(this.expansions>=3)return;
    const price=expansionPrices[this.expansions];
    if(this.money<price){ui.toast("창고 확장에 "+won(price)+"이 필요해요.");return}
    this.money-=price;this.expansions++;this.updateUI();
  }

  transfer(fromBank:boolean,index:number){
    const source=fromBank?this.bank:this.pack;
    const dest=fromBank?this.pack:this.bank;
    const item=source[index];
    if(!item)return;
    const moved=this.store(dest,fromBank?20:this.capacity,item.kind,item.amount);
    item.amount-=moved;
    if(!item.amount)source.splice(index,1);
    if(!moved)ui.toast("옮길 공간이 부족해요.");
    else this.player.trigger("deposit");
    this.updateUI();
  }
  private familyName = "";
  private lastMineAt = -Infinity;
  private lastInteractAt = 0;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor() {
    THREE.DefaultLoadingManager.onProgress=(_,done,total)=>ui.progress(done/total);
    THREE.DefaultLoadingManager.onLoad=()=>ui.progress(1);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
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
      if(event.target instanceof HTMLInputElement)return;
      if (event.key.toLowerCase() === "v") this.resetCamera();
    });
    window.addEventListener("blur",()=>this.stopMining());
    this.updateUI();
    this.animate();
  }

  start(nickname: string): void {
    this.nickname = nickname;
    this.started = true;
    ui.setMessage(`${nickname} · 수원 광장에 도착했어요`,1800);
  }

  setGender(gender: Gender): void {
    this.gender = gender;
    this.player.setGender(gender);
  }

  jump(): void {
    if (!this.started || !this.grounded) return;
    this.stopMining();
    this.velocityY = 6.8;
    this.grounded = false;
    this.player.trigger("jump");
  }

  private hits=0;
  private required=5+Math.floor(Math.random()*6);
  private pending:ResourceStack|null=null;

  private miningNode:THREE.Group|null=null;

  private stopMining(){
    if(!this.miningNode)return;
    this.miningNode=null;
    ui.mining(false);
    if(this.player.getAction()==="mine")this.player.trigger("idle");
    ui.setMessage("자동 채굴 중단",1100);
  }

  mine(): void {
    if(this.miningNode){this.stopMining();return}
    if(!this.started||!this.grounded)return;
    const node=this.world.nearestMiningNode(this.playerPosition,4.7);
    if(!node){
      const p=this.playerPosition;
      const nearest=this.world.miningNodes.reduce((a,b)=>a.position.distanceTo(p)<b.position.distanceTo(p)?a:b);
      const v=nearest.position.clone().sub(p);
      const angle=Math.atan2(v.x,-v.z)-this.input.yaw+Math.PI;
      const arrow=["↑","↗","→","↘","↓","↙","←","↖"][(Math.round(angle*4/Math.PI)+16)%8];
      ui.toast("가까운 산자락 암벽 "+arrow+" "+Math.round(v.length())+"m");return;
    }
    this.miningNode=node;
    ui.mining(true);
    ui.setMessage("자동 채굴 시작");
  }

  private updateMining(now:number,movement:number){
    const node=this.miningNode;
    if(!node)return;
    if(movement>.02 || !this.grounded || node.position.distanceTo(this.playerPosition)>4.7){
      this.stopMining();return;
    }
    const delay=this.equipped[2]?(this.activeTool==="호미"?1200:800):1600;
    if(now-this.lastMineAt<delay)return;
    if(!this.pending){
      this.lastMineAt=now;
      this.player.root.rotation.y=Math.atan2(node.position.x-this.playerPosition.x,node.position.z-this.playerPosition.z);
      this.player.trigger("mine",now);
      this.world.scatter(this.playerPosition.clone().lerp(node.position,.4),now);
      if(++this.hits<this.required){ui.setMessage("자동 채굴 "+this.hits+" / "+this.required);return}
      const kind=drop();
      this.pending={kind,amount:this.equipped[1]&&Math.random()<.15?2:1};
    }
    const {kind,amount}=this.pending;
    if(this.room(kind)<amount){this.stopMining();ui.toast("봇짐을 비운 뒤 채굴을 눌러 받아 주세요.");return}
    this.addResource(kind,amount);this.pending=null;
    this.hits=0;this.required=5+Math.floor(Math.random()*6);
    this.xp++;this.level=1+Math.floor(this.xp/20);
    ui.setMessage(goods[kind][0]+" × "+amount+" · XP +1");
    if(goods[kind][1]>=6000)ui.celebrate(this.nickname,goods[kind][0]);
    this.updateUI();
  }

  private room(kind:ResourceKind){
    return (20-this.pack.length)*10+this.pack.filter(s=>s.kind===kind).reduce((n,s)=>n+10-s.amount,0);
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
    const last=this.world.lastBrick();
    if(last&&!this.room(last)){ui.toast("봇짐에 빈칸이 필요해요.");return}
    const removed = this.world.removeBrick();
    if (!removed) { ui.toast("아직 놓인 벽돌이 없어요."); return; }
    this.addResource(removed, 1);
    ui.toast("벽돌 한 장을 뺐어요.");
    this.updateUI();
  }

  replaceBrick(kind: ResourceKind): void {
    if (!this.started || !this.onOwnPlot()) { ui.toast("내 부지 안에서만 건축을 바꿀 수 있어요."); return; }
    if (!this.removeResource(kind, 1)) { ui.toast(`${this.resourceName(kind)}가 봇짐에 없어요.`); return; }
    const last=this.world.lastBrick();
    if(last&&!this.room(last)){this.addResource(kind,1);ui.toast("봇짐에 빈칸이 필요해요.");return}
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
    this.money+=goods[kind][1];
    ui.toast(goods[kind][0]+" 판매 · +"+won(goods[kind][1]));
    this.updateUI();
  }

  buyTool(): void {
    if (this.activeTool === "초급 곡괭이") { ui.toast("이미 초급 곡괭이를 갖고 있어요."); return; }
    if (this.money < 10000) { ui.toast("초급 곡괭이는 10,000원이 필요해요."); return; }
    this.money -= 10000;
    this.activeTool = "초급 곡괭이"; this.equipped[2]=true; this.player.hoe.visible=true;
    ui.toast("초급 곡괭이를 샀어요. (로컬 시제품)");
    this.updateUI();
  }

  deposit(): void {
    if (this.pack.length === 0) { ui.toast("은행에 맡길 자원이 없어요."); return; }
    let moved=0;
    for(const stack of [...this.pack]){
      const count=this.store(this.bank,this.capacity,stack.kind,stack.amount);
      moved+=count;stack.amount-=count;
      if(!stack.amount)this.pack.splice(this.pack.indexOf(stack),1);
    }
    if (moved > 0) this.player.trigger("deposit");
    ui.toast(moved ? `자원 ${moved}개를 은행에 맡겼어요.` : "은행 보관함이 꽉 찼어요.");
    this.updateUI();
  }

  createFam(): void {
    if (this.familyName) { ui.toast(`${this.familyName}이 이미 만들어져 있어요. (로컬 시제품)`); return; }
    if (this.money < 50000) { ui.toast("팸 개설에는 50,000원이 필요해요."); return; }
    this.money -= 50000;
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
    ui.toast("가까이 있는 시설이나 암벽이 없어요.");
  }

  private updateMovement(input: ReturnType<InputController["frame"]>, dt: number): number {
    const intentLength = Math.hypot(input.moveX, input.moveZ);
    if (this.started) {
      // Camera offset is (sin yaw, -cos yaw). Screen right is forward × up.
      const sin=Math.sin(input.yaw), cos=Math.cos(input.yaw);
      const moveX=-cos*input.moveX+sin*input.moveZ;
      const moveZ=-sin*input.moveX-cos*input.moveZ;
      const running = input.running || intentLength > 0.91;
      const speed = (running ? 6.1 : 4.0)*(this.equipped[0]?1.15:1);
      this.world.slide(this.playerPosition,moveX*speed*dt,moveZ*speed*dt);
      if (intentLength > 0.08) this.player.root.rotation.y = Math.atan2(moveX, moveZ);
      if (input.jumpPressed) this.jump();
      if (input.interactPressed) this.interact();
    }

    this.velocityY -= 17.5 * dt;
    this.playerPosition.y += this.velocityY * dt;
    const {x,z}=this.playerPosition;
    const floor = Math.abs(Math.abs(x)-22)<7.5 && Math.abs(z-12)<6 ? .22 :
      Math.hypot(x,z)<7 ? .51 : Math.max(Math.abs(x),Math.abs(z))<40 ? .04 : 0;
    if (this.playerPosition.y <= floor) {
      this.playerPosition.y = floor;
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
    this.camera.updateMatrixWorld();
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

  private store(list:ResourceStack[],limit:number,kind:ResourceKind,amount:number){
    let left=amount;
    while(left>0){
      let stack=list.find(s=>s.kind===kind&&s.amount<10);
      if(!stack){
        if(list.length>=limit)break;
        stack={kind,amount:0};list.push(stack);
      }
      const n=Math.min(10-stack.amount,left);stack.amount+=n;left-=n;
    }
    return amount-left;
  }
  private addResource(kind:ResourceKind,amount:number){return this.store(this.pack,20,kind,amount)}

  private removeResource(kind: ResourceKind, amount: number): boolean {
    const stack = this.pack.find((entry) => entry.kind === kind && entry.amount >= amount);
    if (!stack) return false;
    stack.amount -= amount;
    if (stack.amount <= 0) this.pack.splice(this.pack.indexOf(stack), 1);
    return true;
  }

  private resourceName(kind:ResourceKind){return goods[kind][0]}

  private updateUI(): void {
    const snapshot: GameSnapshot = { level: this.level, xp: this.xp, money: this.money, backpack: this.pack, bank: this.bank, capacity:this.capacity,equipped:this.equipped,activeTool: this.activeTool };
    ui.update(snapshot);
  }

  private resetCamera(): void {
    this.input.yaw = Math.PI;
    this.input.pitch = 0.34;
    this.input.distance = 8;
    ui.toast("시점을 기본 위치로 돌렸어요.");
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const input = this.input.frame();
    const moveAmount = this.updateMovement(input, dt);
    this.updateMining(performance.now(),moveAmount);
    this.sun.target.position.set(this.playerPosition.x, 0, this.playerPosition.z);
    this.sun.position.set(this.playerPosition.x - 45, 85, this.playerPosition.z + 35);
    this.player.update(dt, performance.now(), moveAmount, this.grounded);
    this.updateCamera(input);
    this.world.updateDust(performance.now());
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
