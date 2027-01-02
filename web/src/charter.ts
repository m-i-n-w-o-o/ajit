import {charterPrice} from "./plots";
import "./charter.css";
import {sites} from "./frontage";
import {campus as site} from "./council";
const markers=[["상점",...sites.shop],["가구점",...sites.furniture],["은행",...sites.bank],["경매장",...sites.auction],["의회",site.x,site.z]] as const;
export const charterLabel=(tier:number,ticket:boolean)=>"팸 개설하기 · "+charterPrice(tier,ticket).toLocaleString("ko-KR")+"원";

type Lot={x:number;z:number;id:string;number:number;owner:string};
const materials=["나무","철판","네온"];
export function openCharter(lots:Lot[],ticket:boolean,submit:(name:string,id:string,tier:number,approval:boolean)=>Promise<string>){
  const d=document.createElement("dialog");
  d.id="charter";
  d.setAttribute("aria-label","팸 개설 · 건설");
  d.innerHTML=`<header><b>팸 개설 · 건설</b><button aria-label="닫기">×</button></header>
    <section><div class="plot-preview"><div class="lots"><span>광장</span>${markers.map(([label,x,z])=>`<em style="left:${50+x*.43}%;top:${50+z*.43}%">${label}</em>`).join("")}</div><i></i></div><aside>
    <div class="garden"><b class="standing"></b></div>
    <nav>${materials.map((m,i)=>`<button><small>${["무료","+5만","+15만"][i]}</small><b class="standing" data-tier="${i}"></b>${m}</button>`).join("")}</nav><label>팸 이름<input maxlength="16" placeholder="팸 이름을 입력하세요" autocomplete="off"></label>
    가입 방식<div class="policy"><button>자동 승인</button><button>직접 승인</button></div>
    <output aria-live="polite"></output><footer><button>취소</button><button>팸 개설하기</button></footer></aside></section>`;
  const input=d.querySelector("input")!,out=d.querySelector("output")!,sign=d.querySelector<HTMLElement>(".garden b")!;
  const [cancel,ok]=d.querySelectorAll<HTMLButtonElement>("footer button");
  const tiers=d.querySelectorAll<HTMLButtonElement>("nav button"),policy=d.querySelectorAll<HTMLButtonElement>(".policy button");
  let selected=lots.find(p=>!p.owner),tier=0,approval=false;
  const pins=lots.map(p=>{
    const b=document.createElement("button");
    b.style.left=50+p.x*.45+"%";b.style.top=50+p.z*.45+"%";
    b.title=p.number+"번 "+p.owner;b.disabled=!!p.owner;
    b.textContent=String(p.number);
    b.onclick=()=>{selected=p;refresh()};
    d.querySelector(".lots")!.append(b);return b;
  });
  function refresh(){
    pins.forEach((b,i)=>b.setAttribute("aria-pressed",String(lots[i]===selected)));
    tiers.forEach((b,i)=>b.setAttribute("aria-pressed",String(tier===i)));
    policy.forEach((b,i)=>b.setAttribute("aria-pressed",String(approval===!!i)));
    sign.textContent=input.value.trim()||"우리 팸";sign.dataset.tier=String(tier);
    d.querySelector("i")!.textContent=selected?selected.number+"번 부지 선택됨":"빈 부지 없음";
    ok.textContent=charterLabel(tier,ticket);out.textContent="";
    ok.disabled=!selected||input.value.trim().length<2;
  }
  tiers.forEach((b,i)=>b.onclick=()=>{tier=i;refresh()});
  policy.forEach((b,i)=>b.onclick=()=>{approval=!!i;refresh()});
  input.oninput=refresh;
  ok.onclick=async()=>{
    if(!selected||ok.disabled)return;
    d.querySelector("section")!.inert=true;
    try{
      const error=await submit(input.value.trim(),selected.id,tier,approval);
      if(!error)d.close();else out.textContent=error;
    }finally{d.querySelector("section")!.inert=false}
  };
  d.querySelector("header button")!.addEventListener("click",()=>d.close());
  cancel.onclick=()=>d.close();d.onclose=()=>d.remove();
  document.body.append(d);refresh();d.showModal();
}
