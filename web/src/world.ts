import {architecture} from "./joinery";
import {rails} from "./roofGuard";
import {plotPositions,signPose,signPosts,type Footprint} from "./plots";
import {audience,loopView,trees,tires,fences,checkpoint} from "./grounds";
import {grounds} from "./groundsMesh";
import {councilExterior,campus as site,civicLocal,civicPoint,yaw} from "./council";
import {oakShell,casement} from "./joinery";
import {covers,courses,doorKey,routeToEdge,roofGeometry,type Surface,type Point} from "./traversal";
import {display,boardTop} from "./board";
import {arenas} from "./circuit";
import {thickness} from "./tracks";
import {passable} from "./bridge";
import {facing,rotate,clearance,seats,sites,pads,gardenRows,gardenX} from "./frontage";
import {rings} from "./navigation";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {gate,estate,lettering,type Service} from "./plaza";
import {showhomes} from "./showhomes";
import {syncLots} from "./lots";
import {snapped,legacyCells,mortar,appendBrick} from "./grid";
import {House,houseFootprint} from "./house";
import {shopSign} from "./shopSign";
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

export interface Bench { bed?:boolean; seats?:Bench[]; x: number; z: number; seatY: number; facing: number }

export class AjitWorld {
  readonly displays:ReturnType<typeof showhomes>;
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
  private readonly obstacles: Array<{x:number;z:number;w:number;d:number;step?:boolean;security?:boolean;circle?:boolean;node?:THREE.Group;top?:number;finished?:boolean;lot?:boolean;level?:number;bottom?:number;yaw?:number}>=[];
  private block(x:number,z:number,w:number,d:number,top?:number){this.obstacles.push({x,z,w:w/2,d:d/2,top})}
  private round(x:number,z:number,r:number,node?:THREE.Group,top?:number){this.obstacles.push({x,z,w:r,d:r,circle:true,node,top})}
  private addRectSurface(x:number,z:number,hx:number,hz:number,top:number){this.surfaces.push({x,z,hx,hz,top})}
  private addCircleSurface(x:number,z:number,r:number,top:number){this.surfaces.push({x,z,r,top})}

  readonly limit=117;
  flying=false;

