import type * as THREE from "three";

export type ResourceKind = "stone" | "brick" | "granite" | "marble";

export interface ResourceStack {
  kind: ResourceKind;
  amount: number;
}

export interface Plot {
  id: string;
  plotGroupId: string;
  x: number;
  z: number;
  ownerId: string | null;
}

export interface MiningNode {
  id: string;
  position: { x: number; y: number; z: number };
  mesh: THREE.Object3D;
  availableAt: number;
}

export interface GameSnapshot {
  level: number;
  xp: number;
  coins: number;
  backpack: ResourceStack[];
  bank: ResourceStack[];
  activeTool: string;
}
