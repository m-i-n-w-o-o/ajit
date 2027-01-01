import {readBag} from "./bag";
import {CapabilityGate,permissions,type Feature} from "./compatibility";
import {Capacitor} from "@capacitor/core";
import {App} from "@capacitor/app";
import {Browser} from "@capacitor/browser";
import {cancelled,iosReturn,oauthReturn,naverAvailable} from "./oauth";
import {createClient,type Provider as OAuthProvider} from "@supabase/supabase-js";
import {channel} from "./beta";
import type {AuthAdapter,Provider,Profile} from "./session";
import {previewAuth,readState} from "./session";
import {wardrobe,configureRole} from "./wardrobe";
const endpoint="https://oxgqdzzwwjbybburqxkf.supabase.co";
const key="sb_publishable_dK7LB2Z-Ym7NAK6aEgBmXw_mTPIUEDa";
const request:typeof fetch=(url,init)=>fetch(url,{...init,signal:init?.signal??AbortSignal.timeout(10000)});
const ios=Capacitor.getPlatform()==="ios";
export const db=createClient(endpoint,key,{global:{fetch:request},auth:{flowType:"pkce",detectSessionInUrl:!ios}});
export const remote={hidden:false,family:"",ready:false,id:"",admin:false,providers:{} as Record<string,boolean>,get active(){return !!this.id&&this.ready}};
let pendingError="";
export function loginMessage(){const text=pendingError;pendingError="";return text}
function notify(text:string){
  pendingError=text;
  window.dispatchEvent(new Event("ajit:login-error"));
}
const exchange=oauthReturn(async code=>{
  const {data,error}=await db.auth.exchangeCodeForSession(code);
  return !!data.session&&!error;
});
let browsing=false;
const pendingKey="ajit.oauth.pending";
async function returned({url}:{url:string}){
  if(!localStorage.getItem(pendingKey))return;
  const status=await exchange(url);
  if(!status)return;
  browsing=false;localStorage.removeItem(pendingKey);
  await Browser.close().catch(()=>{});
  if(status==="ok")location.reload();
  else notify(status);
}
async function listen(){
  await App.addListener("appUrlOpen",returned);
  await Browser.addListener("browserFinished",()=>{
    if(browsing){browsing=false;notify(cancelled)}
  });
  const launch=await App.getLaunchUrl();
  if(launch)await returned(launch);
}
const gate=new CapabilityGate();
export const available=(feature:Feature)=>!remote.active||gate.allowed.has(feature);
let revision=0;
export let reportedVersion:number|null=null;
export async function refreshContract(){
  const run=++revision;
  const [legacy,contract]=await Promise.all([db.rpc("beta_ready"),db.rpc("ajit_capabilities")]);
  if(run!==revision)return;
  reportedVersion=!contract.error&&Number.isInteger(contract.data?.contract_version)?contract.data.contract_version:null;
  gate.allowed=permissions(contract.error?null:contract.data,legacy.data===true);
}
document.addEventListener("visibilitychange",()=>{
  if(remote.active&&!document.hidden)void refreshContract();
});
async function onlineIdentity(id:string){
  gate.allowed.clear();
  await refreshContract();
  remote.ready=gate.allowed.has("profile");
  if(!remote.ready)throw Error("인증되었어요. 마을 서버 준비 중에는 로컬 미리보기를 이용해 주세요.");
  console.info("아지트 온라인");return remember(id);
}
const back=location.origin+location.pathname;
const expiry="다시 로그인해 주세요.";
export async function rpc(name:string,args:Record<string,unknown>={}){
  if(!remote.active)throw Error(expiry);
  const {data,error}=await gate.send(name,args,()=>db.rpc(name,args));
  if(error)throw Error(error.code==="23505"?"이미 사용 중인 닉네임이에요.":error.code==="P0001"?error.message:"서버에 저장하지 못했어요. 다시 시도해 주세요.");
  return data;
}
const remember=(id:string)=>{
  remote.id=id;localStorage.setItem("ajit.phase1.session",id);return id;
};
export const auth:AuthAdapter={
  async current(){
    if(ios)await listen();
    else if(new URLSearchParams(location.search).has("error")||location.hash.includes("error="))notify(cancelled);
    remote.providers={};
    try{
      const settings=await request(endpoint+"/auth/v1/settings",{headers:{apikey:key},signal:AbortSignal.timeout(4200)});
      if(settings.ok)remote.providers=(await settings.json()).external??{};
    }catch{/* Offline preview remains available. */}
    const {data}=await db.auth.getSession();
    if(data.session){
      try{return await onlineIdentity(data.session.user.id)}
      catch(e){notify((e as Error).message)}
    }
    console.info("아지트 로컬 프리뷰");
    return previewAuth.current();
  },
  async signIn(provider:Provider,email="",password=""){
    if(provider!=="email"){
      if(provider==="naver"?!naverAvailable(remote.providers):!remote.providers[provider])throw Error(({kakao:"카카오",google:"Google",naver:"네이버",apple:"Apple"})[provider]+" 로그인은 연결 준비 중이에요. 이메일 또는 다른 방법으로 시작해 주세요.");
      const mapped=provider==="naver"?"custom:naver":provider;
      const {data,error}=await db.auth.signInWithOAuth({provider:mapped as OAuthProvider,options:{redirectTo:ios?iosReturn:back,skipBrowserRedirect:true}});
      if(error)throw Error("로그인 연결을 다시 시도해 주세요.");
      if(ios){
        localStorage.setItem(pendingKey,"1");browsing=true;
        try{await Browser.open({url:data.url})}
        catch{browsing=false;localStorage.removeItem(pendingKey);throw Error("브라우저를 열지 못했어요. 다시 시도해 주세요.")}
      }else window.top!.location.href=data.url;
      return "";
    }
    if(!remote.providers.email)throw Error("이메일 인증 연결을 확인해 주세요.");
    const result=await db.auth.signInWithPassword({email,password});
    if(result.error?.code==="invalid_credentials"){
      const signup=await db.auth.signUp({email,password,options:{emailRedirectTo:back}});
      if(!signup.data.session)throw Error("신규 가입은 인증 메일을 확인하고, 기존 회원은 비밀번호를 확인해 주세요.");
      return onlineIdentity(signup.data.session.user.id);
    }else if(result.error)throw Error("인증 메일 또는 비밀번호를 확인해 주세요.");
    return onlineIdentity(result.data.session!.user.id);
  },
  async signOut(){
    localStorage.removeItem(pendingKey);await db.auth.signOut({scope:"local"});
    revision++;reportedVersion=null;gate.allowed.clear();remote.ready=false;remote.id="";remote.admin=false;configureRole(false);await previewAuth.signOut();
  }
};
export async function forgot(email:string){
  const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:back+"?recover=1"});
  if(error)throw Error("이메일 주소와 연결 상태를 확인하세요.");
  return "비밀번호 재설정 메일을 확인하세요.";
}
export function serverGear(items:{item_id:string;qty:number}[]){
  return items.filter(v=>v.item_id.startsWith("i:")).flatMap(v=>Array(Math.min(v.qty,100)).fill(+v.item_id.slice(2)));
}
export function serverBoxes(items:{item_id:string;qty:number}[]){
  return Array.from({length:5},(_,i)=>items.find(v=>v.item_id==="b:"+(i+1))?.qty??0);
}
export async function loadProfile(id:string):Promise<Profile|undefined>{
  if(!remote.active)return readState(id).profile;
  const row=await rpc("my_profile");
  remote.admin=row.role==="admin";configureRole(remote.admin);
  if(!row.nickname)return;
  const cache=readState(id).profile;
  const gear=wardrobe({...row.equipped,...row.appearance,owned:serverGear(row.items)});
  return {province:"경기도",city:"수원시",nickname:row.nickname,gender:row.appearance.gender,xp:row.xp,
    licenseAt:row.has_motorcycle_license?(row.license_at?Date.parse(row.license_at):cache?.licenseAt):undefined,bag:readBag(row),furnishings:cache?.furnishings,serverId:channel,location:cache?.location,money:row.money,skinTickets:row.tickets,ropes:row.items.find((i:{item_id:string})=>i.item_id==="s:rope")?.qty??0,wardrobe:gear,
    collection:{...cache?.collection,seen:cache?.collection?.seen??[],friends:cache?.collection?.friends??[],boxes:serverBoxes(row.items)},pack:row.pack,bank:row.bank,nameChanges:row.name_changes,hasMotorcycleLicense:remote.admin||row.has_motorcycle_license};
}
export async function register(p:Profile){
  if(!remote.active)return;
  const {skin,hair,selected,face}=p.wardrobe!;
  await rpc("register_player",{nick:p.nickname,look:{skin,hair,top:selected[1],pants:selected[11],shoes:selected[0],face,gender:p.gender}});
}

