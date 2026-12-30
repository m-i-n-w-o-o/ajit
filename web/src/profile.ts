import {fees,profileSlots,statNames} from "./classification";
import {samples,slots,stats,description} from "./gear";
import {nicknameError,type Profile} from "./session";
import {won} from "./economy";
import {faceNames,looks} from "./itemNames";
import type {Person} from "./market";
import {isAdmin,type Wardrobe} from "./wardrobe";
import "./profile.css";

function pants(color:string){
  return '<svg viewBox="0 0 50 50"><path fill="'+color+'" stroke="#684937" stroke-width="2" d="M10 6H40L44 44H30L25 19 20 44H6Z"/><path fill="none" stroke="#fffc" stroke-width="2" d="M11 11H39M10 20Q17 19 17 11M40 20Q33 19 33 11M8 39H20M30 39H42"/></svg>';
}
export function showProfile(host:HTMLElement,p:Person,account:Profile,money:number,edit:()=>void){
  const values=isAdmin()?statNames.map(()=>"MAX"):stats(p.gear);
  const tiles=profileSlots.map(slot=>{
    const id=p.gear.selected[slot],item=p.gear.equipped[slot]&&samples[id];
    const name=slots[slot];
    const label=item?item.name+" · "+description(id):name+" 미착용";
    const image=!item?name:slot===11?pants(item.color):'<img src="./thumbs/i-'+id+'.webp" alt="'+item.name+'">';
    return '<button data-slot="'+slot+'" title="'+label+'" aria-label="'+name+'">'+image+'</button>';
  });
  host.classList.add("passport");
  host.innerHTML=`<div class="identity-card"><canvas class="full-body on-stone" width="384" height="384"></canvas>
  <strong>${p.name} <button id="edit-name" aria-label="닉네임 변경">✎</button></strong>
  <div><span>★ Lv.${p.level}</span><span>⚑ ${p.family||"—"}</span></div>
  <span>⌖ ${account.province} ${account.city}</span><span>🪙 ${won(money)}</span></div>
  <div class="loadout"><b>착용 장비</b><div class="outfit-grid">${tiles.join("")}</div>
  <b>내 능력치</b><div class="attributes">${statNames.map((s,i)=>'<span>'+["🥾","⛏️","🍀","🛡️"][i]+' '+s+' +'+values[i]+'</span>').join("")}</div>
  <footer><button data-fam="wallet">내 쿠폰</button><button data-fam="report">신고</button></footer>
  <output hidden></output></div>`;
  host.querySelector<HTMLButtonElement>("#edit-name")!.onclick=edit;
  const tip=host.querySelector("output")!;
  host.querySelectorAll<HTMLButtonElement>("[data-slot]").forEach(b=>b.onclick=()=>{tip.textContent=b.title;tip.hidden=false});
  tip.onclick=()=>tip.hidden=true;
}
export function personalize(host:HTMLElement,w:Wardrobe,save:()=>void){
  const form=document.createElement("div");
  form.className="look-pickers";
  for(const key of ["skin","face"] as const){
    const list=key==="skin"?["살구","꿀빛","구리빛","밤색"]:faceNames;
    const select=document.createElement("select");
    list.forEach((name,i)=>select.add(new Option(name,String(i))));
    select.value=String(w[key]??0);
    if(key==="skin"){
      const info=document.createElement("small");info.textContent="피부색은 상점의 '피부색 변경권'으로 변경할 수 있어요.";
      select.disabled=true;host.querySelector("h3")!.after(info);
    }
    select.onchange=()=>{if(key==="skin")return;w[key]=+select.value;save()};
    const label=document.createElement("label");
    label.textContent=key==="skin"?"피부 톤":"표정";
    label.append(select);form.append(label);
  }
  host.querySelector("h3")!.after(form);
}
export function editName(profile:Profile,money:number,taken:(name:string)=>boolean,submit:(name:string)=>void){
  const dialog=document.createElement("dialog");
  dialog.className="channel-dialog name-change";
  dialog.innerHTML='<h3>닉네임 변경</h3><input maxlength="8" placeholder="새 닉네임"><p></p><button>취소</button> <button>변경</button>';
  const input=dialog.querySelector("input")!,message=dialog.querySelector("p")!;
  const [cancel,confirm]=dialog.querySelectorAll("button");
  const name=()=>input.value.trim().normalize("NFKC");
  const validate=()=>{
    const error=profile.nameChanges?"닉네임 변경권 · 인앱 "+won(fees.paidNickname)+" (준비 중)":
      money<fees.nickname?"원화가 부족해요":nicknameError(name(),localStorage.getItem("ajit.phase1.session")??"")||
      (profile.nickname===name()||taken(name())?"이미 사용 중인 닉네임이에요.":"");
    confirm.disabled=!!error;
    message.textContent=error||"변경 시 "+won(fees.nickname)+"이 차감돼요.";
    return !error;
  };
  input.oninput=validate;validate();
  cancel.onclick=()=>dialog.close();
  confirm.onclick=()=>{if(validate()){submit(name());dialog.close()}};
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}

const symbols=[
  '<circle cx="16" cy="16" r="13"/><path d="M10 13v2m12-2v2m-12 5q6 7 12 0" stroke-width="3" stroke="var(--icon)" fill="none"/>',
  '<circle cx="6" cy="12" r="4"/><circle cx="26" cy="12" r="4"/><rect x="0" y="18" width="32" height="10" rx="5"/><circle cx="16" cy="9" r="6"/><rect x="9" y="16" width="14" height="13" rx="5" stroke="var(--icon)"/>',
  '<circle cx="9" cy="9" r="6"/><circle cx="23" cy="9" r="6"/><rect x="1" y="17" width="14" height="12" rx="5"/><rect x="17" y="17" width="14" height="12" rx="5"/>',
  '<path d="M2 6Q10 4 15 8V28Q10 24 2 26ZM30 6Q22 4 17 8V28Q22 24 30 26Z"/>',
  '<path fill-rule="evenodd" d="M13 1h6l1 5 4 1 4-2 3 6-4 3v4l4 3-3 6-5-2-3 2-1 4h-6l-1-4-4-2-4 2-3-6 4-3v-4l-4-3 3-6 4 2 4-1ZM10 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0"/>',
  '<path fill-rule="evenodd" d="M14 14A9 9 0 1 1 19 19L9 30H2V23ZM19 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0"/>'
];
export const indexIcon=(i:number,active:boolean)=>'<i><svg viewBox="0 0 32 32" style="--icon:'+(active?"#fff3d7":"#778959")+'" fill="currentColor">'+symbols[i]+'</svg></i>';
