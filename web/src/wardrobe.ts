/// <reference types="vite/client" />
// Slot order matches the existing equipment controls.
export const slots=["신발","옷","곡괭이","모자","가방","날개","탈것"];
const designs=[
  ["봄 러너","가을 하이탑","겨울 부츠"],["여름 조끼","가을 재킷","겨울 패딩"],
  ["광부 곡괭이","합금 곡괭이","별빛 곡괭이"],["봄 볼캡","여름 챙모자","겨울 방울모자"],
  ["봄 미니백","가을 등산백","겨울 롤백"]
];
const colors=["민트","코랄","블루"];
const options=["이속","추가 드롭","채굴 속도","추가 드롭","가방"];
// Keep the original fifteen IDs aligned with their slot and colour.
export const samples=Array.from({length:45},(_,id)=>{
  const slot=Math.floor(id%15/3),color=id%3,style=Math.floor(id/15);
  const bonus=[[5,10,15],[4,8,12],[15,35,60],[2,5,8],[3,6,10]][slot][style];
  return {slot,style,name:colors[color]+" "+designs[slot][style],color:["#239e84","#df634e","#486bd0"][color],
    price:[3000,12000,30000][style]+slot*500,bonus,option:options[slot]+" +"+bonus+(slot===4?"칸":"%")};
});

const royal=[
  {slot:3,name:"새벽의 왕관",color:"#efb741"},
  {slot:1,name:"로얄 망토 수트",color:"#4d3286"},
  {slot:0,name:"오라 부츠",color:"#443382"},
  {slot:2,name:"황금 오색 지팡이",color:"#ffbb42"},
  {slot:5,name:"천상의 금빛 날개",color:"#ffc94d"}
];
export const operatorIds=royal.map(item=>samples.push({...item,style:3,price:0,bonus:0,
  option:item.slot===0?"지상 · 비행 ×2.5":item.slot===5?"비행 · 운영자":"운영자 세트"})-1);
for(const [style,name] of ["달빛 깃털","산호 나비","북극광 날개"].entries()){
  samples.push({name,slot:5,style,price:[15000,30000,50000][style],color:["#91cfff","#f58b91","#39d2b2"][style],bonus:0,option:"비행"});
}
samples.push(
  {slot:6,style:0,name:"민트 자전거",color:"#6ac8aa",price:25000,bonus:0,option:"지상 속도 ×1.65"},
  {slot:6,style:1,name:"노을 오토바이",color:"#e36c49",price:150000,bonus:0,option:"지상 속도 ×2.5"}
);
// Local preview only. Production must validate the operator claim on the server.
export function canUse(id:number,operator=false){
  return !operatorIds.includes(id)||import.meta.env.VITE_AJIT_MODE!=="server"||operator;
}
export const hasWings=(w:Wardrobe)=>w.equipped[5]&&w.owned.includes(w.selected[5])&&samples[w.selected[5]]?.slot===5&&canUse(w.selected[5]);

export interface Wardrobe {owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=samples.map((_,i)=>i).filter(i=>canUse(i)&&Array.isArray(saved?.owned)&&saved.owned.includes(i));
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe){
  const card=(id:number)=>{
    const {slot,name,price,option}=samples[id];
    const active=selected[slot]===id&&equipped[slot];
    return `<button data-sample="${id}" aria-pressed="${active}"><img data-thumb="${id}" alt="">${name}<small>${option}</small><small>${price.toLocaleString("ko-KR")}원 · ${active?"해제":owned.includes(id)?"장착":"구매"}</small></button>`;
  };
  const admin=canUse(operatorIds[0])?`<h3>운영자 아이템 세트</h3><button id="royal-set">풀세트 착용 · 0원</button><div class="rack">${operatorIds.map(card).join("")}</div>`:"";
  return admin+[6,5,1,0,3,4,2].map(slot=>
    '<strong>'+slots[slot]+'</strong><div class="rack">'+samples.map((item,i)=>
      slot===item.slot&&!operatorIds.includes(i)?card(i):"").join("")+"</div>").join("");
}
