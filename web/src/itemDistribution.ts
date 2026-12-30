import {bricks,goods,kinds,recipes,WING_RATE} from "./economy.ts";
import {samples,operatorIds,premiumVault,slots,soldInitially,tierFor,wingIds} from "./gear.ts";
import {looks,faceNames,names,price,EMOTES} from "./itemNames.ts";

export const labels={shop:"상점",mine:"채굴",box:"행운상자",admin:"운영자",event:"이벤트"};
export type Source=keyof typeof labels;
export const channels=Object.keys(labels) as Source[];
export type Rule=Record<Source,boolean>;
export type Rules=Record<string,Rule>;
export type Item={key:string;category:string;name:string;cost:number;weight:number;tier:number;defaults:Rule};
export const items:Item[]=[];
function add(key:string,category:string,name:string,cost:number,shop=false,mine=false,box=false,weight=1,tier=0){
  items.push({key,category,name,cost,weight,tier,defaults:{shop,mine,box,admin:true,event:false}});
}
for(const k of kinds){
  const [name,value,,n]=goods[k];
  add(k,bricks.includes(k)?"벽돌":k==="gold"||k==="stone"?"광물":"풀·곤충",name,value,bricks.includes(k),true,false,n);
}
recipes.forEach((_,i)=>add("b:"+(i+1),"행운상자","+"+(i+1)+" 행운상자",5000*(i+1),true));
samples.forEach((s,i)=>{
  const tier=wingIds.includes(i)?5:tierFor(s.number??0);
  add("i:"+i,operatorIds.includes(i)?"운영자":slots[s.slot],s.name,s.price,soldInitially(i),false,tier>0,1,tier);
});
add("hoe","도구","기본 호미",0,false);
add("rope","도구","암벽 로프",2000,true);
add("family","이용권","팸 만들기 구매권",50000,true);
add("rename","이용권","팸명 변경권",50000,true);
names.forEach((n,i)=>add("d:"+i,i<4?"창문":i<8?"문":i<10?"벽등":i<12?"계단":"실내 가구",n,price(i),true));
looks.forEach(([category,...list],i)=>list.forEach((n,j)=>add("look:"+i+":"+j,category,n,1000)));
faceNames.forEach((n,i)=>add("face:"+i,"표정",n,1000));
EMOTES.forEach(e=>add("emote:"+e.id,"이모트",e.label,1000));
premiumVault.forEach((s,i)=>add("vault:"+i,"시그니처 예비",s.name,50000));
export const byKey=new Map(items.map(v=>[v.key,v]));
export const storageKey="ajit.distribution.v1";
export function validate(data:unknown):Rules{
  const rules=data as Rules;
  if(!rules||Object.keys(rules).length!==items.length||items.some(({key})=>{
    const row=rules[key];
    return !row||Object.keys(row).length!==channels.length||channels.some(c=>typeof row[c]!=="boolean");
  }))throw Error("아이템 ID 또는 5개 출처가 올바르지 않습니다.");
  return rules;
}
export const defaults=():Rules=>Object.fromEntries(items.map(i=>[i.key,{...i.defaults}]));
function read(){
  try{return validate(JSON.parse(localStorage.getItem(storageKey)??"null"))}catch{return defaults()}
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
export const enabled=(key:string,source:Source)=>rules[key]?.[source]===true;
export const pool=(source:Source,admin=false)=>items.filter(i=>enabled(i.key,source)&&(admin||i.category!=="운영자"));
export const eventPool=()=>pool("event");
export const miningPool=(admin=false)=>pool("mine",admin).filter(i=>i.weight>0);
export function mineReward(admin=false){
  const options=miningPool(admin);
  let n=Math.random()*options.reduce((a,i)=>a+i.weight,0);
  return options.find(i=>(n-=i.weight)<0);
}
export function boxPool(tier:number,admin=false){
  return pool("box",admin).filter(i=>!i.tier||i.tier===tier);
}
export function boxReward(tier:number,admin=false){
  const options=boxPool(tier,admin);
  const rare=options.filter(i=>wingIds.includes(+i.key.slice(2))&&i.key.startsWith("i:"));
  const regular=options.filter(i=>!rare.includes(i));
  const list=rare.length&&(!regular.length||Math.random()<WING_RATE)?rare:regular;
  return list[Math.floor(Math.random()*list.length)];
}
