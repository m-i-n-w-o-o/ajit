import {available,remote,rpc} from "./online";
import {panel} from "./neighbours";
import {won} from "./economy";
export function bindStorage(local:import("./localFinance").LocalFinance,body:HTMLElement,visit:()=>boolean,transfer:(bank:boolean,index:number)=>void){
  const left=body.querySelector<HTMLElement>(".pocket")!,right=body.querySelector<HTMLElement>(".vault")!;
  let drag:{id:number;button:HTMLElement;other:HTMLElement;ghost:HTMLElement;x:number;y:number}|undefined;
  const savings=body.querySelector(".cash-row span")!;
  if(!remote.active)savings.textContent="은행 예금 "+won(local.cash(0).deposit);
  else if(available("cashBank")){
    void rpc("cash_bank",{delta:0,request_id:null}).then(row=>{
      savings.textContent="은행 예금 "+won(row.deposit);
    }).catch(()=>{savings.textContent="은행 예금 조회 실패"});
  }
  function accepts(other:HTMLElement,e:PointerEvent){
    const target=document.elementFromPoint(e.clientX,e.clientY);
    return !!target&&other.contains(target)&&!!target.closest(".bag-list")&&!target.closest(".locked-slot");
  }
  function finish(){
    if(!drag)return;
    drag.other.classList.remove("drop-ready");drag.ghost.remove();drag=undefined;
  }
  body.onpointerdown=e=>{
    const b=(e.target as HTMLElement).closest<HTMLElement>("[data-transfer]");
    if(!b||drag||e.button!==0)return;
    e.preventDefault();body.setPointerCapture(e.pointerId);
    const ghost=b.querySelector("img")!.cloneNode() as HTMLElement;
    ghost.className="transfer-ghost";ghost.hidden=true;body.append(ghost);
    drag={button:b,id:e.pointerId,other:left.contains(b)?right:left,ghost,x:e.clientX,y:e.clientY};
  };
  body.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const r=body.getBoundingClientRect();
    drag.ghost.hidden=false;
    drag.ghost.style.left=e.clientX-r.left+"px";drag.ghost.style.top=e.clientY-r.top+"px";
    drag.other.classList.toggle("drop-ready",accepts(drag.other,e));
  };
  body.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {button,other,x,y}=drag;
    const drop=accepts(other,e);
    finish();
    if(drop||Math.hypot(e.clientX-x,e.clientY-y)<6)transfer(other===left,Number(button.dataset.transfer));
  };
  body.onpointercancel=body.onlostpointercapture=e=>{if(e.pointerId===drag?.id)finish()};
  const search=right.querySelector("input")!;
  search.oninput=()=>right.querySelectorAll<HTMLElement>("[data-transfer]").forEach(b=>b.hidden=!b.title.includes(search.value.trim()));
  body.querySelectorAll<HTMLButtonElement>("[data-cash]").forEach(b=>b.onclick=()=>void cashDialog(local,b.dataset.cash==="out",visit));
}
export async function cashDialog(local:import("./localFinance").LocalFinance,withdraw:boolean,visit:()=>boolean){
  if(!visit())return;
  const verb=withdraw?"출금":"입금";
  const {d,p,button,foot}=panel("은행 "+verb,"상점과 경매장에서는 보유 현금만 사용합니다.");
  d.classList.add("oak","cash-window");
  const section=document.createElement("section");foot.before(section);
  section.innerHTML='<strong>은행 예금 조회 준비 중</strong><input type="number" min="1" step="1" inputmode="numeric" placeholder="금액 (원)" aria-label="금액"><div></div><small></small><h3>최근 거래내역</h3>';
  const amount=section.querySelector("input")!,note=section.querySelector("small")!;
  let max=0,busy=false;
  for(const n of [10000,100000,0]){
    const b=document.createElement("button");b.textContent=n?"+"+n/10000+"만":"전액";
    b.onclick=()=>amount.value=String(n?Math.max(0,Number(amount.value))+n:max);
    section.querySelector("div")!.append(b);
  }
  button("닫기");
  const online=remote.active,request=crypto.randomUUID?.();
  const submit=button(verb,async()=>{
    const value=Number(amount.value);
    if(busy||!visit()||online!==remote.active||!available("cashBank"))return;
    if(!Number.isSafeInteger(value)||value<1||value>max){note.textContent="금액과 잔액을 확인해 주세요.";return}
    busy=submit.disabled=true;
    try{
      const delta=withdraw?-value:value;
      if(online){
        await rpc("cash_bank",{delta,request_id:request});
        window.dispatchEvent(new Event("ajit:sync"));
      }else local.cash(delta);
      d.close();
    }catch(e){if(!online)busy=submit.disabled=false;note.textContent=(e as Error).message+" 잔액을 다시 확인해 주세요."}
  });
  submit.disabled=true;
  if(online&&(!request||!available("cashBank"))){section.querySelectorAll("input,button").forEach(b=>b.setAttribute("disabled",""));note.textContent="서버 업데이트 전에는 입출금이 차단됩니다.";return}
  try{
    const row=online?await rpc("cash_bank",{delta:0,request_id:null}):local.cash(0);
    max=withdraw?row.deposit:row.money;
    section.querySelector("strong")!.textContent="보유 현금 "+won(row.money)+" · 은행 예금 "+won(row.deposit)+
      (online?"":" · 가방 "+local.bagSlots()+"칸");
    for(const entry of row.history){
      const line=document.createElement("p");line.textContent=new Date(entry.at).toLocaleString("ko-KR")+" · "+(entry.delta>0?"입금 ":"출금 ")+won(Math.abs(entry.delta));section.append(line);
    }
    submit.disabled=false;
  }catch(e){note.textContent=(e as Error).message}
}
