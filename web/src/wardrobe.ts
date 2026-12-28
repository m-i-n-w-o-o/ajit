// Slot order matches the existing equipment controls.
export const slots=["신발","옷","곡괭이","모자","가방"];
export const samples=[
  ["민트 러너","코랄 러너","블루 러너"],
  ["민트 티","코랄 티","블루 티"],
  ["비취 곡괭이","구리 곡괭이","강철 곡괭이"],
  ["민트 볼캡","코랄 볼캡","블루 볼캡"],
  ["민트 배낭","코랄 배낭","블루 배낭"]
].flatMap((names,slot)=>names.map((name,i)=>({slot,name,color:["#239e84","#df634e","#486bd0"][i]})));

export interface Wardrobe {owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=samples.map((_,i)=>i).filter(i=>Array.isArray(saved?.owned)&&saved.owned.includes(i));
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe){
  return '<h3>무료 테스트 · 구매 즉시 장착</h3>'+[1,0,3,4,2].map(slot=>
    '<strong>'+slots[slot]+'</strong><div class="rack">'+samples.map(({slot:k,name,color},id)=>{
      if(slot!==k)return "";
      const active=selected[k]===id&&equipped[k];
      return `<button data-sample="${id}" aria-pressed="${active}"><i style="background:${color}"></i>${name}<small>0원 · ${active?"해제":owned.includes(id)?"장착":"구매"}</small></button>`;
    }).join("")+"</div>").join("");
}
