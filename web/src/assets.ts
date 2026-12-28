import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

declare const AVAILABLE_MODELS: string[];

const cache = new Map<string, Promise<THREE.Group | null>>();
const MAX_TEXTURE = 1024;

export function hasAsset(name: string): boolean {
  return AVAILABLE_MODELS.includes(name + ".glb");
}

function shrink(texture: THREE.Texture | null): void {
  if (!texture) return;
  const image = texture.image as { width?: number; height?: number } | undefined;
  const w = image?.width ?? 0;
  const h = image?.height ?? 0;
  if (!w || !h || (w <= MAX_TEXTURE && h <= MAX_TEXTURE)) return;
  const ratio = MAX_TEXTURE / Math.max(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
}

/** Load a shared GLB from public/assets (cached). Returns null when missing or broken so callers keep their procedural fallback. */
export function loadModel(name: string): Promise<THREE.Group | null> {
  if (!hasAsset(name)) return Promise.resolve(null);
  let entry = cache.get(name);
  if (!entry) {
    const url = new URL("assets/" + name + ".glb", document.baseURI).href;
    entry = new GLTFLoader().loadAsync(url).then(({scene}) => {
      const shrunk = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!(material instanceof THREE.MeshStandardMaterial)) continue;
          for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"] as const) {
            const texture = material[key];
            if (texture && !shrunk.has(texture)) {
              shrunk.add(texture);
              shrink(texture);
            }
          }
          if (material.map) material.map.anisotropy = 4;
          material.envMapIntensity = 1;
        }
      });
      return scene;
    }).catch((error) => {
      console.warn("GLB 로드 실패 · 기본 모델 사용", name, error);
      return null;
    });
    cache.set(name, entry);
  }
  return entry;
}
