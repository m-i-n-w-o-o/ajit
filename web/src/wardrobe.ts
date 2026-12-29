/// <reference types="vite/client" />
// Slot order matches the existing equipment controls.
export const slots=["신발","옷","곡괭이","모자","가방","날개","탈것","장갑","벨트","목걸이","안경"];
const designs=[
  ["봄 러너","가을 하이탑","겨울 부츠"],["여름 조끼","가을 재킷","겨울 패딩"],
  ["광부 곡괭이","합금 곡괭이","별빛 곡괭이"],["봄 볼캡","여름 챙모자","겨울 방울모자"],
  ["봄 미니백","가을 등산백","겨울 롤백"]
];
const colors=["민트","코랄","블루"];
const options=["이속","추가 드롭","채굴 속도","추가 드롭","가방"];
// Keep the original fifteen IDs aligned with their slot and colour.
type Item={name:string;price:number;style:number;color:string;option:string;slot:number;bonus:number;
  setId?:string;gender:"male"|"female"|"unisex";number?:number};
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
  {gender:"unisex",slot:6,style:0,name:"민트 자전거",color:"#6ac8aa",price:25000,bonus:0,option:"지상 속도 ×1.65"},
  {gender:"unisex",slot:6,style:1,name:"노을 2인 오토바이",color:"#e36c49",price:150000,bonus:0,option:"지상 속도 ×2.5"}
);
// Preserve the original indices for saved equipment. Wings and mounts are extras.
export const wingIds=samples.flatMap((item,id)=>item.slot===5&&item.style!==3?[id]:[]);
export const themes=["화가","우체부","정원사","제빵사","탐험가","숲지기","항해사","음악가","천문가","도예가","발명가","기사","눈꽃 요정","달빛 무희","바다 수호자","풍운 검객","별빛 마법사","새벽 사자","노을 현자","은하 여행자"];
const palette=["c65b39","387bbb","6f9656","c59064","997452","276856","265683","984f79","574691","af6544","568187","677493","64bed1","7060bf","21898c","934b3a","924aa9","c5902d","df704d","3846ac"];
export const setSlots=[0,1,2,3,4,7,8,9];
export const sets=themes.flatMap((theme,i)=>(["male","female"] as const).map(gender=>{
  const number=i+1,setId=gender+"-"+number;
  const ids=setSlots.map((slot,j)=>{
    const part=["구두",i===0?"멜빵바지":"재킷","곡괭이",i===0?"베레모":"모자",i===0?"캔버스 가방":"배낭","장갑","벨트","목걸이"][j];
    const bonus=slot===4?2+i:slot===2?5+2*i:slot<4?2+i:0;
    const option=slot>=7?"세트 장신구":options[slot]+" +"+bonus+(slot===4?"칸":"%");
    const tint=palette[i].match(/../g)!.map(c=>Math.round(parseInt(c,16)*(gender==="female"?.82:.94)+(gender==="female"?36:8)).toString(16).padStart(2,"0")).join("");
    return samples.push({gender,number,setId,slot,style:i%3,color:"#"+tint,bonus,option,
      price:(i+1)*3500+j*300,name:theme+"의 "+part+" ("+(gender==="male"?"남":"여")+")"})-1;
  });
  return {setId,gender,theme,number,ids};
}));
export const starterTool=samples.push({name:"초급 곡괭이",gender:"unisex",slot:2,style:0,color:"#808893",price:10000,bonus:10,option:"채굴 속도 +10%"})-1;
export function completedSet(w:Wardrobe){
  const id=samples[w.selected[0]]?.setId;
  return id&&setSlots.every(slot=>w.equipped[slot]&&samples[w.selected[slot]]?.setId===id)?id:undefined;
}
export const spectacles=samples.push({name:"동그란 안경",gender:"unisex",slot:10,style:0,color:"#684539",price:4200,bonus:0,option:"가벼운 갈색 테"})-1;
export const tierFor=(number:number)=>Math.max(0,Math.ceil((number-5)/3));
export const direct=(id:number)=>!!samples[id]&&(id===spectacles||samples[id].slot===6||operatorIds.includes(id)||(samples[id].number??99)<=5);
// Preview roles are provisioned outside character creation. Production fails closed
// until the authenticated server provides verified roles and command handlers.
let admin=false;
export function configureRole(account:string){
  admin=import.meta.env.VITE_AJIT_MODE!=="server"&&!!account&&localStorage.getItem("ajit.phase1.adminAccount")===account;
}
export const isAdmin=()=>admin;
export function canUse(id:number){return !operatorIds.includes(id)||isAdmin()}
export const hasWings=(w:Wardrobe)=>w.equipped[5]&&w.owned.includes(w.selected[5])&&samples[w.selected[5]]?.slot===5&&canUse(w.selected[5]);

export interface Wardrobe {owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=Array.isArray(saved?.owned)?saved.owned.filter(i=>!!samples[i]&&canUse(i)):[];
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe,category:number){
  const card=(id:number)=>{
    const {slot,name,price,option}=samples[id];
    const active=selected[slot]===id&&equipped[slot];
    const label=active?"해제":owned.includes(id)?"장착":price.toLocaleString("ko-KR")+"원";
    return `<button data-sample="${id}" aria-pressed="${active}" title="${name} · ${option}" aria-label="${name} · ${option} · ${label}"><img data-thumb="${id}" alt=""><span class="price">${label}</span></button>`;
  };
  const groups=[[10,3,4,9],[2],[1,0,7,8],[6]];
  // Show a mix of silhouettes before repeating the other gender's variants.
  const order=groups[category];
  const cards=samples.map((_,id)=>id)
    .filter(id=>order.includes(samples[id].slot)&&direct(id)&&!operatorIds.includes(id))
    .sort((a,b)=>samples[a].gender.localeCompare(samples[b].gender)||
      (samples[a].number??0)-(samples[b].number??0)||
      order.indexOf(samples[a].slot)-order.indexOf(samples[b].slot)).map(card);
  const admin=category===0&&canUse(operatorIds[0])?`<h3>운영자 아이템 세트</h3><button id="royal-set">풀세트 착용 · 0원</button><div class="rack">${operatorIds.map(card).join("")}</div>`:"";
  return '<div class="rack">'+cards.join("")+'</div>'+admin;
}

// Reserved designs never enter the numeric shop, gift or exchange catalog.
export const premiumVault=Object.freeze([
  {name:"백자 달빛 시그니처",slot:1,style:2,color:"#fff6df",trim:"#bb9157"},
  {name:"자개 봉황 날개",slot:5,style:2,color:"#508484",trim:"#e5b762"}
]);
