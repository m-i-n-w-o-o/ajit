import {outfits} from "./setRack.ts";
import {tools,firstTool} from "./tools.ts";
import {points,records,gmOnly} from "./classification.ts";
import {samples,operatorIds,slots,shopName} from "./gear.ts";
import {enabled,gearPrice} from "./itemDistribution.ts";
export * from "./gear.ts";
export const direct=(id:number)=>enabled("i:"+id,"shop");
// Preview roles are provisioned outside character creation. Production fails closed
// until the authenticated server provides verified roles and command handlers.
let admin=false;
export function configureRole(verified:boolean){admin=verified}
export const isAdmin=()=>admin;
export function canUse(id:number){return !gmOnly("i:"+id)||isAdmin()}
export const hasWings=(w:Wardrobe)=>w.equipped[5]&&w.owned.includes(w.selected[5])&&samples[w.selected[5]]?.slot===5&&canUse(w.selected[5]);

export interface Wardrobe {eyes?:number;eyeColor?:number;hairStyle?:number;hairColor?:number;mouth?:number;faceShape?:number;hair?:number;basic?:number;skin?:number;face?:number;owned:number[]; selected:number[]; equipped:boolean[]}
export function wardrobe(saved?:Wardrobe):Wardrobe{
  const owned=Array.isArray(saved?.owned)?saved.owned.filter(i=>!!samples[i]&&canUse(i)):[];
  const selected=slots.map((_,i)=>owned.find(id=>samples[id].slot===i&&saved?.selected?.[i]===id)??-1);
  return {eyes:saved?.eyes,eyeColor:saved?.eyeColor,hairStyle:saved?.hairStyle,hairColor:saved?.hairColor,mouth:saved?.mouth,faceShape:saved?.faceShape,hair:saved?.hair,basic:saved?.basic,skin:saved?.skin,face:saved?.face,owned,selected,equipped:slots.map((_,i)=>saved?.equipped?.[i]??(i===2))};
}

export function displayRack({owned,selected,equipped}:Wardrobe,category:number,focus=-1){
  if(category>=4)return '<section id="supplies"></section>';
  if(category===2){
    const doll=(i:number)=>'<canvas data-doll="'+i+'" width="200" height="200" class="full-body"></canvas>';
    const set=outfits[focus];
    const total=(ids:number[])=>ids.every(direct)?ids.reduce((sum,id)=>sum+(isAdmin()?0:gearPrice(id)!),0).toLocaleString()+"원":"개별 획득";
    if(!set)return '<div class="outfits">'+outfits.map((s,i)=>`<button data-outfit="${i}" data-set="${s.setId}">${doll(i)}<span>${s.grade}<strong>${s.label}</strong>${total(s.ids)}</span></button>`).join("")+'</div>';
    return '<div class="set-view"><aside>'+doll(focus)+set.label+'<button data-outfit="-1">목록</button></aside><section>'+set.ids.map(id=>{
      const item=samples[id],have=owned.includes(id),active=selected[item.slot]===id&&equipped[item.slot];
      const buy=item.slot!==2&&direct(id);
      return `<button data-sample="${id}" ${buy||have?"":"disabled"}>${shopName(id)} <b>${have?active?"해제":"장착":buy?(isAdmin()?0:gearPrice(id)!).toLocaleString()+"원":gearPrice(id)===undefined?"온라인 미지원":"별도 획득"}</b></button>`;
    }).join("")+'</section></div>';
  }
  const card=(id:number)=>{
    const {slot,option}=samples[id],name=shopName(id),price=isAdmin()?0:gearPrice(id)!;
    const active=selected[slot]===id&&equipped[slot];
    const label=price.toLocaleString("ko-KR")+"원";
    return `<button data-sample="${id}" aria-pressed="${active}" title="${name} · ${option}" aria-label="${name} · ${option} · ${label} ${active?"해제":owned.includes(id)?"장착":"구매"}"><strong class="shop-name"${name.length>=14?' data-long':""}>${name}</strong><img loading="lazy" src="${import.meta.env?.BASE_URL??"./"}thumbs/i-${id>=423?377+(id-423)%2: id}.webp" alt=""><span class="price">판매가　${label}</span></button>`;
  };
  const groups=[[10,3,4,9,5],[],[1,11,0,7,8],[6]];

  const order=groups[category];
  const cards=samples.map((_,id)=>id)
    .filter(id=>(id<firstTool||id>=423)&&order.includes(samples[id].slot)&&direct(id)&&!operatorIds.includes(id))
    .sort((a,b)=>points(records.get("i:"+a)!.grade)-points(records.get("i:"+b)!.grade)||gearPrice(a)!-gearPrice(b)!||
      order.indexOf(samples[a].slot)-order.indexOf(samples[b].slot)).map(card);
  const sheet=category===1?'<h3>채굴도구</h3><section class="tool-sheet">'+tools.filter(t=>direct(t.id)).map(t=>
    `<button data-sample="${t.id}" aria-pressed="${equipped[2]&&selected[2]===t.id}"><img src="${import.meta.env?.BASE_URL??"./"}thumbs/i-${t.id}.webp" alt=""><b>${t.name}</b><small>${t.grade}등급 Lv.${t.tier+1} · +${t.power}%</small>${(isAdmin()?0:gearPrice(t.id)!).toLocaleString()}원</button>`).join("")+'</section>':"";
  return sheet+'<div class="rack">'+cards.join("")+'</div>';

}
