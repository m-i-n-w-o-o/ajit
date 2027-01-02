/// <reference types="vite/client" />
import {tools,toolFor} from "./tools.ts";
import {BIKES} from "./bikes.ts";
import {basics,records,option,points,statSlots} from "./classification.ts";
import type {Wardrobe} from "./wardrobe";
// Slot order matches the existing equipment controls.
export const slots=["신발","상의","곡괭이","모자","가방","날개","탈것","장갑","벨트","목걸이","안경","하의(바지)"];
const designs=[
  ["봄 러너","가을 하이탑","겨울 부츠"],["여름 조끼","가을 재킷","겨울 패딩"],
  ["광부 곡괭이","합금 곡괭이","별빛 곡괭이"],["봄 볼캡","여름 챙모자","겨울 방울모자"],
  ["봄 미니백","가을 등산백","겨울 롤백"]
];
const colors=["민트","코랄","블루"];
const options=["이속","추가 드롭","채굴 속도","추가 드롭","가방"];
// Keep the original fifteen IDs aligned with their slot and colour.
type Item={name:string;price:number;style:number;color:string;option:string;slot:number;bonus:number;
  theme?:number;part?:string;setId?:string;gender:"male"|"female"|"unisex";number?:number};
export const samples:Item[]=Array.from({length:45},(_,id)=>{
  const slot=Math.floor(id%15/3),color=id%3,style=Math.floor(id/15);
  const bonus=[[5,10,15],[4,8,12],[15,35,60],[2,5,8],[3,6,10]][slot][style];
  return {slot,style,gender:"unisex" as const,name:colors[color]+" "+designs[slot][style],color:["#239e84","#df634e","#486bd0"][color],
    price:[3000,12000,30000][style]+slot*500,bonus,option:options[slot]+" +"+bonus+(slot===4?"칸":"%")};
});

const royal=[
  {slot:3,name:"새벽의 왕관",color:"#efb741"},
  {slot:1,name:"로얄 망토 수트",color:"#4d3286"},
  {slot:0,name:"오라 부츠",color:"#443382"},
  {slot:2,name:"황금 오색 지팡이",color:"#ffbb42"},
  {slot:5,name:"천상의 금빛 날개",color:"#ffc94d"}
];
export const operatorIds=royal.map(item=>samples.push({...item,gender:"unisex",style:3,price:0,bonus:0,
  option:item.slot===0?"지상 · 비행 ×2.5":item.slot===5?"비행 · 운영자":"운영자 세트"})-1);
for(const [style,name] of ["달빛 깃털","산호 나비","북극광 날개"].entries()){
  samples.push({name,gender:"unisex",slot:5,style,price:[15000,30000,50000][style],color:["#91cfff","#f58b91","#39d2b2"][style],bonus:0,option:"비행"});
}
samples.push(
  {gender:"unisex",slot:6,style:0,name:"민트 자전거",color:"#6ac8aa",price:25000,bonus:0,option:"입문 · 1인승 · 5.6m/s"},
  {gender:"unisex",slot:6,style:1,name:"노을 2인 오토바이",color:"#e36c49",price:150000,bonus:0,option:"2인승 · 8.5m/s"}
);
// Preserve the original indices for saved equipment. Wings and mounts are extras.
export const wingIds=samples.flatMap((item,id)=>item.slot===5&&item.style!==3?[id]:[]);
export const themes=["화가","우체부","정원사","제빵사","탐험가","숲지기","항해사","음악가","천문가","도예가","발명가","기사","눈꽃 요정","달빛 무희","바다 수호자","풍운 검객","별빛 마법사","새벽 사자","노을 현자","은하 여행자"];
const legacySlots=[0,1,2,3,4,7,8,9];
export let catalogActive:(()=>boolean)|undefined;
export function catalogSession(active:()=>boolean){catalogActive=active}
export const setSlots=[3,1,11,0,4,7,8,9];
export const sets=themes.flatMap((theme,i)=>(["male","female"] as const).map(gender=>{
  const number=i+1,setId=gender+"-"+number;
  const ids=legacySlots.map((slot,j)=>{
    const part=["구두",i===0?"멜빵바지":"재킷","곡괭이",i===0?"베레모":"모자",i===0?"캔버스 가방":"배낭","장갑","벨트","목걸이"][j];
    const bonus=slot===4?2+i:slot===2?5+2*i:slot<4?2+i:0;
    const option=slot>=7?"세트 장신구":options[slot]+" +"+bonus+(slot===4?"칸":"%");
    return samples.push({gender,number,setId,theme:number,part:slots[slot],slot,style:10+i,color:"#ffffff",bonus,option,
      price:(i+1)*3500+j*300,name:theme+"의 "+part+" ("+(gender==="male"?"남":"여")+")"})-1;
  });
  return {setId,gender,theme,number,ids,legacyIds:ids};
}));
export const starterTool=samples.push({name:"초급 곡괭이",gender:"unisex",slot:2,style:0,color:"#808893",price:4000,bonus:1,option:"채굴 속도 +1%"})-1;
export function completedSet(w:Wardrobe){
  const id=samples[w.selected[0]]?.setId;
  if(catalogActive?.()){
    const set=id&&sets.find(s=>s.setId===id);
    return set&&legacySlots.every((slot,j)=>w.equipped[slot]&&w.selected[slot]===set.legacyIds[j]&&
      w.owned.includes(set.legacyIds[j]))?id:undefined;
  }
  return id&&setSlots.every(slot=>w.equipped[slot]&&samples[w.selected[slot]]?.slot===slot&&samples[w.selected[slot]].setId===id)?id:undefined;
}
export const spectacles=samples.push({name:"동그란 안경",gender:"unisex",slot:10,style:0,color:"#684539",price:4200,bonus:0,option:"가벼운 갈색 테"})-1;
export const tierFor=(number:number)=>Math.max(0,Math.ceil((number-5)/3));

