import {permissions} from "./compatibility.ts";
import {isGrant,toolFor} from "./tools.ts";
import {goods,type Kind} from "./economy.ts";
import {serverWear,originalGrade,fees,records,option,gmOnly} from "./classification.ts";
import {samples,tierFor,catalogActive} from "./gear.ts";
export const labels={shop:"상점",mine:"채굴",box:"행운상자",admin:"운영자",event:"이벤트"};
export type Source=keyof typeof labels;
export const channels=Object.keys(labels) as Source[];
export type Rule=Record<Source,boolean>;
export type Rules=Record<string,Rule>;
// Keep legacy IDs in the distribution protocol and its historical grade buckets
// compatible with server snapshots. Local catalog displays use records directly.
export const items=Array.from(records.values()).filter(i=>!i.key.startsWith("d:")||Number(i.key.slice(2))<42).map(i=>{
  const gear=i.key.startsWith("i:")?samples[Number(i.key.slice(2))]:undefined;
  const id=Number(i.key.slice(2));
  const tier=i.grade==="기본"?0:gear?.slot===2&&id>=153&&id<=273?3:id>=15&&id<=44&&gear?(id<30?1:2):tierFor(gear?.number??0);
  const tool=gear&&toolFor(id);
  const grade=tool?["5등급","3등급","1등급"][tool.tier]:i.key.startsWith("d:")&&id>=24?"3등급":originalGrade.get(i.key)??i.grade;
  return {...i,grade,cost:i.key==="rename"?fees.family:i.price,defaults:i.sources,option:option(i),
    weight:goods[i.key as Kind]?.[3]??1,tier};
});
export type Item=typeof items[number];
export const byKey=new Map(items.map(v=>[v.key,v]));
export const storageKey="ajit.distribution.v2";
export function validate(data:unknown):Rules{
  const rules=data as Rules;
  if(rules&&Object.keys(rules).length===records.size-24&&Array.from({length:24},(_,i)=>"i:"+(423+i)).every(k=>!(k in rules))){
    for(let i=423;i<=446;i++)rules["i:"+i]={...records.get("i:"+i)!.sources};
  }
  if(!rules||Object.keys(rules).length!==records.size||Array.from(records.values()).some(({key})=>{
    const row=rules[key];
    return !row||Object.keys(row).length!==channels.length||channels.some(c=>typeof row[c]!=="boolean");
  }))throw Error("아이템 ID 또는 5개 출처가 올바르지 않습니다.");
  for(const i of items)if(i.grade==="기본")rules[i.key]={...i.defaults};
  return rules;
}
export const defaults=():Rules=>Object.fromEntries(Array.from(records.values(),i=>[i.key,{...i.sources}]));
function read(){
  try{
    const old=JSON.parse(localStorage.getItem(storageKey)??"null");
    return validate({...defaults(),...old})
  }catch{return defaults()}
}
let rules=read();
export const snapshot=()=>structuredClone(rules);
export function saveRules(data:Rules){
  validate(data);
  localStorage.setItem(storageKey,JSON.stringify(data));rules=structuredClone(data);
}
if(typeof window!=="undefined")window.addEventListener("storage",e=>{
  if(e.key===storageKey||e.key===null){rules=read();window.dispatchEvent(new Event("distributionchange"))}
});
// The standalone contract is the server contract. Only preview sessions opt into local rules.
export {catalogSession} from "./gear.ts";
const online=()=>catalogActive?.()??true;
function contractPrice(id:number){
  const key="i:"+id;
  if(!serverWear.has(key))return;
  // Published tool prices are per tier, not the preview's sequential price curve.
  const tool=toolFor(id);
  return tool?[8000,48000,180000][tool.tier]:serverWear.get(key)?.price;
}
export const gearPrice=(id:number)=>online()?contractPrice(id):samples[id]?.price;

// Only the toolTiers capability checks actual SKU prices in schema 241.
export function verifiedGearPrice(id:number,role:unknown,report:unknown){
  const allowed=permissions(report,false);
  if(!allowed.has("player")||!serverWear.get("i:"+id)?.shop)return;
  if(role==="admin"&&allowed.has("adminShop"))return 0;
  if(role==="user"&&toolFor(id)&&allowed.has("toolTiers"))return contractPrice(id);
}

// commerce_action accepts only registered, positive-price SKUs. No local fallback.
export function tradeQuote(key:string){
  if(gmOnly(key))return;
  const price=/^i:(0|[1-9]\d*)$/.test(key)?contractPrice(Number(key.slice(2))):
    Object.hasOwn(goods,key)?goods[key as Kind][1]:undefined;
  if(!price||price<=0)return;
  return {price,start:Math.ceil(price*30/100)};
}

let serverOffersTools=()=>true;
export function toolAvailability(check:()=>boolean){serverOffersTools=check}
export function enabled(key:string,source:Source){
  const row=records.get(key);
  if(!row||row.grade==="기본"||gmOnly(key)&&source!=="admin")return false;
  if(source==="shop"){
    if(isGrant(key)||!row.price)return false;
    if(key.startsWith("i:")&&toolFor(Number(key.slice(2)))&&!serverOffersTools())return false;
    if(online()&&key.startsWith("i:")){
      if(!serverWear.get(key)?.shop)return false;
      // Standalone item manager still edits its own switches, never the live storefront.
      if(catalogActive)return true;
    }
  }
  return rules[key]?.[source]===true;
}
export const pool=(source:Source,admin=false)=>items.filter(i=>enabled(i.key,source)&&(admin||!gmOnly(i.key)));
export const eventPool=()=>pool("event");
export const miningPool=(admin=false)=>pool("mine",admin).filter(i=>i.weight>0);
export function mineReward(admin=false,luck=0){
  const options=miningPool(admin);
  const weight=(i:Item)=>i.weight*(i.weight<=100?1+luck/100:1);
  let n=Math.random()*options.reduce((a,i)=>a+weight(i),0);
  return options.find(i=>(n-=weight(i))<0);
}
export function boxPool(tier:number,admin=false){
  if(!online())return pool("box",admin).filter(i=>i.tier===tier);
  // Server box tiers follow the original SKU, independent of the new mannequin slots.
  return items.flatMap(i=>{
    const row=serverWear.get(i.key);
    if(!row?.box||gmOnly(i.key))return [];
    const id=Number(i.key.slice(2));
    const level=id>=377&&id<=392?3:id>=55&&id<=374?tierFor(1+Math.floor((id-55)/16)):i.tier;
    return level===tier?[{...i,tier:level,cost:row.price,price:row.price}]:[];
  });
}
export function boxReward(tier:number,admin=false){
  // Online rewards are drawn by box_action, never by the local randomizer.
  const options=pool("box",admin).filter(i=>i.tier===tier);
  return options[Math.floor(Math.random()*options.length)];
}
