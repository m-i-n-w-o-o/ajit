import {facing,rotate,clearance} from "./frontage";
import {rings} from "./navigation";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {gate,estate,lettering,type Service} from "./plaza";
import {syncLots} from "./lots";
import {snapped,legacyCells,mortar,appendBrick} from "./grid";
import {House} from "./house";
import {attendant,type ChibiCharacter} from "./character";
import {loadModel} from "./assets";
import {goods,bricks} from "./economy";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Plot, ResourceKind } from "./types";

const WORLD_EDGE = 130;
const PLAZA_EDGE = 80;
const PLOT_SIZE = 14;
const BRICKS_PER_MATERIAL = 16_000;
const SEAT_TOP = 0.685;
const FACILITY_FLOOR = 0.22;
interface Surface { x: number; z: number; hx?: number; hz?: number; r?: number; top: number }
export interface Bench { x: number; z: number; seatY: number; facing: number }

export class AjitWorld {
  readonly plots: Plot[] = [];
  readonly miningNodes: THREE.Group[] = [];
  readonly fadeables: THREE.Mesh[] = [];
  readonly walls: THREE.Object3D[] = [];
  readonly benches: Bench[] = [];
  readonly landmark=gate();
  readonly facilities=new Map<Service,THREE.Group>();
  readonly staff: Array<{ service:Service; npc: THREE.Group; character:ChibiCharacter }> = [];
  private readonly surfaces: Surface[] = [];
  readonly plotMeshes = new Map<string, THREE.Mesh>();
  readonly house:House;
  private chosen?:Plot;
  readonly plotSigns:THREE.Mesh[]=[];
  private wall="";
  private cells:number[]=[];
  // Bed and two head joints leave the brick face and all three bores exposed.
  readonly joints=new THREE.InstancedMesh(mergeGeometries([
    new THREE.BoxGeometry(1,.07,1).translate(0,-.5,0),
    ...[-1,1].map(side=>new THREE.BoxGeometry(.034,.93,1).translate(side*.483,0,0))
  ]),new THREE.MeshStandardMaterial({color:"#c9c9c2",roughness:1}),BRICKS_PER_MATERIAL);
  readonly brickMeshes = new Map<ResourceKind, THREE.InstancedMesh>();
  private readonly obstacles: Array<{x:number;z:number;w:number;d:number;circle?:boolean;node?:THREE.Group;top?:number;finished?:boolean;lot?:boolean;bottom?:number;yaw?:number}>=[];
  private block(x:number,z:number,w:number,d:number,top?:number){this.obstacles.push({x,z,w:w/2,d:d/2,top})}
  private round(x:number,z:number,r:number,node?:THREE.Group,top?:number){this.obstacles.push({x,z,w:r,d:r,circle:true,node,top})}
  private addRectSurface(x:number,z:number,hx:number,hz:number,top:number){this.surfaces.push({x,z,hx,hz,top})}
  private addCircleSurface(x:number,z:number,r:number,top:number){this.surfaces.push({x,z,r,top})}

  readonly limit=117;

  blocked(x:number,z:number,y=0,r=.34){
    if(Math.abs(x)>this.limit||Math.abs(z)>this.limit)return true;
    return this.obstacles.some(b=>{
      if((b.bottom!==undefined&&b.bottom>y+2.1)||(b.node&&!b.node.visible)||(b.top!==undefined&&y>=b.top-.06))return false;
      const local=b.yaw?rotate(x-b.x,z-b.z,-b.yaw):null;
      const dx=Math.abs(local?.x??x-b.x),dz=Math.abs(local?.z??z-b.z);
      return b.circle?dx*dx+dz*dz<(b.w+r)**2:dx<b.w+r&&dz<b.d+r;
    });
  }

  safePosition(x:number,z:number,y:number){
    const sx=THREE.MathUtils.clamp(x,-this.limit,this.limit);
    const sz=THREE.MathUtils.clamp(z,-this.limit,this.limit);
    // Test the exact location first, then successively wider rings.
    for(let ring=0;ring<=160;ring++){
      const count=Math.max(1,ring*6);
      for(let i=0;i<count;i++){
        const a=2*Math.PI*i/count;
        const px=sx+ring*.125*Math.cos(a),pz=sz+ring*.125*Math.sin(a);
        const floor=this.supportHeight(px,pz,y+.06);
        if(!this.blocked(px,pz,floor,.36))return new THREE.Vector3(px,floor,pz);
      }
    }
    return new THREE.Vector3(-21,.04,23);
  }

