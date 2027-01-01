import type * as THREE from "three";

export type ResourceKind = import("./economy").Kind;

export interface ResourceStack {
  kind: ResourceKind;
  amount: number;
}

export interface Plot {
  id: string;
  plotGroupId: string;
  number:number;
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
  ruby:number;bag:import("./bag").Bag;ropes:number;renamePass:boolean;skinTickets?:number;ticket?:boolean;
  boxes:number[];plot:string;progress:string;packSize:number;
  level: number;
  xp: number;
  money: number;
  backpack: ResourceStack[];
  bank: ResourceStack[];
  capacity:number;
  wardrobe:import("./wardrobe").Wardrobe;
  equipped:boolean[];
  activeTool: string;
}
