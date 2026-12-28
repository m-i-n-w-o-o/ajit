// Slot order matches the existing equipment controls.
export const slots=["신발","옷","곡괭이","모자","가방"];
const designs=[
  ["봄 러너","가을 하이탑","겨울 부츠"],["여름 조끼","가을 재킷","겨울 패딩"],
  ["광부 곡괭이","합금 곡괭이","별빛 곡괭이"],["봄 볼캡","여름 챙모자","겨울 방울모자"],
  ["봄 미니백","가을 등산백","겨울 롤백"]
];
const colors=["민트","코랄","블루"];
const options=["이속","추가 드롭","채굴 속도","추가 드롭","봇짐"];
// Keep the original fifteen IDs aligned with their slot and colour.
export const samples=Array.from({length:45},(_,id)=>{
  const slot=Math.floor(id%15/3),color=id%3,style=Math.floor(id/15);
  const bonus=[[5,10,15],[4,8,12],[15,35,60],[2,5,8],[3,6,10]][slot][style];
  return {slot,style,name:colors[color]+" "+designs[slot][style],color:["#239e84","#df634e","#486bd0"][color],
    price:[3000,12000,30000][style]+slot*500,bonus,option:options[slot]+" +"+bonus+(slot===4?"칸":"%")};
});

export interface Wardrobe {owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=samples.map((_,i)=>i).filter(i=>Array.isArray(saved?.owned)&&saved.owned.includes(i));
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe){
  return '<h3>시즌 상점 · 구매 즉시 장착</h3>'+[1,0,3,4,2].map(slot=>
    '<strong>'+slots[slot]+'</strong><div class="rack">'+samples.map(({slot:k,name,color,price,option,style},id)=>{
      if(slot!==k)return "";
      const active=selected[k]===id&&equipped[k];
      return `<button data-sample="${id}" aria-pressed="${active}"><i style="background:${color}"></i>${name}<small>${["기본","고급","특급"][style]} · ${option}</small><small>${price.toLocaleString("ko-KR")}원 · ${active?"해제":owned.includes(id)?"장착":"구매"}</small></button>`;
    }).join("")+"</div>").join("");
}
