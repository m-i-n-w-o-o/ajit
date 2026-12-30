import {gmOnly} from "./classification";
import {samples,operatorIds,slots} from "./gear";
import {enabled} from "./itemDistribution";
export * from "./gear";
export const direct=(id:number)=>enabled("i:"+id,"shop");
// Preview roles are provisioned outside character creation. Production fails closed
// until the authenticated server provides verified roles and command handlers.
let admin=false;
export function configureRole(verified:boolean){admin=verified}
export const isAdmin=()=>admin;
export function canUse(id:number){return !gmOnly("i:"+id)||isAdmin()}
export const hasWings=(w:Wardrobe)=>w.equipped[5]&&w.owned.includes(w.selected[5])&&samples[w.selected[5]]?.slot===5&&canUse(w.selected[5]);

export interface Wardrobe {hair?:number;basic?:number;skin?:number;face?:number;owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=Array.isArray(saved?.owned)?saved.owned.filter(i=>!!samples[i]&&canUse(i)):[];
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {hair:saved?.hair,basic:saved?.basic,skin:saved?.skin,face:saved?.face,owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe,category:number){
  if(category===4)return '<section id="appearance-shop"></section>';
  const card=(id:number)=>{
    const {slot,name,price,option}=samples[id];
    const active=selected[slot]===id&&equipped[slot];
    const label=active?"해제":owned.includes(id)?"장착":price.toLocaleString("ko-KR")+"원";
    return `<button data-sample="${id}" aria-pressed="${active}" title="${name} · ${option}" aria-label="${name} · ${option} · ${label}"><img data-thumb="${id}" alt=""><span class="price">${label}</span></button>`;
  };
  const groups=[[10,3,4,9,5],[2],[1,0,7,8],[6]];
  // Show a mix of silhouettes before repeating the other gender's variants.
  const order=groups[category];
  const cards=samples.map((_,id)=>id)
    .filter(id=>order.includes(samples[id].slot)&&direct(id)&&!operatorIds.includes(id))
    .sort((a,b)=>samples[a].gender.localeCompare(samples[b].gender)||
      (samples[a].number??0)-(samples[b].number??0)||
      order.indexOf(samples[a].slot)-order.indexOf(samples[b].slot)).map(card);
  const admin=category===0&&canUse(operatorIds[0])&&operatorIds.some(direct)?`<h3>운영자 아이템 세트</h3>${operatorIds.every(direct)?'<button id="royal-set">풀세트 착용 · 0원</button>':""}<div class="rack">${operatorIds.filter(direct).map(card).join("")}</div>`:"";
  return '<div class="rack">'+cards.join("")+'</div>'+admin;
}
