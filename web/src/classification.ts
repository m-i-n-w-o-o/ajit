import {tools,isGrant} from "./tools.ts";
import {roster} from "./furniture.ts";
import {furnitureNames,hipNames,price} from "./itemNames.ts";
import {goods,type Kind} from "./economy.ts";
import {BIKES} from "./bikes.ts";
import data from "../../docs/design/item-classification-v1.json" with {type:"json"};

export const tabs=["전체","건축·광물","채집·행운상자","의상·신발","모자·가방·장신구","도구·탈것·날개","외벽·가구","외형·표정","운영자·예비"];
export const grades=["기본","5등급","4등급","3등급","2등급","1등급","S급","운영자(GM)"];
// Extend a copy, leaving the reviewed design sheet untouched and old save IDs stable.
const rows=structuredClone(data.items);
export const originalGrade=new Map(rows.map(i=>[i.key,i.grade]));
export const records=new Map(rows.map(i=>[i.key,i]));
for(const v of tools){
  const key="i:"+v.id;
  records.set(key,{key,name:v.name,category:"채굴도구",tab:tabs[5],grade:v.grade+"등급",price:v.price,
    option:"Lv."+(v.tier+1)+" · 채굴속도 +"+v.power+"%",note:"",obtain:"상점 판매",setBonus:0,
    sources:{shop:true,mine:false,box:false,admin:true,event:false}});
}
hipNames.forEach((name,i)=>{
  const key="d:"+(24+i);
  records.set(key,{key,name,category:i<9?"코지 가구":"블랙 가구",tab:tabs[6],grade:"3등급",price:price(24+i),option:"실내 설치",note:"",
    obtain:"가구점",setBonus:0,sources:{shop:true,mine:false,box:false,admin:true,event:false}});
});
for(const {id,e} of roster){
  const key="d:"+id;
  records.set(key,{key,name:furnitureNames[id],category:"실내 가구",tab:tabs[6],grade:grades[1+Math.floor(e/2)],price:price(id),
    option:"실내 설치",note:"",obtain:"가구점",setBonus:0,sources:{shop:true,mine:false,box:false,admin:true,event:false}});
}
records.get("i:53")!.option="입문 · 1인승 · 5.6m/s";
for(const [i,bike] of BIKES.entries()){
  const key="i:"+(i?392+i:54);
  records.set(key,{...records.get("i:54")!,key,name:bike.name,price:bike.price,option:bike.grade+" · 2인승 · "+bike.maxSpeed+"m/s"});
}
for(let i=0;i<16;i++){
  const key="i:"+(377+i),top=records.get("i:"+(56+8*(i+12)))!;
  records.set(key,{...top,key,name:top.name.split("의 ")[0]+"의 바지 "+(i%2?"(여)":"(남)"),category:"하의",grade:"3등급",note:"독립 하의",price:35000,option:"상의와 함께 착용",setBonus:0,obtain:"+3 행운상자",sources:{...top.sources,box:true,shop:false}});
}
// Registration has no distribution sources. The six wearable IDs follow the bikes.
export const basics=[
  ["헤어","밤갈색", -1,"#754732"],["헤어","먹색",-1,"#343439"],
  ["표정","기본",-1,""],["표정","미소",-1,""],
  ["옷","꿀빛 조끼",1,"#ffca88"],["옷","솔잎 재킷",1,"#69bda4"],
  ["하의","청바지",11,"#83b5f9"],["하의","밤색 바지",11,"#ef9762"],
  ["신발","크림 러너",0,"#fff0c2"],["신발","산호 하이탑",0,"#ed7051"]
] as const;
basics.forEach(([category,name,slot],i)=>{
  const key=slot<0?"basic:"+i:"i:"+(392+i);
  records.set(key,{key,name,category,tab:slot<0?tabs[7]:tabs[3],grade:"기본",price:0,option:"기본",note:"",
    obtain:"캐릭터 만들기",setBonus:0,sources:{shop:false,mine:false,box:false,admin:false,event:false}});
});
for(const row of records.values()){
  if(Object.hasOwn(goods,row.key)&&goods[row.key as Kind][3]>0)row.sources={...row.sources,mine:true,shop:true};
  if(row.craftRecipe){
    row.price=150000;row.obtain="조합 전용 (희귀 6종 각 3개)";
    for(const k of Object.keys(row.craftRecipe))row.craftRecipe[k as keyof typeof row.craftRecipe]=3;
  }
  if(row.key==="rename")row.price=1000000;
  if(row.key==="i:375")row.price=4000;
  if(row.key.startsWith("b:"))row.price=[14000,32000,38000,58000,68000][Number(row.key.slice(2))-1];
  if(isGrant(row.key)||!row.price||row.grade==="기본")row.sources={...row.sources,shop:false};
}
// Capture the published catalog before #338 changes prices, sources and IDs locally.
export const serverWear=new Map(Array.from(records)
  .filter(([key])=>key.startsWith("i:"))
  .map(([key,row])=>[key,{price:row.price,shop:row.sources.shop,box:row.sources.box}]));