// Reserved designs never enter the numeric shop, gift or exchange catalog.
export const premiumVault=Object.freeze([
  {name:"백자 달빛 시그니처",slot:1,style:2,color:"#fff6df",trim:"#bb9157"},
  {name:"자개 봉황 날개",slot:5,style:2,color:"#508484",trim:"#e5b762"}
]);

export function description(id:number){
  const item=records.get("i:"+id);
  return item?[item.grade,option(item),item.obtain==="상점 판매"?"":item.obtain].filter(Boolean).join(" · "):"";
}
for(let i=0;i<16;i++){
  const top=samples[56+8*(i+12)];
  samples.push({...top,setId:undefined,number:undefined,slot:11,bonus:0});
}
for(let i=1;i<4;i++)samples.push({...samples[54],style:i+1,color:"#"+BIKES[i].paint.toString(16).padStart(6,"0")});
basics.forEach(([,name,slot,color],i)=>{
  if(slot>=0)samples.push({name,gender:"unisex",slot,color,style:i%2,bonus:0,price:0,option:"기본"});
});
for(const v of tools)samples.push({name:v.name,price:v.price,style:v.tier,slot:2,color:"#867452",option:"",gender:"unisex",bonus:v.power});
// Hat, jacket, trousers, leather and jewellery. Save IDs do not depend on paint.
const costumes=[
 "383333 426d91 315777 915c32 f2b663","263b5b 345178 243550 774831 dabb70",
 "dfb56b 739054 677844 824d28 f5d782","fff6de f7edda ddceb4 97633d e09a54",
 "cfad76 a98b58 725636 6a4028 c88845","4e6b38 587442 4b5730 6c4326 99be5d",
 "173357 1f385e 182841 673f25 ffcc59","773049 66283f 412733 733925 eeb463",
 "374382 323b72 26294a 734123 f7cd70","ead8be ad6742 674732 86532a eccf91",
 "90512e 905330 593725 63391d 84c8cc","7b8793 657790 38475b 543a25 e5c785",
 "b1e6ff 8ac3e3 e9f6ff a2d8e8 fffafa","e4cced b39bd4 e7d7ff a681b5 ffdbaa",
 "287e93 236677 183c58 5baab6 8cfef2","dfbf7b 872e32 362b31 422725 e3bd7b",
 "4c347d 5a3895 322259 463164 f9c750","cc8d2d f0d09c fff1d0 914e21 ffae32",
 "b94529 a53e26 7c2926 76422e ffdd83","483275 362966 261b49 553782 d4b4ff"
].map(line=>line.split(" "));
for(const [index,set] of sets.entries()){
  const old=set.ids;
  const tool=samples[old[2]];
  Object.assign(tool,{setId:undefined,theme:undefined,number:undefined,style:0});
  const pants=index>=12&&index<28?377+index-12:samples.push({...samples[old[1]],slot:11,bonus:0})-1;
  Object.assign(samples[pants],{setId:set.setId,theme:set.number,number:set.number,part:slots[11]});
  set.ids=[old[3],old[1],pants,old[0],...old.slice(4)];
  const costume=costumes[set.number-1];
  for(const id of set.ids){
    const part=samples[id];
    const ink=costume[part.slot===3?0:part.slot===1?1:part.slot===11?2:part.slot===9?4:3];
    part.color="#"+(part.gender==="male"?ink:ink.match(/../g)!.map(c=>Math.round(parseInt(c,16)*.87+30).toString(16).padStart(2,"0")).join(""));
  }
}
samples.forEach((s,id)=>{
  const row=records.get("i:"+id)!;
  s.price=row.price;s.name=row.name;s.option=description(id);
  if(statSlots.includes(s.slot))s.bonus=toolFor(id)?.power??points(row.grade);
});
export function stats(w:Wardrobe){
  const bonus=completedSet(w)?records.get("i:"+w.selected[0])!.setBonus:0;
  const value=(slot:number)=>w.equipped[slot]&&samples[w.selected[slot]]?.slot===slot?samples[w.selected[slot]]?.bonus??0:0;
  return statSlots.map(slot=>value(slot)+bonus+(slot===3&&w.equipped[2]?toolFor(w.selected[2])?.luck??0:0));
}

// One category can contain three distinct pieces in the same set.
export function shopName(id:number){
  const item=samples[id];
  const theme=item.number&&item.setId?themes[item.number-1]:
    id>=377&&id<=392?themes[6+Math.floor((id-377)/2)]:undefined;
  if(!theme)return item.name;
  const part=["신발","상의","도구","모자","가방","날개","탈것","악세사리·장갑","악세사리·벨트","악세사리·목걸이","악세사리·안경","하의"][item.slot];
  return theme+" "+part+" ("+(item.gender==="male"?"남":"여")+")";
}
