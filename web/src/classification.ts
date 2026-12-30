import {goods,type Kind} from "./economy.ts";
import {BIKES} from "./bikes.ts";
import data from "../../docs/design/item-classification-v1.json" with {type:"json"};

export const tabs=["전체","건축·광물","채집·행운상자","의상·신발","모자·가방·장신구","도구·탈것·날개","외벽·가구","외형·표정","운영자·예비"];
export const grades=["5등급","4등급","3등급","2등급","1등급","S급","운영자(GM)"];
// Extend a copy, leaving the reviewed design sheet untouched and old save IDs stable.
const rows=structuredClone(data.items);
export const records=new Map(rows.map(i=>[i.key,i]));
for(const [i,bike] of BIKES.entries()){
  const key="i:"+(i?392+i:54);
  records.set(key,{...records.get("i:54")!,key,name:bike.name,price:bike.price,option:bike.grade+" · 2인승 · "+bike.maxSpeed+"m/s"});
}
for(let i=0;i<16;i++){
  const key="i:"+(377+i),top=records.get("i:"+(56+8*(i+12)))!;
  records.set(key,{...top,key,name:top.name.split("의 ")[0]+"의 바지 "+(i%2?"(여)":"(남)"),category:"하의",grade:"3등급",note:"독립 하의",price:35000,option:"상의와 함께 착용",setBonus:0,obtain:"+3 행운상자",sources:{...top.sources,box:true,shop:false}});
}
for(const row of records.values()){
  if(Object.hasOwn(goods,row.key)&&goods[row.key as Kind][3]>0)row.sources={...row.sources,mine:true,shop:true};
  if(row.craftRecipe){
    row.price=150000;row.obtain="조합 전용 (희귀 6종 각 3개)";
    for(const k of Object.keys(row.craftRecipe))row.craftRecipe[k as keyof typeof row.craftRecipe]=3;
  }
  if(row.key==="rename")row.price=1000000;
  if(row.key==="i:375")row.price=4000;
  if(row.key.startsWith("b:"))row.price=[14000,32000,38000,58000,68000][Number(row.key.slice(2))-1];
  if(/^(look:|face:)/.test(row.key))row.sources.shop=false;
}
export const gmOnly=(key:string)=>records.get(key)?.grade==="운영자(GM)";
export const points=(grade:string)=>[1,2,3,4,5,7,0][grades.indexOf(grade)]??0;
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