// Stable legacy IDs, including the independent trousers and mining tools.
for(let index=0;index<40;index++){
  const number=1+Math.floor(index/2),base=55+index*8;
  const pants=index<12?423+index:index<28?377+index-12:435+index-28;
  const top=records.get("i:"+(base+1))!,key="i:"+pants;
  records.set(key,{...top,key,name:top.name.split("의 ")[0]+"의 바지 "+(index%2?"(여)":"(남)"),
    category:"하의",tab:tabs[3],note:"세트#"+number,option:"독립 하의",sources:{...top.sources,shop:number<=14,box:number>=15&&number<=19}});
  const tool=records.get("i:"+(base+2))!;
  tool.setBonus=0;tool.note="독립 도구";
  // Keep the third box playable when legacy trousers move into outfits.
  if(number>=7&&number<=14){
    tool.price=35000;tool.obtain="+3 행운상자";tool.sources={...tool.sources,shop:false,box:true};
  }
  const ids=[base+3,base+1,pants,base,base+4,base+5,base+6,base+7];
  ids.forEach((id,i)=>records.get("i:"+id)!.price=4*number*[900,1200,1000,800,850,400,500,450][i]);
}
export const gmOnly=(key:string)=>records.get(key)?.grade==="운영자(GM)";
const score:Readonly<Record<string,number>>={"기본":0,"5등급":1,"4등급":2,"3등급":3,"2등급":4,"1등급":5,"S급":7,"운영자(GM)":0};
export const points=(grade:string)=>Object.hasOwn(score,grade)?score[grade]:0;
export const statNames=["이동속도","채굴 속도","행운","방어"];
export const statSlots=[0,2,3,1];
export const profileSlots=[3,10,1,0,2,11];
export const renameProducts={
  nickname:{id:"kr.ajit.app.rename.nickname",asc:"6854075726"},
  family:{id:"kr.ajit.app.rename.family",asc:"6854076707"}
} as const;
export const fees={family:1000000,nickname:50000,paidFamily:11000,paidNickname:3300};
export function option(i:typeof data.items[number]){
  const stat=({신발:0,곡괭이:1,모자:2,옷:3} as Record<string,number>)[i.category];
  const text=stat===undefined?i.option.split(" · 풀세트")[0]:statNames[stat]+" +"+points(i.grade);
  return text+(i.setBonus?" · 풀세트 시 모든 옵션 +"+i.setBonus:"");
}
export const designs=[...records.values()].filter(i=>i.craftRecipe);
export const ingredients=Object.entries(designs[0].craftRecipe!);
export function craft(id:string,inventory:Record<string,number>){
  if(!designs.some(i=>i.key===id)||ingredients.some(([k,n])=>!(inventory[k]>=n)))return;
  return Object.fromEntries([...ingredients.map(([k,n])=>[k,-n]),[id,1]]);
}
for(const row of records.values())row.option=option(row);
