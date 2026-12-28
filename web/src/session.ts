import type {Gender} from "./character";
import {regions, type Region} from "./regions";

export const providers=["kakao","naver","google","apple","email"] as const;
type Provider=typeof providers[number];
export interface AuthAdapter {
  current(): Promise<string|null>;
  signIn(provider:Provider): Promise<string>;
  signOut(): Promise<void>;
}

// Phase 1 has one simulated identity per provider in this browser.
// A Supabase adapter should return the authenticated user ID after its callback.
const prefix="ajit.phase1.";
const sessionKey=prefix+"session";
export const previewAuth: AuthAdapter={
  async current(){
    const id=localStorage.getItem(sessionKey);
    return providers.find(p=>p===id)??null;
  },
  async signIn(provider){
    localStorage.setItem(sessionKey,provider);
    return provider;
  },
  async signOut(){localStorage.removeItem(sessionKey)}
};

export type LocationState={x:number;y:number;z:number;yaw:number;facing:number};
export type Profile=Region & {wardrobe?:import("./wardrobe").Wardrobe;location?:LocationState;nickname:string;gender:Gender;xp:number};
type RecordState={profile?:Profile;pending?:Region};
const key=(id:string)=>prefix+"character."+id;
const valid=(r:Region)=>regions.get(r.province)?.includes(r.city);
const allowed=/^[가-힣a-zA-Z0-9]{2,8}$/;
export function readState(id:string):RecordState{
  try{
    const data=JSON.parse(localStorage.getItem(key(id))||"{}");
    const p=data.profile;
    if(p && valid(p) && typeof p.nickname==="string" && allowed.test(p.nickname) && ["male","female"].includes(p.gender)
      && Number.isSafeInteger(p.xp)&&p.xp>=0)return {profile:p};
    if(data.pending && valid(data.pending))return {pending:data.pending};
  }catch{ /* An invalid local record requires fresh setup. */ }
  return {};
}
export function saveState(id:string,state:RecordState){
  localStorage.setItem(key(id),JSON.stringify(state));
}
export function nicknameError(name:string,id:string){
  if(!allowed.test(name))return "한글, 영문, 숫자로 2~8자를 입력해 주세요.";
  if(/운영자|관리자|운영진|admin|시발|씨발|병신|개새끼/i.test(name))return "사용할 수 없는 닉네임이에요.";
  if(providers.some(p=>p!==id && readState(p).profile?.nickname.toLowerCase()===name.toLowerCase()))
    return "이미 사용 중인 닉네임이에요.";
  return "";
}