  blocked(x:number,z:number,y=0,r=.34){
    if(Math.abs(x)>this.limit||Math.abs(z)>this.limit)return true;
    return this.obstacles.some(b=>{
      if(passable(b,b.security&&!this.flying?0:b.step?y+.26:y)||(b.node&&!b.node.visible))return false;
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
  slide(p:THREE.Vector3,dx:number,dz:number,obstacles=this.obstacles){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));
    for(let i=0;i<steps;i++){
      p.x+=dx/steps;p.z+=dz/steps;
      for(let pass=0;pass<5;pass++){
        p.x=THREE.MathUtils.clamp(p.x,-this.limit,this.limit);
        p.z=THREE.MathUtils.clamp(p.z,-this.limit,this.limit);
        let pushed=false;
        for(const b of obstacles){
          if(passable(b,b.security&&!this.flying?0:b.step?p.y+.26:p.y)||(b.node&&!b.node.visible))continue;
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
      if(obstacles===this.obstacles&&this.blocked(p.x,p.z,p.y))p.copy(this.safePosition(p.x,p.z,p.y));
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
      if(covers(s,x,z))h=s.top;
    }
    for(const b of this.obstacles)if(b.lot&&b.top&&b.top>h&&b.top<=maxTop&&Math.abs(x-b.x)<=b.w&&Math.abs(z-b.z)<=b.d)h=b.top;
    return h;
  }

  // Low ceilings are not launch pads. Keep headroom under eaves, the
  // gateway and suspended bridges until the player clears the overhang.
  ceilingLimit(p:Point){
    let limit=36;
    for(const b of this.obstacles){
      if(b.node&&!b.node.visible||b.bottom===undefined||b.bottom<=p.y+2.1||b.bottom>=limit+2.11)continue;
      if(covers({x:b.x,z:b.z,hx:b.w+.34,hz:b.d+.34,yaw:b.yaw,top:b.bottom},p.x,p.z))limit=b.bottom-2.11;
    }
    return limit;
  }

  bridgeAt(x:number,z:number,y:number){
    return this.obstacles.some(b=>b.level===32&&b.bottom!==undefined&&Math.abs(b.bottom-y)<.01&&
      Math.abs(x-b.x)<=b.w&&Math.abs(z-b.z)<=b.d);
  }
  ropeAllowed(p:Point){
    return Math.hypot(Math.abs(p.x)-109.8,Math.abs(p.z)-27)<=3.5||
      this.miningNodes.some(n=>Math.hypot(n.position.x-p.x,n.position.z-p.z)<=9);
  }
  ropeRoute(p:Point){
    if(this.ropeAllowed(p))return routeToEdge(this.surfaces.filter(s=>!s.roof&&s.r),p,this);
  }

  nearestBench(position:THREE.Vector3,maxDistance=2.35):Bench|null{

    let best:Bench|null=null,distance=maxDistance;
    for(const b of this.benches){
      if(Math.abs(position.y-(b.seatY-.54))>.38)continue;
      const d=Math.hypot(position.x-b.x,Math.max(0,Math.abs(position.z-b.z)-(b.seats?1.25:0)));
      if(d<distance){distance=d;best=b}
    }
    return best;
  }

  security!:ReturnType<typeof councilExterior>["security"];
  constructor(readonly scene: THREE.Scene,private renderer?:THREE.WebGLRenderer) {
    this.buildTerrain();
    this.buildRoadsAndPlaza();
    this.buildFacilities();
    this.buildPlots();
    grounds(scene);
    for(const b of [...tires,...fences,checkpoint])this.obstacles.push({...b,top:b===checkpoint?2.4:tires.includes(b)?.86:1.23});
    arenas.forEach(({x,z},i)=>{

      const dx=display.centerX[i],cx=x+dx;

      const top=boardTop+(i?thickness:.06);
      this.addRectSurface(cx,z,display.width/2+display.frame,display.frameDepth/2,top);
      for(const offset of display.postOffsets)this.block(cx+offset,z,.18,.18,top);
      this.obstacles.push({x:cx,z,w:display.width/2+display.frame,d:display.frameDepth/2,top,bottom:top-display.height-2*display.frame});
    });
    this.buildClimbRocks();
    this.buildMiningNodes();
    const council=councilExterior();
    scene.add(council.mesh);
    this.security=council.security;
    this.guard({x:site.x-.37*Math.sin(yaw),z:site.z-.37*Math.cos(yaw),yaw,hx:9.96,hz:3.53,top:6.735});
    this.fadeables.push(council.mesh);
    this.obstacles.push(...council.worldBlocks);
    this.benches.push(...council.benches);
    for(const b of council.worldBlocks)if(!b.security)this.surfaces.push({x:b.x,z:b.z,hx:b.w,hz:b.d,top:b.top,yaw});
    this.buildTrees();
    this.buildBrickBatches();
    this.house=new House(scene);
    this.displays=showhomes(scene,this.brickMeshes,this.joints);
    this.stands(arenas[0].x,96);this.spectators();
  }

  private spectators(){
    const frame=architecture();
    for(const {x,top,seats} of audience){
      frame.box("#98653c",x,top/2,loopView.z,1.72,top,11);
      this.addRectSurface(x,loopView.z,.86,5.5,top);this.block(x,loopView.z,1.72,11,top);
      for(const b of seats){
        frame.box("#805536",b.x,top+.24,b.z,.47,.48,.85);
        frame.box("#dfb077",b.x,top+.48,b.z,.64,.12,1);
        frame.box("#d49a61",b.x+.29,top+.77,b.z,.11,.52,1);
        this.block(b.x,b.z,.7,1,top+1.03);this.benches.push(b);
      }
    }
    this.scene.add(frame.finish());
  }
  private stands(cx:number,z:number){
    const wood=this.mat("#ad7952"),stone=this.mat("#c0b8a1"),seat=this.mat("#488579");
    const piece=(x:number,y:number,z:number,w:number,h:number,d:number,m:THREE.Material)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
      mesh.position.set(x,y,z);this.scene.add(mesh);
    };
    for(let row=0;row<4;row++){
      const top=(row+1)*.56,back=z+row*2;
      for(const side of [-1,1]){
        const x=cx+side*3;
        piece(x,top/2,back,4.4,top,2,stone);
        this.addRectSurface(x,back,2.2,1,top);this.block(x,back,4.4,2,top);
        for(let j=-1;j<=1;j++){
          const sx=x+j*1.32,sz=back+.42;
          piece(sx,top+.21,sz,.97,.42,.53,wood);
          piece(sx,top+.48,sz,1,.12,.6,seat);piece(sx,top+.77,sz+.29,1,.52,.11,seat);
          this.block(sx,sz,1,.61,top+1.03);
          this.benches.push({x:sx,z:sz,seatY:top+.54,facing:Math.PI});
        }
      }
      for(let k=0;k<2;k++){
        const h=top-.28+k*.28,sz=back-.5+k;
        piece(cx,h/2,sz,1.6,h,1,wood);this.addRectSurface(cx,sz,.81,.5,h);
      }
    }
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
    for(const sign of [-1,1])for(const z of gardenRows){
      const x=sign*gardenX,seat=z+5,lamp=z-4;
      this.block(x,z,2,4,.81);this.block(x,seat,.9,3,SEAT_TOP);this.round(x,lamp,.14,undefined,4.385);
      this.addRectSurface(x,z,1,2,.81);
      this.addRectSurface(x,lamp,.275,.275,4.385);
      this.addRectSurface(x,seat,.36,1.45,SEAT_TOP);
      this.benches.push({x,z:seat,seatY:SEAT_TOP,facing:facing(x,seat),seats:seats(x,seat,facing(x,seat),3,SEAT_TOP)});
      this.addBox("planter",x,.41,z,2,.8,4,"#eadfc9");
      for(const dz of [-1,0,1]){
        const hedge=new THREE.Mesh(new THREE.IcosahedronGeometry(.93,2),this.mat(dz?"#79a040":"#90b83a"));
        this.round(x,z+dz,.83,undefined,2.05);this.addCircleSurface(x,z+dz,.83,2.05);
        hedge.position.set(x,1.12,z+dz);hedge.castShadow=true;this.scene.add(hedge);
      }
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.064,.112,4,10),this.mat("#344345"));
      pole.position.set(x,2,lamp);pole.castShadow=true;this.scene.add(pole);
      this.addBox("lantern",x,4,lamp,.38,.58,.38,"#fff0be");
      this.addBox("shade",x,4.33,lamp,.55,.11,.55,"#324044");
      for(const dz of [-1,1])this.addBox("cast iron",x,.32,seat+dz,.75,.55,.14,"#37413e");
      for(let j=0;j<5;j++)this.addBox("oak slat",x+sign*(j<3?.23-j*.23:.31),j<3?.61:.82+(j-3)*.21,seat,j<3?.208:.11,.15,2.9,"#ae6836");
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
    }
    // Shop doorway stays open so the player can walk in; the bank entrance remains closed.
    if(!isShop)this.block(centerX,centerZ,15,12);
    this.orient(group,first);
    for(const b of this.obstacles.slice(first))b.top=4.68;
    const yaw=group.rotation.y;
    const roof=(hx:number,hz:number,top:number,dz:number)=>{
      const offset=rotate(0,dz,yaw);
      this.surfaces.push({x:centerX+offset.x,z:centerZ+offset.z,hx,hz,top,yaw});
    };
    roof(8.05,6.5,4.68,-.12);
    roof(7.725,6.175,4.98,-.12);
    if(isShop){
      const eave=rotate(0,-.12,yaw);
      this.obstacles.push({x:centerX+eave.x,z:centerZ+eave.z,w:8.05,d:6.5,yaw,bottom:4.01,top:4.68});
    }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(15, 0.22, 12), this.mat("#ddd5c6"));
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    group.add(slab);

