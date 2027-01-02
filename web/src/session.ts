import {invalidName} from "./beta";
import {districtCode,routeProfile} from "./servers";
import type {ResourceStack} from "./types";
import type {FamilyState} from "./family";
import {kinds} from "./economy";
import type {Gender} from "./character";
import {regions, type Region} from "./regions";

export const providers=["kakao","naver","google","apple","email"] as const;
export type Provider=typeof providers[number];
export interface AuthAdapter {
  current(): Promise<string|null>;
  signIn(provider:Provider,email?:string,password?:string): Promise<string>;
  signOut(): Promise<void>;
}

// The offline identity never inherits a cached Supabase user or their role.
const prefix="ajit.phase1.";
const sessionKey=prefix+"session";
export const previewAuth: AuthAdapter={
  async current(){
    const id=localStorage.getItem(sessionKey);
    return id==="preview"?id:null;
  },
  async signIn(){
    localStorage.setItem(sessionKey,"preview");return "preview";
  },
  async signOut(){localStorage.removeItem(sessionKey)}
};

export type LocationState={x:number;y:number;z:number;yaw:number;facing:number};
export type Progress={
  skinTickets?:number;licenseAt?:number;hasMotorcycleLicense?:boolean;nameChanges?:number;familyIdentity?:string;pendingMine?:string;
  mining?:{node:string;strikes:number;elapsed:number;impact:number|null;blows:number;pushLimit:number;tied:boolean};
  wardrobe?:import("./wardrobe").Wardrobe; location?:LocationState;
  collection?:import("./market").Collection;
  savings?:import("./localFinance").Ledger;
  ruby?:number;bag?:import("./bag").Bag;ropes?:number;ropeWear?:number;furnishings?:number[];starterBricks?:boolean; money?:number; pack?:ResourceStack[]; bank?:ResourceStack[]; expansions?:number;
  tool?:string; family?:FamilyState; xp:number;
};
export type Profile=Region & Progress & {homeDistrictCode?:string; serverId?:string;nickname:string;gender:Gender};
type RecordState={profile?:Profile;pending?:Region};
type Archive={active?:string;pending?:Region;playerProgressByRegion:Record<string,Profile>};
const key=(id:string)=>prefix+"character."+id;
export const regionCode=districtCode;
const valid=(r:Region)=>regions.get(r.province)?.includes(r.city);
const allowed=/^[가-힣a-zA-Z0-9]{2,8}$/;
const positive=(n:number)=>Number.isSafeInteger(n)&&n>=0;
function playable(p:Profile){
  return p&&valid(p)&&typeof p.nickname==="string"&&allowed.test(p.nickname)
    &&["male","female"].includes(p.gender)&&positive(p.xp)
    &&positive(p.money??0)&&positive(p.expansions??0)
    &&[p.pack,p.bank].every(list=>list===undefined||Array.isArray(list)&&list.every(
      item=>kinds.includes(item.kind)&&positive(item.amount)))
    &&(!p.family||typeof p.family.wall==="string"&&/^[0-5]*$/.test(p.family.wall)
      &&(!p.family.cells||p.family.cells.length===p.family.wall.length));
}
function decode(raw:string|null):Archive|undefined{
  if(!raw)return;
  try{
    const data=JSON.parse(raw);
    // Read the single-character format without changing its original slot.
    if(playable(data.profile)){
      const code=regionCode(data.profile);
      return {active:code,playerProgressByRegion:{[code]:data.profile}};
    }
    if(data.pending&&valid(data.pending))return {...data,playerProgressByRegion:data.playerProgressByRegion??{}};
    if(data.active&&playable(data.playerProgressByRegion[data.active])
      &&Object.values<Profile>(data.playerProgressByRegion).every(playable))return data;
  }catch{/* Fall through to the previous known-good record. */}
}
function archive(id:string){
  const k=key(id);
  return decode(localStorage.getItem(k))??decode(localStorage.getItem(k+".backup"))??{playerProgressByRegion:{}};
}
export function readState(id:string):RecordState{
  const a:Archive=archive(id);
  return {profile:a.active?a.playerProgressByRegion[a.active]:undefined,pending:a.pending};
}
export function savedRegion(id:string,r:Region){
  return archive(id).playerProgressByRegion[regionCode(r)];
}
export function saveState(id:string,state:RecordState){
  const k=key(id),previous=localStorage.getItem(k);
  const a:Archive=archive(id);
  a.pending=state.pending;
  a.active=state.profile?regionCode(state.profile):undefined;
  if(a.active&&state.profile){
    const plan=routeProfile(state.profile);
    // Keep the previous server until Family has moved the plot lease.
    a.playerProgressByRegion[a.active]={...plan.profile,serverId:state.profile.serverId??plan.to};
  }
  const next=JSON.stringify(a);
  if(next===previous)return;
  if(!decode(next))throw Error("잘못된 저장 상태");
  // One atomic replacement includes inventory, balances, buildings and location.
  // Never rotate a damaged primary over the last valid snapshot.
  if(previous&&decode(previous))localStorage.setItem(k+".backup",previous);
  localStorage.setItem(k,next);
}
export function nicknameError(name:string,id:string,admin=false){
  const invalid=invalidName(name,admin);
  if(invalid)return invalid;
  if(id==="preview"&&providers.some(p=>readState(p).profile?.nickname.toLowerCase()===name.toLowerCase()))
    return "이미 사용 중인 닉네임이에요.";
  return "";
}
