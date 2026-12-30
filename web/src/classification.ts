import data from "../../docs/design/item-classification-v1.json" with {type:"json"};

export const tabs=["전체","건축·광물","채집·행운상자","의상·신발","모자·가방·장신구","도구·탈것·날개","외벽·가구","외형·표정","운영자·예비"];
export const grades=["5등급","4등급","3등급","2등급","1등급","S급","운영자(GM)"];
export const records=new Map(data.items.map(i=>[i.key,i]));
export const gmOnly=(key:string)=>records.get(key)?.grade==="운영자(GM)";
export const points=(grade:string)=>[1,2,3,4,5,7,0][grades.indexOf(grade)]??0;
export const statNames=["이동속도","채굴 속도","행운","방어"];
export const statSlots=[0,2,3,1];
export const profileSlots=[3,10,1,0,2,11];
export const fees={family:1000000,nickname:50000,paidFamily:10000,paidNickname:3000};
export function option(i:typeof data.items[number]){
  const stat=({신발:0,곡괭이:1,모자:2,옷:3} as Record<string,number>)[i.category];
  const text=stat===undefined?i.option.split(" · 풀세트")[0]:statNames[stat]+" +"+points(i.grade);
  return text+(i.setBonus?" · 풀세트 시 모든 옵션 +"+i.setBonus:"");
}
export const designs=data.items.filter(i=>i.craftRecipe);
export const ingredients=Object.entries(data.sGradeCraftRecipe);
export function craft(id:string,inventory:Record<string,number>){
  if(!designs.some(i=>i.key===id)||ingredients.some(([k,n])=>!(inventory[k]>=n)))return;
  return Object.fromEntries([...ingredients.map(([k,n])=>[k,-n]),[id,1]]);
}