  // Minimum translation along the contact normal leaves tangential motion intact.
  slide(p:THREE.Vector3,dx:number,dz:number){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));
    for(let i=0;i<steps;i++){
      p.x+=dx/steps;p.z+=dz/steps;
      for(let pass=0;pass<5;pass++){
        p.x=THREE.MathUtils.clamp(p.x,-this.limit,this.limit);
        p.z=THREE.MathUtils.clamp(p.z,-this.limit,this.limit);
        let pushed=false;
        for(const b of this.obstacles){
          if((b.bottom!==undefined&&b.bottom>p.y+2.1)||(b.node&&!b.node.visible)||(b.top!==undefined&&p.y>=b.top-.06))continue;
          const local=b.yaw?rotate(p.x-b.x,p.z-b.z,-b.yaw):null;
          const x=local?.x??p.x-b.x,z=local?.z??p.z-b.z;
          const px=b.w+.34-Math.abs(x),pz=b.d+.34-Math.abs(z);
          if(px<=0||pz<=0)continue;
          if(b.circle){
            const len=Math.hypot(x,z);
            if(len>=b.w+.34)continue;
            const r=b.w+.3401;
            p.x=b.x+(len?x/len:1)*r;p.z=b.z+(len?z/len:0)*r;
          }else{
            const d=rotate(px<pz?Math.sign(x||1)*(px+.0001):0,px<pz?0:Math.sign(z||1)*(pz+.0001),b.yaw??0);
            p.x+=d.x;p.z+=d.z;
          }
          pushed=true;
        }
        if(!pushed)break;
      }
      if(this.blocked(p.x,p.z,p.y))p.copy(this.safePosition(p.x,p.z,p.y));
    }
  }

  private baseGround(x:number,z:number):number{
    let h=Math.max(Math.abs(x),Math.abs(z))<40?.04:0;
    for(const service of ["shop","bank"] as const){
      const g=this.facilities.get(service);
      if(!g)continue;
      const p=rotate(x-g.position.x,z-g.position.z,-g.rotation.y);
      if(Math.abs(p.x)<=7.5&&Math.abs(p.z)<=6)h=FACILITY_FLOOR;
      if(service==="shop"&&Math.abs(p.x)<=2.5&&p.z>6&&p.z<=7)h=.04+.18*(7-p.z);
    }
    const r=Math.hypot(x,z);
    if(r<7.1)h=r<5.9?.52:r<6.5?.36:.20;
    return h;
  }

  /** Highest walkable surface at (x,z) whose top is not above maxTop. */
  supportHeight(x:number,z:number,maxTop:number):number{
    let h=this.baseGround(x,z);
    for(const s of this.surfaces){
      if(s.top>maxTop||s.top<=h)continue;
      if(s.r!==undefined){if((x-s.x)**2+(z-s.z)**2<=s.r*s.r)h=s.top}
      else if(Math.abs(x-s.x)<=s.hx!&&Math.abs(z-s.z)<=s.hz!)h=s.top;
    }
    for(const b of this.obstacles)if(b.lot&&b.top&&b.top>h&&b.top<=maxTop&&Math.abs(x-b.x)<b.w+.22&&Math.abs(z-b.z)<b.d+.22)h=b.top;
    return h;
  }

  nearestBench(position:THREE.Vector3,maxDistance=2.35):Bench|null{
    let best:Bench|null=null,distance=maxDistance;
    for(const b of this.benches){
      const d=Math.hypot(Math.max(0,Math.abs(position.x-b.x)-1.25),position.z-b.z);
      if(d<distance){distance=d;best=b}
    }
    return best;
  }

  constructor(readonly scene: THREE.Scene) {
    this.buildTerrain();
    this.buildRoadsAndPlaza();
    this.buildFacilities();
    this.buildPlots();
    this.buildClimbRocks();
    this.buildMiningNodes();
    this.buildTrees();
    this.buildBrickBatches();
    this.house=new House(scene);
  }

  private mat(color: number | string, roughness = 0.9): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, flatShading: false });
  }

  private surface(kind: "grass" | "paving"): THREE.MeshStandardMaterial {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    let seed = 9137;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    ctx.fillStyle = kind === "grass" ? "#9ab777" : "#c8bda9";
    ctx.fillRect(0, 0, 256, 256);
    if (kind === "grass") {
      for (let i = 0; i < 13000; i++) {
        ctx.fillStyle = ["#8da96d", "#a5c285", "#95b374", "#b0c78a"][Math.floor(random() * 4)];
        ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 3);
      }
    } else {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        ctx.fillStyle = ["#cfc4b0", "#c4b9a7", "#d3c8b5", "#c8bfaf"][Math.floor(random() * 4)];
        ctx.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(kind === "grass" ? 52 : 10, kind === "grass" ? 52 : 10);
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  }

  private addBox(
    name: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: number | string,
    fadeable = false,
    materialOverride?: THREE.Material,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), materialOverride ?? this.mat(color));
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (fadeable) {
      this.fadeables.push(mesh);
      this.walls.push(mesh);
    }
    return mesh;
  }

  private buildTerrain(): void {
    const sky=document.createElement("canvas"); sky.width=4; sky.height=512;
    const ctx=sky.getContext("2d")!, gradient=ctx.createLinearGradient(0,0,0,512);
    gradient.addColorStop(0,"#56a9ed"); gradient.addColorStop(.55,"#b7e4ff"); gradient.addColorStop(1,"#fff0ce");
    ctx.fillStyle=gradient; ctx.fillRect(0,0,4,512);
    const backdrop=new THREE.CanvasTexture(sky); backdrop.colorSpace=THREE.SRGBColorSpace;
    this.scene.background=backdrop;
    this.scene.fog = new THREE.Fog("#f1f5df", 55, 184);

    const grass = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_EDGE * 2, WORLD_EDGE * 2), this.surface("grass"));
    grass.name = "world-ground";
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -.002;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Faceted, overlapping hill masses form a 25–30 m outer mountain belt.
    const mountainMat = this.mat("#819b81");
    mountainMat.flatShading = true;
    const ridge = new THREE.IcosahedronGeometry(1, 1);
    const lanes: Array<{ side: "north" | "south" | "east" | "west"; offset: number }> = [];
    for (const offset of [-132,-102, -68, -34, 0, 34, 68, 102,132]) lanes.push({ side: "north", offset }, { side: "south", offset }, { side: "east", offset }, { side: "west", offset });
    for (const { side, offset } of lanes) {
      // Leave a broad gap at each cardinal centre for a future regional gate road.
      if (Math.abs(offset) < 30) continue;
      const hill = new THREE.Mesh(ridge, mountainMat);
      hill.name = `outer-mountain-${side}-${offset}`;
      if (side === "north" || side === "south") {
        hill.position.set(offset, -3, side === "north" ? -141 : 141);
        hill.scale.set(24 + (Math.abs(offset) % 3) * 2, 23, 19);
      } else {
        hill.position.set(side === "west" ? -141 : 141, -3, offset);
        hill.scale.set(19, 23, 24 + (Math.abs(offset) % 3) * 2);
      }
      hill.castShadow = true;
      hill.receiveShadow = true;
      this.scene.add(hill);
      this.round(hill.position.x,hill.position.z,23);
      hill.material=this.mat("#897f70");
      for(const i of [0,1,2]){
        const layer=new THREE.Mesh(ridge,this.mat(["#95b764","#777e75","#92b368"][i]));
        layer.position.copy(hill.position);layer.position.y+=4+i*4;
        layer.scale.copy(hill.scale).multiplyScalar(.91-i*.12);
        layer.rotation.y=offset+i; this.scene.add(layer);
      }
      this.fadeables.push(hill);
      this.walls.push(hill);
    }

    const boundary = new THREE.Mesh(new THREE.BoxGeometry(260, 0.45, 260), new THREE.MeshBasicMaterial({ visible: false }));
    boundary.name = "world-bounds-visual-only";
    boundary.position.y = -0.5;
    this.scene.add(boundary);
  }

  private buildRoadsAndPlaza(): void {
    // Draw every crossing and lane on one atlas so intersections never share depth.
    const canvas=document.createElement("canvas"); canvas.width=canvas.height=4096;
    const c=canvas.getContext("2d")!;c.translate(2048,2048);c.scale(16,16);
    for(const [width,color] of [[12,"#cdc8b8"],[8,"#555663"]] as const){
      c.fillStyle=color;
      for(let i=0;i<4;i++){
        for(const edge of rings){
          const w=edge===111?width/2:width;
          c.fillRect(-edge-w/2,edge-w/2,2*edge+w,w);
        }
        c.fillRect(-width/2,39,width,89);
        c.rotate(Math.PI/2);
      }
    }
    for(let i=0;i<4;i++){
      c.fillStyle="#fffbea";
      for(const edge of rings){
        for(let x=9;x<edge-6;x+=5) for(const sign of [-1,1])c.fillRect(sign*x-1,edge-.115,2,.23);
        for(const x of [-edge+6,-6,6,edge-6])for(let k=-3;k<=3;k++)c.fillRect(x-1.3,edge+k-.28,2.6,.56);
        for(const z of [edge-6,edge+6])for(let k=-3;k<=3;k++)c.fillRect(k-.28,z-1.3,.56,2.6);
      }
      for(let z=60;z<76;z+=5)c.fillRect(-.11,z,.22,2.2);
      c.rotate(Math.PI/2);
    }
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const roads=new THREE.Mesh(new THREE.PlaneGeometry(256,256),new THREE.MeshStandardMaterial({map,alphaTest:.4,roughness:1}));
    roads.rotation.x=-Math.PI/2;roads.receiveShadow=true;this.scene.add(roads);
    const plaza=new THREE.Mesh(new THREE.PlaneGeometry(PLAZA_EDGE,PLAZA_EDGE),this.surface("paving"));
    plaza.rotation.x=-Math.PI/2; plaza.position.y=.04; plaza.receiveShadow=true;this.scene.add(plaza);
    for(let i=0;i<3;i++){
      const ring=new THREE.Mesh(new THREE.CylinderGeometry(7-i*.6,7.1-i*.6,.16,64),this.mat(i===1?"#c8bcaa":"#ede6d8"));
      ring.position.y=.12+i*.16;ring.receiveShadow=true;this.scene.add(ring);
    }
    for(const sign of [-1,1])for(const z of [-32,-12,20,33]){
      const x=sign*30;
      this.block(x,z,2,4);this.block(x,z+3,3,.9,SEAT_TOP);this.round(x-sign*1.6,z,.13);
      this.addRectSurface(x,z+3,1.45,.36,SEAT_TOP);
      this.benches.push({x,z:z+3,seatY:SEAT_TOP,facing:0});
      this.addBox("planter",x,.41,z,2,.8,4,"#eadfc9");
      for(const dz of [-1,0,1]){
        const hedge=new THREE.Mesh(new THREE.IcosahedronGeometry(.93,2),this.mat(dz?"#79a040":"#90b83a"));
        hedge.position.set(x,1.12,z+dz);hedge.castShadow=true;this.scene.add(hedge);
      }
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.064,.112,4,10),this.mat("#344345"));
      pole.position.set(x-sign*1.6,2,z);pole.castShadow=true;this.scene.add(pole);
      this.addBox("lantern",pole.position.x,4,z,.38,.58,.38,"#fff0be");
      this.addBox("shade",pole.position.x,4.33,z,.55,.11,.55,"#324044");
      for(const dx of [-1,1])this.addBox("cast iron",x+dx,.32,z+3,.14,.55,.75,"#37413e");
      for(let j=0;j<5;j++)this.addBox("oak slat",x,j<3?.61:.82+(j-3)*.21,z+3+(j<3?j*.23-.23:-.31),2.9,.15,j<3?.208:.11,"#ae6836");
    }
  }

  private addFacility(name: string, centerX: number, centerZ: number, color: string, label: string): void {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(centerX, 0, centerZ);
    const isShop = centerX < 0;
    this.facilities.set(isShop?"shop":"bank",group);

    const first=this.obstacles.length;
    this.block(centerX,centerZ-5.7,15,.35);
    this.block(centerX,centerZ-2.1,7.35,1.55);
    this.block(centerX,centerZ-4.95,14,1.4);
    for(const s of [-1,1]){
      this.block(centerX+s*7.3,centerZ,.35,11.4);
      this.block(centerX+s*4.91,centerZ+5.29,4.8,.3);
      this.block(centerX+s*3.19,centerZ+6.46,1.22,1.22);
    }
    // Shop doorway stays open so the player can walk in; the bank entrance remains closed.
    if(!isShop)this.block(centerX,centerZ,15,12);
    this.orient(group,first);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(15, 0.22, 12), this.mat("#ddd5c6"));
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    group.add(slab);

    // Procedural fallback shell (hidden once the Tripo GLB building is ready).
    const shell = new THREE.Group();
    group.add(shell);
    const wallMat = this.mat("#f4e6cd");
    const back = new THREE.Mesh(new THREE.BoxGeometry(15, 2.4, 0.35), wallMat);
    back.position.set(0, 1.32, -5.7); back.castShadow = true; shell.add(back); this.fadeables.push(back); this.walls.push(back);
    for (const x of [-7.3, 7.3]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 11.3), wallMat);
      side.position.set(x, 1.32, 0); side.castShadow = true; shell.add(side); this.fadeables.push(side); this.walls.push(side);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.1, 10), this.mat("#7a5b43"));
      post.position.set(x, 1.6, 5.15); post.castShadow = true; shell.add(post);
    }
    const counter = new THREE.Mesh(new THREE.BoxGeometry(7, 1.05, 1.35), this.mat(color));
    counter.position.set(0, 0.75, -2.1); counter.castShadow = true; shell.add(counter); this.fadeables.push(counter); this.walls.push(counter);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.26, 0.18), this.mat("#758d78"));
    trim.position.set(0, 2.62, -5.5); shell.add(trim);

    const fixture = (sx: number, sy: number, sz: number, x: number, y: number, z: number, tint: string) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), this.mat(tint));
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; shell.add(mesh);
    };
    fixture(15.2, 0.18, 0.48, 0, 2.55, -5.7, "#765641");
    for (const x of [-6.9, -3.5, 0, 3.5, 6.9]) fixture(0.16, 2.35, 0.16, x, 1.4, -5.46, "#8b694d");
    for (const y of [0.72, 1.48, 2.18]) fixture(10.5, 0.12, 0.75, -1.5, y, -4.95, "#986e49");
    fixture(7.35, 0.16, 1.55, 0, 1.32, -2.1, "#d4b38a");
    fixture(1.5, 1.4, 1.05, 5.5, 0.95, -4.55, "#667b7a");
    fixture(1.16, 1.04, 0.08, 5.5, 0.95, -3.99, "#849795");
    fixture(0.16, 0.35, 0.14, 5.86, 0.96, -3.91, "#d1b27e");
    for (const x of [-7.25, 7.25]) fixture(0.28, 0.2, 11.5, x, 2.55, 0, "#765641");
    const wood=centerX<0?"#97552e":"#426565";
    for(const side of [-1,1]){
      const glass=new THREE.Mesh(new THREE.BoxGeometry(4.55,2.48,.07),new THREE.MeshStandardMaterial({color:"#94dbed",transparent:true,opacity:.25,depthWrite:false}));
      glass.position.set(side*4.91,1.51,5.29); shell.add(glass);
      fixture(4.7,.46,.24,side*4.91,.43,5.29,wood);
      fixture(4.7,.17,.24,side*4.91,2.81,5.29,wood);
      for(const x of [2.59,4.9,7.21]) fixture(.105,2.68,.14,side*x,1.5,5.29,wood);
      fixture(4.8,.14,1.45,side*4.91,2.99,5.39,"#f7e7c3");
      for(let i=0;i<6;i++)fixture(.36,.045,1.46,side*(2.8+i*.8),3.08,5.39,wood);
      fixture(1.22,.82,1.22,side*3.19,.54,6.46,"#ce8354");
      for(let j=0;j<4;j++){
        const leaf=new THREE.Mesh(new THREE.SphereGeometry(.52,12,9),this.mat(j%2?"#629435":"#90b741"));
        leaf.position.set(side*3.19+Math.cos(j*1.6)*.26,1.19+j*.11,6.46+Math.sin(j*1.6)*.23);shell.add(leaf);
      }
    }
    for(let i=0;i<17;i++)for(const y of [.8,1.56]){
      const h=.27+.09*(i%4);
      fixture(.41,h,.39,-6.3+i*.55,y+h/2,-4.9,["#bd673b","#d7a047","#4b7976","#604735"][i%4]);
    }
    for(let i=0;i<12;i++)fixture(.49,.91,.07,-3.12+.57*i,.76,-1.39,wood);
    fixture(.89,.54,.12,1.96,1.74,-2,"#364345");
    fixture(.21,.34,.23,1.96,1.51,-2,"#383838");

    this.scene.add(group);
    if(isShop){
      // Solid store envelope. Keep the central five metres open below the lintel.
      const cream="#f1dfbe",green="#637d5c";
      fixture(15,4,.42,0,2.18,-5.73,cream);
      for(const s of [-1,1]){
        fixture(.42,4,11.5,s*7.29,2.18,-.1,cream);
        fixture(5,4,.34,s*5,2.18,5.18,cream);
        fixture(4.2,1.72,.12,s*4.95,1.64,5.4,"#98bdbe");
        for(const x of [2.8,4.95,7.1])fixture(.14,1.92,.18,s*x,1.64,5.5,wood);
        for(const y of [.68,2.6])fixture(4.44,.16,.18,s*4.95,y,5.5,wood);
        for(const z of [-5.6,-2,2,5.16])fixture(.24,4,.26,7.46*s,2.18,z,wood);
        for(const y of [.55,3.8])fixture(.22,.42,11.7,7.5*s,y,-.16,wood);
        fixture(.24,3.05,.46,s*2.58,1.7,5.35,wood);
      }
      fixture(15,1.25,.46,0,3.6,5.18,cream);
      for(const y of [.56,3.82])fixture(15,.38,.22,0,y,-5.99,wood);
      for(const x of [-7.3,-3.7,0,3.7,7.3])fixture(.25,4,.24,x,2.18,-5.95,wood);
      fixture(15.9,.32,12.85,0,4.17,-.12,wood);
      fixture(16.1,.34,13,0,4.46,-.12,green);
      fixture(15.45,.18,12.35,0,4.68,-.12,"#9cad79");
      for(let i=0;i<31;i++)fixture(.17,.12,12.34,i*.5-7.5,4.78,-.12,green);
      const sign=lettering(label,4.45,1.1,"#40593d");sign.position.set(0,3.64,5.58);group.add(sign);
      const ramp=new THREE.Mesh(new THREE.BoxGeometry(5,.12,1.03),this.mat("#d7caba"));
      ramp.position.set(0,.07,6.49);ramp.rotation.x=Math.atan(.18);group.add(ramp);
      shell.traverse(m=>{if(m instanceof THREE.Mesh&&!this.fadeables.includes(m))this.fadeables.push(m)});
    }
    void attendant(isShop).then(character=>{
      const npc=character.root;
      const p=group.localToWorld(new THREE.Vector3(isShop?-1.65:1.65,0,7.95));
      npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=group.rotation.y;
      this.scene.add(npc);
      const badge=this.makeLabel(isShop?"보람":"윤슬");badge.position.y=2.52;npc.add(badge);
      this.staff.push({service:isShop?"shop":"bank",npc,character});
      this.round(npc.position.x,npc.position.z,.42,npc);
    });
    if(isShop)return;
    const labelSprite=this.makeLabel(label);group.add(labelSprite);
    const targetHeight=4.4;
    void loadModel("bank_plaza").then(model=>{
      if(!model)return;
      const shellMeshes = new Set<THREE.Mesh>();
      shell.traverse((o) => { if (o instanceof THREE.Mesh && o !== slab) shellMeshes.add(o); });
      for (let i = this.fadeables.length - 1; i >= 0; i--) if (shellMeshes.has(this.fadeables[i])) this.fadeables.splice(i, 1);
      shell.visible = false;

      // Tripo building: front door faces model -X, so rotate +90° around Y to face plaza +Z.
      const inner = new THREE.Group();
      inner.rotation.y = Math.PI / 2;
      inner.add(model.clone(true));
      const outer = new THREE.Group();
      outer.add(inner);
      outer.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(outer);
      const size = bounds.getSize(new THREE.Vector3());
      const sx = 15 / size.x, sz = 12 / size.z, sy = targetHeight / size.y;
      outer.scale.set(sx, sy, sz);
      outer.updateMatrixWorld(true);
      const scaled = new THREE.Box3().setFromObject(outer);
      outer.position.set(-(scaled.min.x + scaled.max.x) / 2, FACILITY_FLOOR - scaled.min.y, -(scaled.min.z + scaled.max.z) / 2);
      group.add(outer);
      outer.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = true; o.receiveShadow = true;
        this.fadeables.push(o);
      });
      labelSprite.position.set(0, FACILITY_FLOOR + targetHeight + 0.52, 2.2);
      labelSprite.scale.set(2.5, 1.06, 1);
      const counterLocalX=0,counterLocalZ=5.35,counterY=.42;
      // Counter meshes are children of the facility group, so they take local coordinates.
      const counterBody = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, 0.66), this.mat(isShop ? "#9c6238" : "#5b6e74"));
      counterBody.position.set(counterLocalX, counterY + 0.4, counterLocalZ);
      counterBody.castShadow = counterBody.receiveShadow = true;
      group.add(counterBody);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.09, 0.82), this.mat(isShop ? "#d9b485" : "#cfd6d4"));
      counterTop.position.set(counterLocalX, counterY + 0.84, counterLocalZ);
      counterTop.castShadow = true;
      group.add(counterTop);
    });
  }

  private makeLabel(text: string): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#3d514a"; ctx.beginPath(); ctx.roundRect(16, 16, 288, 128, 34); ctx.fill();
    ctx.font = "bold 58px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fffdf3";
    ctx.fillText(text, 160, 82);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(2.65, 1.12, 1);
    return sprite;
  }

  private orient(g:THREE.Group,first:number){
    const {x,z}=g.position;
    const yaw=g.rotation.y=facing(x,z);
    for(const b of this.obstacles.slice(first)){
      const p=rotate(b.x-x,b.z-z,yaw);
      b.x=x+p.x;b.z=z+p.z;b.yaw=yaw;
    }
  }

  distance(service:Service,p:THREE.Vector3){
    const {x,z}=this.facilities.get(service)!.position;
    const agent=service!=="shop"&&service!=="bank";
    const wall=clearance(p.x,p.z,x,z,agent?5.5:7.5,agent?4:6);
    const clerk=this.staff.find(s=>s.service===service)?.npc.position;
    return clerk?Math.min(wall,Math.hypot(clerk.x-p.x,clerk.z-p.z)):wall;
  }

  private buildFacilities(): void {
    const office=estate();
    this.facilities.set("estate",office);
    this.scene.add(this.landmark,office);
    for(const obj of [this.landmark,office])obj.traverse(m=>{
      if(m instanceof THREE.Mesh)this.fadeables.push(m);
    });
    for(const side of [-1,1])this.block(side*7.15,-24,9.7,6.1);
    this.block(-21,-13,11,8.6);this.orient(office,this.obstacles.length-1);
    void attendant(false).then(character=>{
      const npc=character.root;
      npc.name="estate-agent";
      const p=office.localToWorld(new THREE.Vector3(1.5,0,5.5));npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=office.rotation.y;
      const badge=this.makeLabel("다온");badge.position.y=2.52;npc.add(badge);
      this.staff.push({service:"estate",npc,character});this.scene.add(npc);
      this.round(npc.position.x,npc.position.z,.42,npc);
    });
    this.addFacility("resource-shop-open", -22, 12, "#ad8968", "상점");
    this.addFacility("plaza-bank-open", 22, 12, "#779186", "은행");
    for(const [service,title,name,x,z,paint] of [
      ["auction","경매장","이든",21,-13,"#685675"],["furniture","나무결 가구","소담",-31,28,"#995c3b"]
    ] as const){
      const shop=estate(title,paint);shop.position.set(x,.04,z);shop.name=service;
      this.facilities.set(service,shop);this.scene.add(shop);this.block(x,z,11,8.6);this.orient(shop,this.obstacles.length-1);
      shop.traverse(m=>{if(m instanceof THREE.Mesh)this.fadeables.push(m)});
      void attendant(true).then(character=>{
        const npc=character.root;const p=shop.localToWorld(new THREE.Vector3(0,0,5.5));npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=shop.rotation.y;
        const badge=this.makeLabel(name);badge.position.y=2.52;npc.add(badge);
        this.staff.push({service,npc,character});this.scene.add(npc);this.round(npc.position.x,npc.position.z,.42,npc);
      });
    }
    // Empty marked pads reserve future public facilities without imposing a closed town layout.
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const x = Math.cos(angle) * 31;
      const z = Math.sin(angle) * 31 - 2;
      if(i===5||i===6)continue;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 4.5), this.mat("#cdd8c7"));
      pad.name = `future-public-shop-reserve-${i + 1}`;
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = Math.PI / 2;
      pad.position.set(x, 0.095, z);
      this.scene.add(pad);
      const marker = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.08, 5, 24), this.mat("#91a78e"));
      marker.rotation.x = Math.PI / 2;
      marker.position.set(x, 0.115, z);
      this.scene.add(marker);
    }
  }

  private buildPlots(): void {
    const positions: Array<{x:number;z:number}>=[];
    for(const side of [-1,1])for(const x of [-64,-46,-28,-10,10,28,46,64]){
      positions.push({x,z:side*66},{x:side*66,z:x});
    }
    // Corners belong to the north/south rows.
    for(let i=positions.length-1;i>=0;i--)if(Math.abs(positions[i].x)===66 && Math.abs(positions[i].z)===64)positions.splice(i,1);
    for(const side of [-1,1]){
      for(const x of [-63,-45,-27,27,45,63])positions.push({x,z:side*94});
      for(const z of [-54,-36,-18,18,36])positions.push({x:side*94,z});
    }
    // Keep ownership keys attached to their original coordinates across upgrades.
    const ordered=positions.map((position,index)=>({...position,index}))
      .sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z||a.index-b.index);
    ordered.forEach((position, rank) => {
      const index=position.index;
      const id = `PLOT-${String(index + 1).padStart(3, "0")}`;
      const plot: Plot = { id, number:rank+1, plotGroupId: id, x: position.x, z: position.z, ownerId: null };
      this.plots.push(plot);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(PLOT_SIZE, 0.15, PLOT_SIZE), this.mat("#c59e6c"));
      pad.name = `plot-pad-${id}`;
      pad.position.set(plot.x, 0.055, plot.z);
      pad.receiveShadow = true;
      this.scene.add(pad);
      this.plotMeshes.set(id, pad);
      const board=lettering(String(plot.number),1.52,.93,"#785238","#fff6d7");
      const reverse=board.clone();
      reverse.rotation.y=Math.PI;reverse.position.z=-.012;
      reverse.userData.plot=id;board.add(reverse);
      board.name="sign-"+id;board.userData.plot=id;this.plotSigns.push(board);
      board.position.set(plot.x-4.8,1.26,plot.z+7.26);
      this.scene.add(board);
      this.block(board.position.x,board.position.z,1.52,.18);
      board.attach(this.addBox("plot-post",board.position.x,.55,board.position.z,.14,1.1,.14,"#845e44"));
      this.addRectSurface(plot.x,plot.z,PLOT_SIZE/2,PLOT_SIZE/2,.13);
      for(const sign of [-1,1]){
        this.addRectSurface(plot.x+sign*7,plot.z,.11,7.1,.28);
        this.addRectSurface(plot.x,plot.z+sign*7,7,.11,.28);
      }

      const borderGeo = new THREE.BoxGeometry(0.22, 0.2, PLOT_SIZE + 0.2);
      const borderMat = this.mat("#e1d2b9");
      for (const side of [-1, 1]) {
        const border = new THREE.Mesh(borderGeo, borderMat);
        border.position.set(plot.x + side * PLOT_SIZE / 2, 0.18, plot.z);
        this.scene.add(border);
      }
      const edgeGeo = new THREE.BoxGeometry(PLOT_SIZE, 0.2, 0.22);
      for (const side of [-1, 1]) {
        const border = new THREE.Mesh(edgeGeo, borderMat);
        border.position.set(plot.x, 0.18, plot.z + side * PLOT_SIZE / 2);
        this.scene.add(border);
      }
      const post = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), this.mat("#bdc3a8"));
      post.position.set(plot.x - 6.25, 0.48, plot.z - 6.25);
      this.scene.add(post);
    });
  }

  private buildClimbRocks(): void {
    // Low walkable rock shelves beside the nearest cliff faces (jump up, land on top, walk off).
    const stone = this.mat("#8f8576");
    stone.flatShading = true;
    const rocks: Array<[number, number]> = [[109.8, 27], [109.8, -27], [-109.8, 27], [-109.8, -27]];
    for (const [x, z] of rocks) {
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.68, .75, 7, 1), stone);
      rock.name = "climb-rock";
      rock.position.set(x, .245, z);
      rock.rotation.y = x * 0.13 + z;
      rock.castShadow = rock.receiveShadow = true;
      this.scene.add(rock);
      this.round(x, z, 1.42, undefined, 0.62);
      this.addCircleSurface(x, z, 1.22, 0.62);
      const chip = new THREE.Mesh(new THREE.IcosahedronGeometry(.4, 0), stone);
      chip.position.set(x + Math.sign(x) * 1.9, .2, z + 1.5);
      chip.castShadow = true;
      this.scene.add(chip);
    }
  }

  private buildTrees(): void {
    const pineInner: Array<[number, number]> = [];
    const pineOuter: Array<[number, number]> = [];
    const broadInner: Array<[number, number]> = [];
    const broadOuter: Array<[number, number]> = [];
    for (const s of [-1, 1]) {
      for (const z of [-10, 19, 36]) pineInner.push([s * 37, z]);
      for (const x of [-29, 29]) pineInner.push([x, s * 37]);
      for (const z of [-10, 19, 36]) broadInner.push([s * 33, z]);
      for (const x of [-34, 34]) broadInner.push([x, s * 33]);
      for (const n of [-90, -60, -30, 30, 60, 90]) {
        pineOuter.push([n, s * 103]);
        broadOuter.push([s * 103, n]);
      }
    }
    const clearOfCliffs = (x: number, z: number) =>
      this.miningNodes.every((node) => Math.hypot(node.position.x - x, node.position.z - z) > 9);
    const place = (name: "tree_pine" | "tree_broadleaf", inner: Array<[number, number]>, outer: Array<[number, number]>) =>
      loadModel(name).then((scene) => {
        if (!scene) return false;
        const mesh = scene.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined;
        if (!mesh) return false;
        const batchOf = (points: Array<[number, number]>, baseY: number, cast: boolean) => {
          mesh.geometry.computeBoundingBox();
          const box=mesh.geometry.boundingBox!;
          const crown=7*Math.hypot(Math.max(-box.min.x,box.max.x),Math.max(-box.min.z,box.max.z));
          points=points.filter(([x,z])=>[...this.facilities].every(([id,g])=>{
            const large=id==="shop"||id==="bank";
            return clearance(x,z,g.position.x,g.position.z,large?8.1:5.8,large?8:5.5)>=2.5+crown;
          }));
          if (!points.length) return;
          const batch = new THREE.InstancedMesh(mesh.geometry, mesh.material as THREE.Material, points.length);
          batch.name = `${name}-${cast ? "near" : "far"}`;
          const d = new THREE.Object3D();
          points.forEach(([x, z], i) => {
            const scale = name === "tree_pine" ? 5.2 + (i % 5) * 0.4 : 5.4 + (i % 5) * 0.4;
            d.position.set(x, baseY, z);
            d.rotation.set(0, i * 1.7 + x * 0.31, 0);
            d.scale.setScalar(scale);
            d.updateMatrix();
            batch.setMatrixAt(i, d.matrix);
            this.round(x, z, .5);
          });
          batch.castShadow = cast;
          batch.receiveShadow = false;
          this.scene.add(batch);
        };
        batchOf(inner, 0.04, true);
        batchOf(outer.filter(([x, z]) => clearOfCliffs(x, z)), -0.1, false);
        return true;
      });
    void Promise.all([
      place("tree_pine", pineInner, pineOuter),
      place("tree_broadleaf", broadInner, broadOuter),
    ]).then(([pineOk, broadOk]) => {
      if (!pineOk && !broadOk) this.spruceFallback();
    });
  }

  private spruceFallback(): void {
    new GLTFLoader().load(`${new URL("assets/ajit-spruce.glb",document.baseURI).href}`, (asset) => {
      const locations: Array<[number, number]> = [];
      for (let n = -108; n <= 108; n += 6) {
        if (Math.abs(n) < 12) continue;
        locations.push([n, -109], [n, 109], [-109, n], [109, n]);
      }
      asset.scene.updateMatrixWorld(true);
      asset.scene.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const trees = new THREE.InstancedMesh(part.geometry, part.material, locations.length);
        const dummy = new THREE.Object3D();
        locations.forEach(([x, z], i) => {
          dummy.position.set(x, -0.12, z);
          dummy.rotation.y = i * 2.4;
          dummy.scale.setScalar(0.85 + (i % 5) * 0.12);
          dummy.updateMatrix();
          trees.setMatrixAt(i, dummy.matrix.clone().multiply(part.matrixWorld));
        });
        trees.castShadow = true; trees.receiveShadow = true;
        this.scene.add(trees);
      });
    }, undefined, (error) => console.error("CC0 tree asset could not be loaded", error));
  }

  private buildMiningNodes(): void {
    // Node origins sit on the inward face, not at the buried centre of the cliff.
    const stone=new THREE.IcosahedronGeometry(1,1);
    // A flatter central striking face keeps both the waist tether and tool clear of the cliff collider.
    const faceStone=new THREE.IcosahedronGeometry(1,3);
    const materials=["#807368","#9b8b78","#736c62"].map(color=>new THREE.MeshStandardMaterial({color,flatShading:true}));
    const outcrop=(x:number,z:number)=>{
      const face=new THREE.Group();
      face.name="cliff-"+this.miningNodes.length;
      face.position.set(x,0,z);
      const eastWest=Math.abs(x)>Math.abs(z);
      face.rotation.y=eastWest?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0;
      for(let i=-1;i<=1;i++){
        const slab=new THREE.Mesh(i===0?faceStone:stone,materials[i+1]);
        slab.scale.set(i===0?2.55:1.69,i===0?5.7:4.2,6.3);
        slab.position.set(i*2.03,.58,-6.25-Math.abs(i)*.42);
        slab.castShadow=slab.receiveShadow=true;
        face.add(slab);
      }
      for(let i=-2;i<=2;i++){
        const ore=new THREE.Mesh(stone,this.mat(i%2?"#d3b078":"#f1cd83"));
        ore.scale.set(.32,.17,.23);
        ore.rotation.z=.6;
        ore.position.set(i*.36,2.18+i*.19,-.4-i*i*.16);
        face.add(ore);
      }
      this.scene.add(face);
      this.miningNodes.push(face);
      this.block(eastWest?Math.sign(x)*120:x,eastWest?z:Math.sign(z)*120,eastWest?12:7.4,eastWest?7.4:12);
    };
    for(const side of [-1,1]){
      for(const n of [-81,-45,-27,27,45,81])outcrop(114*side,n);
      for(const n of [-81,-54,-36,-18,18,36,54,81])outcrop(n,114*side);
    }
  }

  private buildBrickBatches(): void {
    this.joints.count=0;
    this.joints.name="mortar";
    this.scene.add(this.joints);
    const extrude=(perforated:boolean)=>{
      const outline=new THREE.Shape();
      outline.moveTo(-.38,-.19);outline.lineTo(.38,-.19);outline.lineTo(.38,.19);outline.lineTo(-.38,.19);outline.closePath();
      if(perforated)for(const x of [-.245,0,.245]){
        const hole=new THREE.Path();
        hole.absarc(x,0,.051,0,Math.PI*2,true);
        outline.holes.push(hole);
      }
      const geometry=new THREE.ExtrudeGeometry(outline,{depth:perforated?.326:.34,
        bevelEnabled:perforated,bevelThickness:.007,bevelSize:.006,bevelSegments:1,curveSegments:6});
      geometry.rotateX(-Math.PI/2).center();
      // Darken only the bore walls, preserving the top rim and exterior.
      const pos=geometry.attributes.position;
      const colors=[];
      for(let i=0;i<pos.count;i+=3){
        const bore=[0,1,2].every(j=>Math.abs(pos.getX(i+j))<.36&&Math.abs(pos.getZ(i+j))<.12)
          && (pos.getY(i)!==pos.getY(i+1)||pos.getY(i)!==pos.getY(i+2));
        for(let k=0;k<9;k++)colors.push(bore?.29:1);
      }
      geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      if(!perforated)return geometry;
      const cap=new THREE.PlaneGeometry(.73,.24).rotateX(-Math.PI/2).toNonIndexed();
      cap.setAttribute("color",new THREE.Float32BufferAttribute(Array(18).fill(.085),3));
      return mergeGeometries([geometry,cap,cap.clone().rotateX(Math.PI)]);
    };
    const solid=extrude(false),clay=extrude(true);
    for (const kind of bricks) {
      const geometry=kind==="brick"?clay:solid;
      const material=new THREE.MeshPhysicalMaterial({color:goods[kind][2],vertexColors:true,roughness:.83});
      if(kind==="brick"){
        const pixels=new Uint8Array(128*128*4);
        for(let i=0;i<pixels.length;i+=4){
          const grain=170+Math.floor(Math.random()*86);
          pixels.set([grain,grain,grain,255],i);
        }
        const texture=new THREE.DataTexture(pixels,128,128);
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
        texture.repeat.set(3,3);texture.generateMipmaps=true;
        texture.minFilter=THREE.LinearMipMapLinearFilter;texture.needsUpdate=true;
        material.map=material.bumpMap=texture;material.bumpScale=.002;material.roughness=1;
      }
      if(kind==="glass"||kind==="crystal"){
        Object.assign(material,{transparent:true,depthWrite:false,opacity:kind==="glass"?.47:.74,roughness:.1,clearcoat:1});
        if(kind==="crystal")material.emissive.set("#492665");
      }
      if(kind==="marble"){
        const cv=document.createElement("canvas");cv.width=cv.height=256;
        const ctx=cv.getContext("2d")!;ctx.fillStyle="#fffaf0";ctx.fillRect(0,0,256,256);
        ctx.strokeStyle="#ac9d9477";
        for(let i=-2;i<8;i++){ctx.beginPath();ctx.moveTo(0,i*48);ctx.bezierCurveTo(100,i*48-90,120,i*48+35,256,i*48-48);ctx.stroke()}
        material.map=new THREE.CanvasTexture(cv);material.map.colorSpace=THREE.SRGBColorSpace;
        material.color.set("#ffffff");material.roughness=.19;material.clearcoat=.64;
      }
      const instances = new THREE.InstancedMesh(geometry, material, BRICKS_PER_MATERIAL);
      instances.name = `single-brick-instances-${kind}`;
      instances.count = 0;
      instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      instances.castShadow = true;
      instances.receiveShadow = true;
      this.scene.add(instances);
      this.brickMeshes.set(kind, instances);

    }
  }

  nearestMiningNode(position: THREE.Vector3, maxDistance = 4.5): THREE.Group | null {
    let nearest: THREE.Group | null = null;
    let distance = maxDistance;
    for (const node of this.miningNodes) {
      if (!node.visible) continue;
      const d = node.position.distanceTo(position);
      if (d < distance) { distance = d; nearest = node; }
    }
    return nearest;
  }

  private dust=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.065),this.mat("#986039"),18);
  private burst=-1000;
  scatter(position:THREE.Vector3,now:number){
    this.burst=now;this.dust.position.copy(position);this.scene.add(this.dust);
  }
  updateDust(now:number){
    const t=(now-this.burst)/650;
    this.dust.visible=t>=0&&t<1;if(!this.dust.visible)return;
    const d=new THREE.Object3D();
    for(let i=0;i<18;i++){
      const a=i*2.4,r=.65+t*(1+i%4*.3);
      d.position.set(Math.cos(a)*r,.85+t*(4+i%3)-6*t*t,Math.sin(a)*r);
      d.scale.setScalar(1-t);d.updateMatrix();this.dust.setMatrixAt(i,d.matrix);
    }
    this.dust.instanceMatrix.needsUpdate=true;
  }
  readonly lots=new THREE.Group()
  syncLots(f:import("./family").Family){
    this.scene.add(this.lots);
    for(let i=this.obstacles.length-1;i>=0;i--)if(this.obstacles[i].lot)this.obstacles.splice(i,1);
    syncLots(this.lots,this.plots,f,this.brickMeshes,b=>this.obstacles.push({...b,lot:true}));
  }
  paintPlot(plot:Plot,name:string){
    const pad=this.plotMeshes.get(plot.id)!;
    if(pad.userData.owner===name)return;
    pad.userData.owner=name;
    const board=this.plotSigns[plot.number-1];
    const face=lettering(name||String(plot.number),1.52,.93,"#785238","#fff6d7");
    const oldMat=board.material as THREE.MeshBasicMaterial;
    oldMat.map?.dispose();oldMat.dispose();
    board.material=(board.children[0] as THREE.Mesh).material=face.material;
    board.userData.text=board.children[0].userData.text=name||String(plot.number);face.geometry.dispose();board.scale.x=name?2:1;
    (pad.material as THREE.MeshStandardMaterial).color.set(name?"#74b69c":"#c59e6c");
    const old=pad.getObjectByName("family-name") as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>|undefined;
    if(old){
      old.removeFromParent();old.geometry.dispose();old.material.map?.dispose();old.material.dispose();
    }
    if(name){
      const tag=lettering(name,8.4,1.14,"#276650");
      tag.name="family-name";tag.rotation.x=-Math.PI/2;tag.position.set(.5,.084,6.24);
      pad.add(tag);
    }
  }

  paintBuilding(color?:string){
    for(const [kind,mesh] of this.brickMeshes){
      const material=mesh.material as THREE.MeshPhysicalMaterial;
      material.color.set(color??(kind==="marble"?"#ffffff":goods[kind][2]));
    }
    this.house.paintRoof(color);
  }

  private neighbours=new THREE.Group();
  private doorKey="";
  syncDoors(plots:Plot[],own?:Plot){
    const key=[own?.id,...plots.map(p=>p.id)].join("/");
    if(this.doorKey===key)return;
    this.doorKey=key;
    this.neighbours.clear();
    this.scene.add(this.neighbours);
    for(let i=this.obstacles.length-1;i>=0;i--){
      if(this.obstacles[i].finished)this.obstacles.splice(i,1);
    }
    for(const plot of plots){
      this.obstacles.push({x:plot.x,z:plot.z,w:5.55,d:5.55,finished:true});
      if(plot===own)continue;
      const exterior=this.house.shell.clone();
      exterior.position.set(plot.x,0,plot.z);
      exterior.visible=true;
      exterior.getObjectByName("local-store-sign")!.visible=false;
      exterior.getObjectByName("wall-backing")!.visible=true;
      const roof=exterior.getObjectByName("roof")!;
      roof.clear();exterior.getObjectByName("facade")!.clear();
      roof.visible=true;roof.position.y=0;
      this.neighbours.add(exterior);
    }
  }

  clearHouse(){
    if(!this.chosen)return;
    this.syncHouse(this.chosen,"","");
    this.chosen=undefined;
  }

  syncHouse(plot:Plot,wall:string,label:string,cells=legacyCells(wall.length),legacyCount=wall.length){
    if(this.chosen!==plot){
      this.chosen=plot;this.joints.position.set(plot.x,0,plot.z);
      for(const mesh of this.brickMeshes.values())mesh.position.set(plot.x,0,plot.z);
    }
    this.house.update(plot,wall.length,label,cells);
    const samePrefix=this.cells.every((id,i)=>id===cells[i]);
    if(this.wall===wall&&samePrefix&&this.cells.length===cells.length)return;
    // Rebuild only on undo/replace. Ordinary placement appends one instance.
    let first=this.wall.length;
    if(!samePrefix||!wall.startsWith(this.wall)){
      first=0;this.joints.count=0;
      for(const mesh of this.brickMeshes.values())mesh.count=0;
    }
    for(let i=first;i<wall.length;i++){
      const mesh=this.brickMeshes.get(bricks[Number(wall[i])])!;
      appendBrick(mesh,snapped(cells[i]));
      appendBrick(this.joints,mortar(cells[i]));
      mesh.boundingSphere=null;mesh.instanceMatrix.needsUpdate=true;
    }
    this.joints.boundingSphere=null;this.joints.instanceMatrix.needsUpdate=true;
    this.cells=cells.slice();this.wall=wall;
  }
}
