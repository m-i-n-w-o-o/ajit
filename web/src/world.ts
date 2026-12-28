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
    this.scene.background = new THREE.Color("#d7e9e4");
    this.scene.fog = new THREE.Fog("#d7e9e4", 185, 410);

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
        hill.position.set(offset, 15, side === "north" ? -117 : 117);
        hill.scale.set(24 + (Math.abs(offset) % 3) * 2, 23, 28);
      } else {
        hill.position.set(side === "west" ? -117 : 117, 15, offset);
        hill.scale.set(28, 23, 24 + (Math.abs(offset) % 3) * 2);
      }
      hill.castShadow = true;
      hill.receiveShadow = true;
      this.scene.add(hill);
      this.fadeables.push(hill);
      this.walls.push(hill);
    }

    const boundary = new THREE.Mesh(new THREE.BoxGeometry(260, 0.45, 260), new THREE.MeshBasicMaterial({ visible: false }));
    boundary.name = "world-bounds-visual-only";
    boundary.position.y = -0.5;
    this.scene.add(boundary);
  }

  private buildRoadsAndPlaza(): void {
    const asphalt = this.mat("#6f7978");
    const walk = this.surface("paving");
    const stone = this.mat("#c7c2b5");

    // Two loop roads leave generous access lanes around the protected centre.
    this.addBox("road-north", 0, 0.01, -52, 210, 0.04, 7, "#5c6766");
    this.addBox("road-south", 0, 0.01, 52, 210, 0.04, 7, "#5c6766");
    for (const x of [-52, 52]) for (const [z, length] of [[0, 97], [-79.25, 47.5], [79.25, 47.5]]) {
      this.addBox("road-vertical", x, 0.01, z, 7, 0.04, length, "#505c60");
    }

    // Paving sits 0.04 m above the grass to keep overlapping surfaces apart.
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA_EDGE, PLAZA_EDGE), walk);
    plaza.name = "protected-central-plaza-80m";
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.04;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const landmark = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), stone);
    landmark.name = "reserved-landmark-pad-24m";
    landmark.rotation.x = -Math.PI / 2;
    landmark.position.set(0, 0.08, 0);
    landmark.receiveShadow = true;
    this.scene.add(landmark);
    this.addBox("landmark-edge-n", 0, 0.12, -12, 24, 0.12, 0.22, "#a9a397");
    this.addBox("landmark-edge-s", 0, 0.12, 12, 24, 0.12, 0.22, "#a9a397");
    this.addBox("landmark-edge-e", 12, 0.12, 0, 0.22, 0.12, 24, "#a9a397");
    this.addBox("landmark-edge-w", -12, 0.12, 0, 0.22, 0.12, 24, "#a9a397");

    // Small entrance roads and white zebra marks.
    this.addBox("entry-road-n", 0, 0.015, -46, 10, 0.04, 5, "#505c60");
    this.addBox("entry-road-s", 0, 0.015, 46, 10, 0.04, 5, "#505c60");
    this.addBox("entry-road-e", 46, 0.015, 0, 5, 0.04, 10, "#505c60");
    this.addBox("entry-road-w", -46, 0.015, 0, 5, 0.04, 10, "#505c60");
    const stripeGeo = new THREE.BoxGeometry(0.65, 0.035, 0.11);
    const stripe = new THREE.InstancedMesh(stripeGeo, this.mat("#f4f1e7"), 48);
    stripe.name = "crosswalk-stripes";
    let i = 0;
    const dummy = new THREE.Object3D();
    for (const z of [-42.9, 42.9]) for (let x = -4.2; x <= 4.21; x += 1.2) {
      dummy.position.set(x, 0.056, z);
      dummy.updateMatrix(); stripe.setMatrixAt(i++, dummy.matrix);
    }
    for (const x of [-42.9, 42.9]) for (let z = -4.2; z <= 4.21; z += 1.2) {
      dummy.position.set(x, 0.056, z); dummy.rotation.y = Math.PI / 2;
      dummy.updateMatrix(); stripe.setMatrixAt(i++, dummy.matrix);
    }
    stripe.count = i;
    stripe.instanceMatrix.needsUpdate = true;
    stripe.receiveShadow = true;
    this.scene.add(stripe);

    const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.018, 0.13), this.mat("#eee9d8"), 160);
    let dashCount = 0;
    for (const edge of [-52, 52]) for (let n = -101; n <= 101; n += 4) {
      if (Math.abs(Math.abs(n) - 52) < 8 || Math.abs(n) < 7) continue;
      for (const vertical of [false, true]) {
        dummy.position.set(vertical ? edge : n, 0.05, vertical ? n : edge);
        dummy.rotation.y = vertical ? Math.PI / 2 : 0;
        dummy.updateMatrix(); dashes.setMatrixAt(dashCount++, dummy.matrix);
      }
    }
    dashes.count = dashCount; dashes.instanceMatrix.needsUpdate = true; this.scene.add(dashes);

    // Sidewalk around the plaza, slightly above the road surface.
    this.addBox("walkway-north", 0, 0.045, -43, 80, 0.04, 1.4, "#c8c4b9");
    this.addBox("walkway-south", 0, 0.045, 43, 80, 0.04, 1.4, "#c8c4b9");
    this.addBox("walkway-east", 43, 0.045, 0, 1.4, 0.04, 80, "#c8c4b9");
    this.addBox("walkway-west", -43, 0.045, 0, 1.4, 0.04, 80, "#c8c4b9");

    // A subtle road edge line uses polygonOffset instead of a coplanar duplicate.
    asphalt.polygonOffset = true;
    asphalt.polygonOffsetFactor = -1;
    asphalt.polygonOffsetUnits = -1;
  }

  private addFacility(name: string, centerX: number, centerZ: number, color: string, label: string): void {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(centerX, 0, centerZ);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(15, 0.22, 12), this.mat("#ddd5c6"));
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    group.add(slab);

    // Open-front, roofless shop shell; the player sees all interior fixtures.
    const wallMat = this.mat("#b6aa97");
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
    labelSprite.position.set(0, 2.05, 5.96);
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

    // Shelves and resource props.
    for (let n = 0; n < 5; n++) {
      const item = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), this.mat(["#aa8060", "#90a889", "#d3b569", "#8899a8", "#b98c78"][n]));
      item.position.set(-4.8 + n * 2.4, 1.45, -4.3); item.castShadow = true; group.add(item);
    }
    this.scene.add(group);
  }

  private makeLabel(text: string): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.width = 512; canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#3d514a"; ctx.beginPath(); ctx.roundRect(16, 16, 480, 128, 34); ctx.fill();
    ctx.font = "bold 58px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fffdf3";
    ctx.fillText(text, 256, 82);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(7, 2.2, 1);
    return sprite;
  }

  private buildFacilities(): void {
    this.addFacility("resource-shop-open", -22, 12, "#ad8968", "도구·자원 상점");
    this.addFacility("plaza-bank-open", 22, 12, "#779186", "광장 은행");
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
    const slots: Array<{ x: number; z: number }> = [];
    for (let ring = 0; ring < 4 && slots.length < 50; ring++) {
      const edge = 62 + ring * 18;
      for (let along = -edge; along <= edge && slots.length < 50; along += 18) {
        slots.push({ x: along, z: -edge }, { x: along, z: edge });
        if (slots.length < 50) slots.push({ x: -edge, z: along }, { x: edge, z: along });
      }
    }
    const unique = new Map<string, { x: number; z: number }>();
    for (const p of slots) unique.set(`${p.x}:${p.z}`, p);
    const cardinals = [{ x: 0, z: 62 }, { x: -62, z: 0 }, { x: 62, z: 0 }, { x: 0, z: -62 }];
    const remaining = [...unique.values()].filter((p) => !cardinals.some((cardinal) => cardinal.x === p.x && cardinal.z === p.z));
    const positions = [...cardinals, ...remaining].slice(0, 50);

    positions.forEach((position, index) => {
      const id = `PLOT-${String(index + 1).padStart(3, "0")}`;
      const plot: Plot = { id, plotGroupId: id, x: position.x, z: position.z, ownerId: index === 0 ? "local-player" : null };
      this.plots.push(plot);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(PLOT_SIZE, 0.15, PLOT_SIZE), this.mat(index === 0 ? "#9ab78e" : "#aab79d"));
      pad.name = `plot-pad-${id}`;
      pad.position.set(plot.x, 0.055, plot.z);
      pad.receiveShadow = true;
      this.scene.add(pad);
      this.plotMeshes.set(id, pad);

      const borderGeo = new THREE.BoxGeometry(0.22, 0.2, PLOT_SIZE + 0.2);
      const borderMat = this.mat(index === 0 ? "#6c8a70" : "#84947e");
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
    new GLTFLoader().load(`${new URL('../', import.meta.url).pathname}assets/ajit-spruce.glb`, (asset) => {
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
    const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.35, 3.2, 7);
    const crownGeometry = new THREE.IcosahedronGeometry(2.2, 1);
    const trunkMaterial = this.mat("#806047");
    const crownMaterials = [this.mat("#72977b"), this.mat("#8aab87"), this.mat("#9bb38b")];
    const places: Array<[number, number]> = [];
    for (const x of [-34, -28, 28, 34]) for (const z of [-34, -24, 0, 24, 34]) places.push([x, z]);
    for (const [x, z] of places) {
      if ((Math.abs(x) < 24 && Math.abs(z) < 20) || (Math.abs(x) < 16 && Math.abs(z) < 30)) continue;
      const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
      trunk.position.set(x, 1.65, z); trunk.castShadow = true; this.scene.add(trunk);
      const crown = new THREE.Mesh(crownGeometry, crownMaterials[(Math.abs(x + z) / 2) % crownMaterials.length]);
      crown.position.set(x, 4.15, z); crown.scale.set(1, 1.1, 1); crown.castShadow = true; crown.receiveShadow = true; this.scene.add(crown);
    }
  }

  private buildMiningNodes(): void {
    const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
    const rockMaterial = this.mat("#9a9b91"); rockMaterial.flatShading = true;
    const positions: Array<[number, number, number]> = [];
    for (const z of [-116, -101, -86, 86, 101, 116]) {
      if (Math.abs(z) < 82) continue;
      for (const x of [-92, -62, 62, 92]) positions.push([x, 0.9, z]);
    }
    for (const x of [-116, -101, -86, 86, 101, 116]) {
      for (const z of [-62, -32, 32, 62]) positions.push([x, 0.9, z]);
    }
    positions.slice(0, 32).forEach(([x, y, z], index) => {
      const group = new THREE.Group();
      group.name = `mining-node-${index + 1}`;
      group.position.set(x, 0, z);
      for (let n = 0; n < 3; n++) {
        const rock = new THREE.Mesh(rockGeometry, rockMaterial);
        rock.position.set((n - 1) * 0.72, y * (n === 1 ? 1.15 : 0.74), (n % 2) * 0.25);
        rock.scale.set(0.72 + (n % 2) * 0.2, 0.72 + ((n + 1) % 2) * 0.2, 0.78);
        rock.rotation.set(n * 0.17, n * 0.6, n * 0.11);
        rock.castShadow = true; rock.receiveShadow = true; group.add(rock);
      }
      this.scene.add(group);
      this.miningNodes.push(group);
    });
  }

  private buildBrickBatches(): void {
    const colors: Record<ResourceKind, number> = {
      stone: 0xa9aaa0,
      brick: 0xb86d55,
      granite: 0x777b7a,
      marble: 0xe4dfcf,
    };
    const geometry = new THREE.BoxGeometry(0.76, 0.34, 0.38);
    for (const kind of Object.keys(colors) as ResourceKind[]) {
      const material = this.mat(colors[kind]);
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

  hideMiningNode(node: THREE.Group): void {
    node.visible = false;
    window.setTimeout(() => { node.visible = true; }, 4500);
  }

  placeBrick(kind: ResourceKind, plot = this.getOwnPlot()): boolean {
    const mesh = this.brickMeshes.get(kind)!;
    const index = this.brickCounts.get(kind)!;
    if (index >= BRICKS_PER_MATERIAL) return false;
    const ordinal = this.plotOrdinals.get(plot.id) ?? 0;
    const columns = 16;
    const row = Math.floor(ordinal / columns);
    const column = ordinal % columns;
    const x = plot.x - 6.1 + column * 0.77;
    const y = 0.32 + row * 0.35;
    const z = plot.z - 4.7;
    const dummy = new THREE.Object3D();
    dummy.position.set(x, y, z);
    dummy.rotation.y = (row % 2) * Math.PI / 2;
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
    record.kind = kind; record.index = targetIndex;
    return kind;
  }
}