    // One shell only. A second low wall used to poke through the rear trim.
    const shell = new THREE.Group();
    group.add(shell);
    const fixture = (sx: number, sy: number, sz: number, x: number, y: number, z: number, tint: string) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), this.mat(tint));
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; shell.add(mesh);
    };
    const wood=isShop?"#97552e":"#426565";
    fixture(7,1.02,1.35,0,.73,-2.1,color);
    fixture(7.35,.16,1.55,0,1.32,-2.1,"#d4b38a");
    for(const y of [.72,1.48,2.18])fixture(10.5,.12,.75,-1.5,y,-4.95,"#986e49");
    for(let i=0;i<17;i++)for(const y of [.8,1.56]){
      const h=.27+.09*(i%4);
      fixture(.41,h,.39,-6.3+i*.55,y+h/2,-4.9,["#bd673b","#d7a047","#4b7976","#604735"][i%4]);
    }
    for(let i=0;i<12;i++)fixture(.49,.91,.07,-3.12+.57*i,.76,-1.39,wood);
    fixture(.89,.54,.12,1.96,1.74,-2,"#364345");
    fixture(.21,.34,.23,1.96,1.51,-2,"#383838");

    this.scene.add(group);
    const green=isShop?"#b95f41":"#456d71";
    oakShell(shell,7.5,5.5,3.8,.22,2.5);
    for(const s of [-1,1]){
      const window=casement(4.08,1.78);window.position.set(s*4.96,.78,5.51);shell.add(window);
      for(let i=0;i<12;i++)fixture(.4,.16,1.04,s*(2.75+i*.4),2.85,5.98,i%2?wood:"#f7e7c3");
    }
    fixture(15.9,.32,12.85,0,4.18,-.12,wood);
    fixture(16.1,.34,13,0,4.51,-.12,green);
    fixture(15.45,.27,12.35,0,4.815,-.12,"#9cad79");
    for(let i=0;i<31;i++)fixture(.17,.028,12.24,i*.5-7.5,4.966,-.12,green);
    group.add(shopSign(isShop?"shop":"bank",this.renderer));
    const ramp=new THREE.Mesh(new THREE.BoxGeometry(5,.12,1.03),this.mat("#d7caba"));
    ramp.position.set(0,.07,6.49);ramp.rotation.x=Math.atan(.18);group.add(ramp);
    shell.traverse(m=>{if(m instanceof THREE.Mesh)this.fadeables.push(m)});
    void attendant(isShop?"shop":"bank").then(character=>{
      const npc=character.root;
      const p=group.localToWorld(new THREE.Vector3(isShop?-1.65:1.65,0,7.95));
      npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=group.rotation.y;
      this.scene.add(npc);
      const badge=this.makeLabel(isShop?"보람":"윤슬");badge.name="merchant";badge.position.y=2.52;npc.add(badge);
      this.staff.push({service:isShop?"shop":"bank",npc,character});
      this.round(npc.position.x,npc.position.z,.42,npc,2.1);
    });
    if(isShop)return;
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
      // Fit the bank's imported shell inside the same finished envelope.
      const casing=new THREE.Group();
      oakShell(casing,7.52,6.04,4.24,.22,1.65);
      for(const s of [-1,1]){
        const frame=casement(3.85,1.96);frame.position.set(s*4.56,1.04,6.06);casing.add(frame);
      }
      group.add(casing);
      casing.traverse(o=>{if(o instanceof THREE.Mesh)this.fadeables.push(o)});

      // The cutaway GLB has no ceiling. Match the fallback shell footprint.
      for(const [w,h,d,y,color] of [[16.1,.2,13,4.58,"#45576a"],[15.45,.30,12.35,4.83,"#718494"]] as const){
        const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(color));
        m.position.set(0,y,-.12);m.castShadow=m.receiveShadow=true;
        group.add(m);this.fadeables.push(m);
      }
      outer.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.castShadow = true; o.receiveShadow = true;
        this.fadeables.push(o);
      });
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

  private makeLabel(text: string,npc=true): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if(!npc){ctx.fillStyle="#3d514a";ctx.beginPath();ctx.roundRect(16,16,288,128,34);ctx.fill()}
    ctx.font = "bold 58px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fffdf3";
    if(npc){ctx.strokeStyle="#243d3a";ctx.lineWidth=10;ctx.lineJoin="round";ctx.strokeText(text,160,82);ctx.fillStyle="#afffe0"}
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

  clerkDistance(service:Service,p:THREE.Vector3){
    const npc=this.staff.find(s=>s.service===service)?.npc;
    return npc?Math.hypot(npc.position.x-p.x,npc.position.z-p.z):Infinity;
  }
  highlight(p:THREE.Vector3){
    for(const {npc,service} of this.staff){
      const label=npc.getObjectByName("merchant");
      if(!label)continue;
      label.userData.base??=label.scale.clone();
      label.scale.copy(label.userData.base).multiplyScalar(this.clerkDistance(service,p)<=7?1.12:1);
    }
  }
  distance(service:Service,p:THREE.Vector3){
    if(p.y>2.5)return Infinity;
    const {x,z}=this.facilities.get(service)!.position;
    const agent=service!=="shop"&&service!=="bank";
    const wall=clearance(p.x,p.z,x,z,agent?5.5:7.5,agent?4:6);
    const clerk=this.staff.find(s=>s.service===service)?.npc.position;
    return clerk?Math.min(wall,Math.hypot(clerk.x-p.x,clerk.z-p.z)):wall;
  }

  private officeRoof(g:THREE.Group){
    const {x,y,z}=g.position;
    this.block(x,z,11,8.6,y+courses[0].top);
    this.orient(g,this.obstacles.length-1);
    for(const c of courses)this.surfaces.push({...c,x,z,top:y+c.top,yaw:g.rotation.y});
  }
  private buildFacilities(): void {
    const office=estate();
    this.facilities.set("estate",office);
    this.scene.add(this.landmark,office);
    for(const obj of [this.landmark,office])obj.traverse(m=>{
      if(m instanceof THREE.Mesh)this.fadeables.push(m);
    });
    for(const side of [-1,1])this.block(side*7.15,-24,9.7,6.1,4.64);
    this.addRectSurface(0,-24,12,3.25,4.64);
    this.obstacles.push({x:0,z:-24,w:2.3,d:3,top:4.64,bottom:4.39});
    for(let j=-11;j<=11;j++)if(Math.abs(j)>7){
      this.block(j,-24,.82,6.25,5.37);this.addRectSurface(j,-24,.41,3.125,5.37);
    }
    for(let level=0;level<2;level++){
      const y=4.64+level*3.15,w=14-level*2;
      this.obstacles.push({x:0,z:-24,w:(w-1)/2,d:2.15,bottom:y,top:y+2.30});
      for(let k=0;k<9;k++)this.addRectSurface(0,-24,(w+3-k*1.04)/2,4-k*.44,y+2.30+.14*k);
      this.addRectSurface(0,-24,(w-4)/2,.215,y+3.55);
    }
    this.officeRoof(office);office.add(shopSign("estate",this.renderer));
    void attendant("estate").then(character=>{
      const npc=character.root;
      npc.name="estate-agent";
      const p=office.localToWorld(new THREE.Vector3(1.5,0,5.5));npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=office.rotation.y;
      const badge=this.makeLabel("다온");badge.name="merchant";badge.position.y=2.52;npc.add(badge);
      this.staff.push({service:"estate",npc,character});this.scene.add(npc);
      this.round(npc.position.x,npc.position.z,.42,npc,2.1);
    });
    this.addFacility("resource-shop-open", ...sites.shop, "#ad8968", "상점");
    this.addFacility("plaza-bank-open", ...sites.bank, "#779186", "은행");
    for(const [service,title,name,x,z,paint] of [
      ["auction","경매장","이든",...sites.auction,"#685675"],["furniture","가구점","소담",...sites.furniture,"#995c3b"],
      ["beauty","외모상점","라온",...sites.beauty,"#98688F"]
    ] as const){
      const shop=estate(title,paint);shop.position.set(x,.04,z);shop.name=service;
      this.facilities.set(service,shop);this.scene.add(shop);this.officeRoof(shop);shop.add(shopSign(service,this.renderer));
      shop.traverse(m=>{if(m instanceof THREE.Mesh)this.fadeables.push(m)});
      void attendant(service).then(character=>{
        const npc=character.root;const p=shop.localToWorld(new THREE.Vector3(0,0,5.5));npc.position.copy(this.safePosition(p.x,p.z,0));npc.rotation.y=shop.rotation.y;
        const badge=this.makeLabel(name);badge.name="merchant";badge.position.y=2.52;npc.add(badge);
        this.staff.push({service,npc,character});this.scene.add(npc);this.round(npc.position.x,npc.position.z,.42,npc,2.1);
      });
    }
    // Empty marked pads reserve future public facilities without imposing a closed town layout.
    for(const [i,[x,z]] of pads.entries()){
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
    const ordered=plotPositions();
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
      const {x,z,yaw}=signPose(plot);
      board.position.set(x,1.26,z);board.rotation.y=yaw;
      this.scene.add(board);
      this.block(board.position.x,board.position.z,1.52,.18,1.725);
      this.addRectSurface(board.position.x,board.position.z,.76,.09,1.725);
      board.userData.surface=this.surfaces.at(-1);
      board.userData.surface.yaw=yaw;
      board.userData.block=this.obstacles.at(-1);
      board.userData.block.yaw=yaw;
      board.userData.posts=signPosts(1).map(({width,height})=>this.addBox("plot-post",0,0,0,width,height,.14,"#845e44"));
      this.moveSign(plot,1);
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
        pineOuter.push(n===90&&s===1?[trees[1][0],trees[1][1]]:[n, s * 103]);
        broadOuter.push(n===90&&s===1?[trees[0][0],trees[0][1]]:[s<0&&n>=60?-110:s*103,n]);
      }
    }
    const clearOfCliffs = (x: number, z: number) => !(Math.abs(civicLocal(x,z).x)<14&&Math.abs(civicLocal(x,z).z-6)<14)&&!(z< -98&&Math.abs(x)<44)&&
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
          points=points.filter(([x,z])=>pads.every(([a,b])=>Math.hypot(x-a,z-b)>crown+4)&&[...this.facilities].every(([id,g])=>{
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
  readonly connection=new THREE.Group();
  readonly lots=new THREE.Group()
  syncLots(f:import("./family").Family){
    this.scene.add(this.lots);
    if(!this.connection.parent)this.scene.add(this.connection);
    for(let i=this.obstacles.length-1;i>=0;i--)if(this.obstacles[i].lot)this.obstacles.splice(i,1);
    syncLots(this.lots,this.plots,f,this.brickMeshes,b=>this.obstacles.push({...b,lot:true}),this.connection);
  }
  private moveSign(plot:Plot,scale:number,footprint?:Footprint){
    const board=this.plotSigns[plot.number-1],{x,z,yaw}=signPose(plot,footprint);
    board.position.set(x,1.26,z);board.rotation.y=yaw;board.scale.x=scale;
    Object.assign(board.userData.block,{x,z,yaw,w:.76*scale});
    Object.assign(board.userData.surface,{x,z,yaw,hx:.76*scale,hz:.09});
    signPosts(scale).forEach((post,i)=>{
      const mesh=board.userData.posts[i],offset=rotate(post.x,post.z,yaw);
      const px=x+offset.x,pz=z+offset.z;
      const rim=Math.abs(Math.max(Math.abs(px-plot.x),Math.abs(pz-plot.z))-7)<.23;
      const base=rim?.28:0;
      mesh.scale.y=(post.height-base)/post.height;
      mesh.position.set(px,(post.height+base)/2,pz);mesh.rotation.y=yaw;
    });
  }
  paintPlot(plot:Plot,name:string,tier=0,cells:number[]=[]){
    this.moveSign(plot,name?2:1,cells.length?houseFootprint(cells):undefined);
    const pad=this.plotMeshes.get(plot.id)!;
    if(pad.userData.owner===name&&pad.userData.tier===tier)return;
    pad.userData.tier=tier;
    pad.userData.owner=name;
    const board=this.plotSigns[plot.number-1];
    const face=lettering(name||String(plot.number),1.52,.93,["#785238","#505964","#302a41"][tier],tier===2?"#ffce71":"#fff6d7");
    const oldMat=board.material as THREE.MeshBasicMaterial;
    oldMat.map?.dispose();oldMat.dispose();
    board.material=(board.children[0] as THREE.Mesh).material=face.material;
    board.userData.text=board.children[0].userData.text=name||String(plot.number);face.geometry.dispose();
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


  private readonly homeRails=new THREE.Group();
  private gates:{node:THREE.Group;home:boolean;x:number;z:number;top:number}[]=[];
  flightOpenings(p:Point,active:boolean){
    for(const b of this.gates)b.node.visible=!(active&&Math.abs(p.y-b.top)<3&&Math.hypot(p.x-b.x,p.z-b.z)<2);
  }
  private guard(surface:Surface,home=false){
    const fixed=architecture();
    const spans=rails(surface,home?(x,z,y)=>this.bridgeAt(x,z,y):undefined);
    for(const b of spans){
      const node=b.gate?new THREE.Group():undefined;
      const {box,finish}=node?architecture():fixed;
      this.obstacles.push({...b,finished:home,node});
      const p=rotate(b.x-surface.x,b.z-surface.z,-b.yaw);
      const along=b.w>b.d,half=Math.max(b.w,b.d),n=Math.ceil(half*2/1.45);
      for(let i=0;i<=n;i++){
        const u=(half-.05)*(2*i/n-1);
        box("#674a36",p.x+(along?u:0),.435,p.z+(along?0:u),.1,.858,.1);
      }
      box("#c28b57",p.x,.916,p.z,b.w*2,.088,b.d*2);
      box("#886044",p.x,.43,p.z,b.w*2,.066,b.d*2);
      if(node){
        node.add(finish());node.rotation.y=b.yaw;node.position.set(surface.x,surface.top,surface.z);
        (home?this.homeRails:this.scene).add(node);
        this.gates.push({node,home,x:b.x,z:b.z,top:surface.top});
      }
    }
    const m=fixed.finish();m.name="roof-guard";m.rotation.y=surface.yaw??0;
    m.position.set(surface.x,surface.top,surface.z);
    (home?this.homeRails:this.scene).add(m);
  }
  private doorKey="";
  syncDoors(plots:(Plot & {top:number})[],own?:Plot){
    const key=doorKey(plots,own?.id)+JSON.stringify(this.obstacles.filter(v=>v.level===32));
    if(!this.homeRails.parent)this.scene.add(this.homeRails);
    if(this.doorKey===key)return;
    this.doorKey=key;
    this.gates=this.gates.filter(g=>!g.home);
    this.homeRails.traverse(m=>{if(m instanceof THREE.Mesh){m.geometry.dispose();m.material.dispose()}});
    this.homeRails.clear();
    for(let i=this.surfaces.length-1;i>=0;i--)if(this.surfaces[i].roof)this.surfaces.splice(i,1);

    for(let i=this.obstacles.length-1;i>=0;i--){
      if(this.obstacles[i].finished)this.obstacles.splice(i,1);
    }
    for(const plot of plots){
      const {solid,slab}=roofGeometry(plot);
      this.obstacles.push(solid);this.surfaces.push(slab);this.guard(slab,true);
      // syncLots owns neighbouring façades, including doors and roof trim.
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
    this.moveSign(plot,this.plotSigns[plot.number-1].scale.x,cells.length?houseFootprint(cells):undefined);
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
