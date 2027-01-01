import {tools,toolTiers,firstTool} from "./tools.ts";
import {points,records,gmOnly} from "./classification";
import {samples,operatorIds,slots,shopName} from "./gear";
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
    const {slot,price,option}=samples[id],name=shopName(id);
    const active=selected[slot]===id&&equipped[slot];
    const label=price.toLocaleString("ko-KR")+"원";
    return `<button data-sample="${id}" aria-pressed="${active}" title="${name} · ${option}" aria-label="${name} · ${option} · ${label} ${active?"해제":owned.includes(id)?"장착":"구매"}"><strong class="shop-name"${name.length>=14?' data-long':""}>${name}</strong><img loading="lazy" src="${import.meta.env.BASE_URL}thumbs/i-${id}.webp" alt=""><span class="price">판매가　${label}</span></button>`;
  };
  const groups=[[10,3,4,9,5],[2],[1,11,0,7,8],[6]];

  const order=groups[category];
  const cards=samples.map((_,id)=>id)
    .filter(id=>id<firstTool&&order.includes(samples[id].slot)&&direct(id)&&!operatorIds.includes(id))
    .sort((a,b)=>points(records.get("i:"+a)!.grade)-points(records.get("i:"+b)!.grade)||samples[a].price-samples[b].price||
      order.indexOf(samples[a].slot)-order.indexOf(samples[b].slot)).map(card);
  const sheet=category===1&&tools.some(t=>direct(t.id))?'<section class="tool-sheet"><b>스윙 도구</b>'+tools.filter(t=>!t.tier).map(t=>'<b>'+t.kind+'</b>').join("")+
    toolTiers.map((tier,n)=>`<strong>${tier}<small>${tools[n].price.toLocaleString()}원</small></strong>`+
      tools.filter(t=>t.tier===n).map(t=>direct(t.id)?`<button data-sample="${t.id}" title="${t.material}" aria-pressed="${equipped[2]&&selected[2]===t.id}"><img src="${import.meta.env.BASE_URL}thumbs/i-${t.id}.webp" alt="${t.name}"></button>`:"<span></span>").join("")).join("")+'</section>':"";
  return sheet+'<div class="rack">'+cards.join("")+'</div>';

}
