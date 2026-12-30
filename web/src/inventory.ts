import {samples} from "./wardrobe";
import {goods,bricks,expansionPrices,won} from "./economy";
import type {GameSnapshot,ResourceStack} from "./types";

const paths:Record<string,string>={
 book:"M5 3H20V18H6Q2 20 6 21H20M5 3V18M9 4V17",
 audio:"M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19",
 settings:"M10 2h4l1 3 3 1 3-1 2 4-3 2v3l2 2-2 4-4-1-2 3h-4l-2-3-4 1-2-4 2-2v-3L1 9l2-4 3 1 3-1ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
 network:"M9 2h6v5H9ZM2 16h6v5H2ZM16 16h6v5h-6ZM12 7v5M5 16v-4h14v4",
 key:"M11 13 3 21M5 19l-2-2M8 16l-2-2M22 8a6 6 0 1 1-12 0 6 6 0 1 1 12 0",
 hammer:"M3 19 13 9m-5-2 5-5 9 9-5 5ZM11 21h11",
 bike:"M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M23 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8 3 8H5l11-8 3 8-4-11h-3M7 8h4",
 wing:"M12 18C3 17 4 10 2 4L9 8L12 13L15 8L22 4C20 10 21 17 12 18Z",
 estate:"M3 21h18M5 21V5l9-2v18m0-13h5v13M8 8h3M8 12h3M8 16h3",
 group:"M15 21v-2a6 6 0 00-12 0v2M13 7a4 4 0 11-8 0 4 4 0 018 0M17 4a4 4 0 010 7m0 3a5 5 0 014 5v2",
 next:"M9 6l6 6-6 6",ticket:"M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4ZM15 6v2m0 3v2m0 3v2",
 bag:"M8 7V5a4 4 0 0 1 8 0v2 M5 8Q12 4 19 8L21 19Q21 22 17 22H7Q3 22 3 19Z M7 18v-5h10v5Z",
 bank:"M2 9L12 3 22 9Z M5 12v6m5-6v6m5-6v6m5-6v6M2 21h20",
 shop:"M4 11v10h16V11M2 10l3-7h14l3 7Q20 14 17 10Q14 14 12 10Q9 14 7 10Q4 14 2 10M9 21v-6h6v6",
 chat:"M3 4h18v13H10l-6 4v-4H3Z M7 9h10M7 12h6",
 report:"M5 22V4Q8 1 13 4T21 4V14Q18 16 13 14T5 14",
 shoes:"M3 4h7v8l10 3 1 5H3Z M4 17h16",
 shirt:"M8 3Q12 9 16 3L22 7 19 12 17 11V21H7V11L5 12 2 7Z",
 tool:"M4 21L17 4M7 4Q15 2 21 13",
 jump:"M12 20V4M4 12L12 4 20 12",
 smile:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 10v1m8-1v1M8 15q4 4 8 0",
 star:"M12 2L15 9 22 12 15 15 12 22 9 15 2 12 9 9Z",
 build:"M2 5h20v14H2Z M2 12h20M12 5v7M7 12v7M17 12v7",
}
export const icon=(name:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
import {brickIcon} from "./clay";
import {relief} from "./folderIcons";
export function picture(key:string,n:number){
  const k=key as ResourceStack["kind"],c=goods[k]?.[2];
  const image=key==="family"?'<img src="'+import.meta.env.BASE_URL+'thumbs/family.webp" alt="팸 만들기 구매권">':key.startsWith("i:")?'<img data-thumb="'+key.slice(2)+'" alt="">':
    key.startsWith("b:")?'<span style="color:'+["","#925633","#bb7b37","#489e91","#a7bcca","#efb434"][+key.slice(2)]+'">'+relief("gift")+'</span>':
    bricks.includes(k)?brickIcon(c,k==="brick"):
    '<span style="color:'+c+'">'+(k==="stone"||k==="gold"?relief("gem"):k==="weed"||k==="ginseng"?relief("leaf"):
    '<svg viewBox="0 0 36 36" fill="currentColor" stroke="#543e25" stroke-width="2"><path fill="none" d="M4 8L32 30M32 8L4 30M2 19H34M13 1L18 9L23 1"/><ellipse cx="18" cy="20" rx="10" ry="13"/><path d="M18 8V33"/></svg>')+'</span>';
  return image+'<b>'+n.toLocaleString()+'</b>';
}
export function inventory(s:GameSnapshot,dual:boolean,selected:number,category:number){
  if(dual){
    const source=category?s.bank:s.backpack;
    const rows=source.map((item,i)=>`<div class="ledger-row">
      <img class="ore" src="${import.meta.env.BASE_URL}thumbs/${item.kind}.webp" alt="">
      <strong>${goods[item.kind][0]}<small>${item.amount.toLocaleString()}개</small></strong>
      <span class="price">${won(goods[item.kind][1])} / 개</span>
      <button data-move="${i}" data-bank="${!!category}">${category?"꺼내기":"보관"}</button></div>`).join("");
    return `<div class="ledger-head"><strong>${category?"보관함":"은행 · 입고"}　${source.length} / ${category?s.capacity:s.packSize}</strong><span class="price">${won(s.money)}</span></div>
      ${rows||"<p>보관 중인 자원이 없어요.</p>"}
      <button class="primary-button wide" data-action="deposit">일괄 보관</button>
      <button class="expand" data-action="expand" ${s.capacity>=130?"disabled":""}>${s.capacity>=130?"확장 완료":"+10칸 · "+won(expansionPrices[(s.capacity-100)/10])}　${(s.capacity-100)/10} / 3</button>`;
  }
  const rows:string[]=[];
  if(s.skinTickets&&!category)rows.push('<button data-use-skin title="피부색 변경권 사용">🎟 피부색 변경권 × '+s.skinTickets+'</button>');
  if(s.ticket&&!category)rows.push('<button data-use-pass title="팸 만들기 구매권 사용">'+picture("family",1)+'</button>');
  if(!category||category===2)s.backpack.forEach(({kind,amount},i)=>rows.push(`<button title="${goods[kind][0]}" data-inspect="${i}">${picture(kind,amount)}</button>`));
  if(!category||category===1)for(const id of new Set(s.wardrobe.owned))rows.push(`<button data-sample="${id}" title="${samples[id].name} · ${samples[id].option}">${picture("i:"+id,s.wardrobe.owned.filter(v=>v===id).length)}${s.wardrobe.selected[samples[id].slot]===id&&s.equipped[samples[id].slot]?'<small class="worn236">착용 중</small>':""}</button>`);
  if(!category||category===3)s.boxes.forEach((n,i)=>{if(n)rows.push(`<button data-box="${i+1}" title="+${i+1} 행운상자">${picture("b:"+(i+1),n)}</button>`)});
  const equip=[3,10,1,2,0,5].map((slot,i)=>{
    const id=s.wardrobe.selected[slot],on=s.equipped[slot]&&id>=0;
    return `<button aria-label="${["모자","안경","옷","도구","신발","날개"][i]}" data-gear="${slot}" aria-pressed="${!!on}" ${id>=0||slot<3?"":"disabled"}>${on?picture("i:"+id,1):[relief("hat"),'<svg viewBox="0 0 32 32" stroke="currentColor" fill="none"><circle cx="9" cy="18" r="6"/><circle cx="23" cy="18" r="6"/><path d="M15 18H17M3 18L7 8H10M29 18L25 8H22"/></svg>',relief("coat"),icon("tool"),icon("shoes"),icon("wing")][i]}</button>`;
  }).join("");
  const item=s.backpack[selected];
  return `<div class="closet"><canvas id="mannequin" width="300" height="300"></canvas>${equip}</div>
    <div class="stacks">${rows.join("")}${"<i></i>".repeat(Math.max(0,20-rows.length))}</div>
    ${item?`<div class="inspect">${goods[item.kind][0]} · ${won(goods[item.kind][1])} <button data-move="${selected}">은행 보관</button><button data-inspect="-1">닫기</button></div>`:""}`;
}
