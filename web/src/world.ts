import {attendant} from "./character";
import {slot} from "./slots";
import {goods,bricks} from "./economy";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Plot, ResourceKind } from "./types";

const WORLD_EDGE = 130;
const PLAZA_EDGE = 80;
const PLOT_SIZE = 14;
const BRICKS_PER_MATERIAL = 16_000;

export class AjitWorld {
  readonly plots: Plot[] = [];
  readonly miningNodes: THREE.Group[] = [];
  readonly fadeables: THREE.Mesh[] = [];
  readonly walls: THREE.Object3D[] = [];
  readonly plotMeshes = new Map<string, THREE.Mesh>();
  readonly playerPlotId = "PLOT-001";
  private readonly brickMeshes = new Map<ResourceKind, THREE.InstancedMesh>();
  private readonly brickCounts = new Map<ResourceKind, number>();
  private readonly brickRecords: Array<{ plotId: string; kind: ResourceKind; index: number; x: number; y: number; z: number }> = [];
  private readonly plotOrdinals = new Map<string, number>();

  private readonly obstacles: Array<{x:number;z:number;w:number;d:number;circle?:boolean;node?:THREE.Group}>=[];
  private block(x:number,z:number,w:number,d:number){this.obstacles.push({x,z,w:w/2,d:d/2})}
  private round(x:number,z:number,r:number,node?:THREE.Group){this.obstacles.push({x,z,w:r,d:r,circle:true,node})}

  slide(p:THREE.Vector3,dx:number,dz:number){
    const steps=Math.ceil(Math.hypot(dx,dz)/.1);
    for(let i=0;i<steps;i++){
      for(const axis of ["x","z"] as const){
        const value=p[axis];
        p[axis]=THREE.MathUtils.clamp(value+(axis==="x"?dx:dz)/steps,-105,105);
        for(const b of this.obstacles){
          if(b.node&&!b.node.visible)continue;
          const x=Math.abs(p.x-b.x),z=Math.abs(p.z-b.z);
          if(x>b.w+.34||z>b.d+.34)continue;
          if(b.circle && x*x+z*z>=(b.w+.34)**2)continue;
          p[axis]=value;break;
        }
      }
    }
  }