// Presence carries movement only. No balance, session or inventory snapshots.
export function liveBus(onMessage:(payload:any)=>void){
  const room=db.channel("ajit.world."+channel,{config:{presence:{key:remote.id},broadcast:{self:false}}});
  let ready=false;
  room.on("broadcast",{event:"pose"},({payload})=>{
    if(!payload||typeof payload!=="object")return;
    if(payload.hidden===true&&typeof payload.from==="string"){onMessage(payload);return}
    const {person:p,x,y,z,yaw}=payload;
    if(!p||!p.id?.startsWith?.("ajit.phase1.fam.")||!Array.isArray(p.gear?.selected)||!Array.isArray(p.gear?.equipped)
      ||!Array.isArray(p.gear?.owned)||!["male","female"].includes(p.gender)||typeof p.name!=="string"
      ||![x,y,z,yaw].every(Number.isFinite)||p.name.length>8||payload.style&&!([1,2,3,4].includes(payload.style)))return;
    onMessage(payload);
  }).on("broadcast",{event:"ride"},({payload})=>{
    if(payload&&["board","exit"].includes(payload.action))onMessage({to:payload.to,from:payload.from,action:payload.action});
  }).subscribe(status=>{
    ready=status==="SUBSCRIBED";
    if(ready)void room.track({id:remote.id,online_at:Date.now()});
  });
  return {postMessage(payload:any){
    if(!ready)return;
    if(payload.person){
      const gear=payload.person.gear;
      payload.person={...payload.person,gear:{...gear,owned:gear.selected.filter((v:number)=>v>=0)}};
    }
    void room.send({type:"broadcast",event:payload.person||payload.hidden?"pose":"ride",payload});
  }};
}
export function chatBus(receive:(v:any)=>void){
  const bus=db.channel("messages."+channel);
  bus.on("postgres_changes",{event:"INSERT",schema:"public",table:"channel_messages",filter:"channel=eq."+channel},({new:v})=>{
    if(v.sender!==remote.id)receive({family:v.family,room:v.room,text:v.body,name:v.name,to:v.recipient});
  }).subscribe();
}