  constructor(readonly scene: THREE.Scene) {
    this.buildTerrain();
    this.buildRoadsAndPlaza();
    this.buildFacilities();
    this.buildPlots();
    this.buildTrees();
    this.buildMiningNodes();
    this.buildBrickBatches();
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
    grass.position.y = -0.13;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Faceted, overlapping hill masses form a 25–30 m outer mountain belt.
    const mountainMat = this.mat("#819b81");
    mountainMat.flatShading = true;
    const ridge = new THREE.IcosahedronGeometry(1, 1);
    const lanes: Array<{ side: "north" | "south" | "east" | "west"; offset: number }> = [];
    for (const offset of [-102, -68, -34, 0, 34, 68, 102]) lanes.push({ side: "north", offset }, { side: "south", offset }, { side: "east", offset }, { side: "west", offset });
    for (const { side, offset } of lanes) {
      // Leave a broad gap at each cardinal centre for a future regional gate road.
      if (Math.abs(offset) < 30) continue;
      const hill = new THREE.Mesh(ridge, mountainMat);
      hill.name = `outer-mountain-${side}-${offset}`;
      if (side === "north" || side === "south") {
        hill.position.set(offset, -3, side === "north" ? -117 : 117);
        hill.scale.set(24 + (Math.abs(offset) % 3) * 2, 23, 19);
      } else {
        hill.position.set(side === "west" ? -117 : 117, -3, offset);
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
        c.fillRect(-80-width/2,80-width/2,160+width,width);
        c.fillRect(-52-width/2,52-width/2,104+width,width);
        c.fillRect(-width/2,39,width,89);
        c.rotate(Math.PI/2);
      }
    }
    for(let i=0;i<4;i++){
      c.fillStyle="#fffbea";
      for(const edge of [52,80]){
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
      this.block(x,z,2,4);this.block(x,z+3,3,.9);this.round(x-sign*1.6,z,.13);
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

    this.block(centerX,centerZ-5.7,15,.35);
    this.block(centerX,centerZ-2.1,7.35,1.55);
    this.block(centerX,centerZ-4.95,14,1.4);
    for(const s of [-1,1]){
      this.block(centerX+s*7.3,centerZ,.35,11.4);
      this.block(centerX+s*4.91,centerZ+5.29,4.8,.3);
      this.block(centerX+s*3.19,centerZ+6.46,1.22,1.22);
    }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(15, 0.22, 12), this.mat("#ddd5c6"));
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    group.add(slab);

    // Open-front, roofless shop shell; the player sees all interior fixtures.
    const wallMat = this.mat("#f4e6cd");
    const back = new THREE.Mesh(new THREE.BoxGeometry(15, 2.4, 0.35), wallMat);
    back.position.set(0, 1.32, -5.7); back.castShadow = true; group.add(back); this.fadeables.push(back); this.walls.push(back);
    for (const x of [-7.3, 7.3]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 11.3), wallMat);
      side.position.set(x, 1.32, 0); side.castShadow = true; group.add(side); this.fadeables.push(side); this.walls.push(side);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.1, 10), this.mat("#7a5b43"));
      post.position.set(x, 1.6, 5.15); post.castShadow = true; group.add(post);
    }

    const counter = new THREE.Mesh(new THREE.BoxGeometry(7, 1.05, 1.35), this.mat(color));
    counter.position.set(0, 0.75, -2.1); counter.castShadow = true; group.add(counter); this.fadeables.push(counter); this.walls.push(counter);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.1, 0.16, 12.2), this.mat("#d3ddd2"));
    canopy.position.set(0, 3.2, 0); canopy.name = `${name}-removed-canopy-placeholder`; canopy.visible = false; group.add(canopy);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.26, 0.18), this.mat("#758d78"));
    trim.position.set(0, 2.62, -5.5); group.add(trim);
    const labelSprite = this.makeLabel(label);
    labelSprite.position.set(0, 3.38, -5.55);
    group.add(labelSprite);

    const fixture = (sx: number, sy: number, sz: number, x: number, y: number, z: number, tint: string) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), this.mat(tint));
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    };
    // Cream plaster, timber frames, display shelves and a metal safe.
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
      glass.position.set(side*4.91,1.51,5.29); group.add(glass);
      fixture(4.7,.46,.24,side*4.91,.43,5.29,wood);
      fixture(4.7,.17,.24,side*4.91,2.81,5.29,wood);
      for(const x of [2.59,4.9,7.21]) fixture(.105,2.68,.14,side*x,1.5,5.29,wood);
      fixture(4.8,.14,1.45,side*4.91,2.99,5.39,"#f7e7c3");
      for(let i=0;i<6;i++)fixture(.36,.045,1.46,side*(2.8+i*.8),3.08,5.39,wood);
      fixture(1.22,.82,1.22,side*3.19,.54,6.46,"#ce8354");
      for(let j=0;j<4;j++){
        const leaf=new THREE.Mesh(new THREE.SphereGeometry(.52,12,9),this.mat(j%2?"#629435":"#90b741"));
        leaf.position.set(side*3.19+Math.cos(j*1.6)*.26,1.19+j*.11,6.46+Math.sin(j*1.6)*.23);group.add(leaf);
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
    // Keep staff outside the replaceable building group.
    this.addBox("staff-step",centerX,.44,centerZ-3.46,1.05,.44,1.1,"#846b50");
    this.block(centerX,centerZ-3.46,1.05,1.1);
    void attendant(centerX<0).then(npc=>{
      npc.position.set(centerX,.66,centerZ-3.46);
      this.scene.add(npc);
    });
    void slot(centerX<0?"shop_tools":"bank_plaza").then(model=>{
      if(!model)return;
      const previous=new Set<THREE.Mesh>();
      group.traverse(o=>{if(o instanceof THREE.Mesh)previous.add(o)});
      for(let i=this.fadeables.length-1;i>=0;i--)if(previous.has(this.fadeables[i]))this.fadeables.splice(i,1);
      group.clear().add(model,labelSprite);
      model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;this.fadeables.push(o)}});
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

  private buildFacilities(): void {
    this.addFacility("resource-shop-open", -22, 12, "#ad8968", "상점");
    this.addFacility("plaza-bank-open", 22, 12, "#779186", "은행");
    // Empty marked pads reserve future public facilities without imposing a closed town layout.
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const x = Math.cos(angle) * 31;
      const z = Math.sin(angle) * 31 - 2;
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
    positions.forEach((position, index) => {
      const id = `PLOT-${String(index + 1).padStart(3, "0")}`;
      const plot: Plot = { id, plotGroupId: id, x: position.x, z: position.z, ownerId: index === 0 ? "local-player" : null };
      this.plots.push(plot);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(PLOT_SIZE, 0.15, PLOT_SIZE), this.mat(index === 0 ? "#e9b873" : "#c59e6c"));
      pad.name = `plot-pad-${id}`;
      pad.position.set(plot.x, 0.055, plot.z);
      pad.receiveShadow = true;
      this.scene.add(pad);
      this.plotMeshes.set(id, pad);

      const borderGeo = new THREE.BoxGeometry(0.22, 0.2, PLOT_SIZE + 0.2);
      const borderMat = this.mat(index === 0 ? "#6c8a70" : "#e1d2b9");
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
      const post = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), this.mat(index === 0 ? "#f0c783" : "#bdc3a8"));
      post.position.set(plot.x - 6.25, 0.48, plot.z - 6.25);
      this.scene.add(post);
    });
  }

  private buildTrees(): void {
    // Original CC0 glTF trees, instanced to keep draw calls low.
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
    for(const file of ["tree_default","tree_pineRoundC"]){
      const pine=file.includes("pine");
      void slot(pine?"tree_pine":"tree_broadleaf",file).then(scene=>{
        if(!scene)return;
        scene.updateMatrixWorld(true);
        const points:number[][]=[];
        for(const s of [-1,1]){
          for(let n=-96;n<=96;n+=6)if(Math.abs(n)>9)points.push([n,s*(pine?104:101)],[s*(pine?104:101),n]);
          for(const z of [-35,-23,-8,6,19,29,36])points.push([s*(pine?37:33),z]);
          for(const x of [-29,-20,-11,11,20,29])points.push([x,s*(pine?38:34)]);
          if(!pine)for(const x of [-31.5,-12.5,12.5,31.5])points.push([x,12+s*4]);
        }
        for(const [x,z] of points)this.round(x,z,.48);
        scene.traverse(part=>{
          if(!(part instanceof THREE.Mesh))return;
          if(scene.userData.original && part.material.metalness>.65){part.material.metalness=0;part.material.color.multiply(new THREE.Color("#9bb860"))}
          const batch=new THREE.InstancedMesh(part.geometry,part.material,points.length);
          const d=new THREE.Object3D();
          points.forEach(([x,z],i)=>{
            d.position.set(x,0,z);d.scale.setScalar(scene.userData.original?(pine?4:2.45)+i%4*.4:1+i%4*.08);d.rotation.y=i*1.7;d.updateMatrix();
            batch.setMatrixAt(i,d.matrix.clone().multiply(part.matrixWorld));
          });
          batch.castShadow=true; this.scene.add(batch);
        });
      });
    }
  }

  private buildMiningNodes(): void {
    // Node origins sit on the inward face, not at the buried centre of the cliff.
    const stone=new THREE.IcosahedronGeometry(1,1);
    const materials=["#807368","#9b8b78","#736c62"].map(color=>new THREE.MeshStandardMaterial({color,flatShading:true}));
    const outcrop=(x:number,z:number)=>{
      const face=new THREE.Group();
      face.name="cliff-"+this.miningNodes.length;
      face.position.set(x,0,z);
      const eastWest=Math.abs(x)>Math.abs(z);
      face.rotation.y=eastWest?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0;
      for(let i=-1;i<=1;i++){
        const slab=new THREE.Mesh(stone,materials[i+1]);
        slab.scale.set(1.69,i===0?5.7:4.2,6.3);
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
      this.block(eastWest?Math.sign(x)*100:x,eastWest?z:Math.sign(z)*100,eastWest?12:7.4,eastWest?7.4:12);
    };
    for(const side of [-1,1]){
      for(const n of [-81,-45,-27,27,45,81])outcrop(94*side,n);
      for(const n of [-81,-54,-36,-18,18,36,54,81])outcrop(n,94*side);
    }
  }

  private buildBrickBatches(): void {
    const outline=new THREE.Shape();
    outline.moveTo(-.38,-.19);outline.lineTo(.38,-.19);outline.lineTo(.38,.19);outline.lineTo(-.38,.19);outline.closePath();
    const extrude=()=>new THREE.ExtrudeGeometry(outline,{depth:.34,bevelEnabled:false,curveSegments:10}).rotateX(-Math.PI/2).center();
    const solid=extrude();
    for(const x of [-.24,0,.24]){
      const hole=new THREE.Path();hole.absarc(x,0,.079,0,Math.PI*2,true);outline.holes.push(hole);
    }
    const clay=extrude();
    for (const kind of bricks) {
      const geometry=["brick","ochre","blue"].includes(kind)?clay:solid;
      const material=new THREE.MeshPhysicalMaterial({color:goods[kind][2],roughness:.83});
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
      this.brickCounts.set(kind, 0);
    }
  }

  getOwnPlot(): Plot {
    return this.plots[0];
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
    this.dust.visible=t<1;if(t>=1)return;
    const d=new THREE.Object3D();
    for(let i=0;i<18;i++){
      const a=i*2.4,r=.65+t*(1+i%4*.3);
      d.position.set(Math.cos(a)*r,.85+t*(4+i%3)-6*t*t,Math.sin(a)*r);
      d.scale.setScalar(1-t);d.updateMatrix();this.dust.setMatrixAt(i,d.matrix);
    }
    this.dust.instanceMatrix.needsUpdate=true;
  }
  lastBrick(){return this.brickRecords.at(-1)?.kind}

  placeBrick(kind: ResourceKind, plot = this.getOwnPlot()): boolean {
    const mesh = this.brickMeshes.get(kind)!;
    const index = this.brickCounts.get(kind)!;
    if (index >= BRICKS_PER_MATERIAL) return false;
    const ordinal = this.plotOrdinals.get(plot.id) ?? 0;
    const columns = 16;
    const row = Math.floor(ordinal / columns);
    const column = ordinal % columns;
    const x = plot.x - 6.1 + column * 0.77+(row%2)*.385;
    const y = 0.32 + row * 0.35;
    const z = plot.z - 4.7;
    const dummy = new THREE.Object3D();
    dummy.position.set(x, y, z);
    mesh.boundingSphere=null;
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.count = index + 1;
    mesh.instanceMatrix.needsUpdate = true;
    this.brickCounts.set(kind, index + 1);
    this.plotOrdinals.set(plot.id, ordinal + 1);
    this.brickRecords.push({ plotId: plot.id, kind, index, x, y, z });
    return true;
  }

  removeBrick(plot = this.getOwnPlot()): ResourceKind | null {
    let recordIndex = -1;
    for (let i = this.brickRecords.length - 1; i >= 0; i--) {
      if (this.brickRecords[i].plotId === plot.id) { recordIndex = i; break; }
    }
    if (recordIndex < 0) return null;
    const [record] = this.brickRecords.splice(recordIndex, 1);
    const mesh = this.brickMeshes.get(record.kind)!;
    const empty = new THREE.Matrix4().makeScale(0, 0, 0);
    mesh.setMatrixAt(record.index, empty);
    mesh.instanceMatrix.needsUpdate = true;
    this.plotOrdinals.set(plot.id, Math.max(0, (this.plotOrdinals.get(plot.id) ?? 1) - 1));
    return record.kind;
  }

  replaceBrick(kind: ResourceKind, plot = this.getOwnPlot()): ResourceKind | null {
    const record = [...this.brickRecords].reverse().find((brick) => brick.plotId === plot.id);
    if (!record) return null;
    if (record.kind === kind) return kind;
    const targetMesh = this.brickMeshes.get(kind)!;
    const targetIndex = this.brickCounts.get(kind)!;
    if (targetIndex >= BRICKS_PER_MATERIAL) return null;
    const sourceMesh = this.brickMeshes.get(record.kind)!;
    sourceMesh.setMatrixAt(record.index, new THREE.Matrix4().makeScale(0, 0, 0));
    sourceMesh.instanceMatrix.needsUpdate = true;
    const dummy = new THREE.Object3D();
    dummy.position.set(record.x, record.y, record.z); dummy.updateMatrix();
    targetMesh.setMatrixAt(targetIndex, dummy.matrix); targetMesh.count = targetIndex + 1;
    targetMesh.instanceMatrix.needsUpdate = true;
    this.brickCounts.set(kind, targetIndex + 1);
    const old=record.kind;
    targetMesh.boundingSphere=null;
    record.kind = kind; record.index = targetIndex;
    return old;
  }
}
