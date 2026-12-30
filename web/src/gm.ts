import {gmError} from "./gmErrors";
import {unavailable} from "./compatibility";
import {available,db,remote} from "./online";
import {isAdmin} from "./wardrobe";
import {byKey,channels,type Source} from "./itemDistribution";
import {endCourse} from "./grid";

// The rule-based planner is local only. Online plans are bound to the authenticated GM by the database.
async function requestPlan(action:string,raw:string,id?:string){
  if(!available("gm"))throw Error(unavailable);
  const {data,error}=await db.functions.invoke("gm-ai",{body:{action,raw,id}});
  if(error||!data)throw Error(gmError(error?.context?.status,error?.message));
  if(action!=="plan")window.dispatchEvent(new Event("ajit:sync"));
  return data as Plan;
}
export const functions=["buildHouse","clearPlot","grantMoney","grantItem","setItemDistribution","closeAuction","sendNotice"] as const;
export const materials=["빨간","황토","청색","대리석","유리","크리스탈"];
const sources:Record<string,Source>={상점:"shop",채굴:"mine",상자:"box",운영자:"admin",이벤트:"event"};
export function plan(raw:string,me:string){
  const s=raw.replace(/^\/?(?:대화형\s*AI)?\s*/i,"").trim();
  const common={planId:crypto.randomUUID(),at:Date.now(),raw};
  const lot=s.match(/(\d+)번\s*(?:팸\s*)?부지/),level=s.match(/(\d+)층/);
  if(lot&&+lot[1]>=1&&+lot[1]<=50){
    const plot=+lot[1];
    if(/철거|삭제/.test(s))return {...common,fn:functions[1],plot,summary:plot+"번 건물 철거 · 창고로 반환"};
    const brick=materials.findIndex(v=>s.includes(v)),floors=Number(level?.[1]);
    if(brick>=0&&floors>=1&&floors<=5)return {...common,fn:functions[0],plot,brick,floors,summary:plot+"번 부지 · "+materials[brick]+"벽돌 "+floors+"층 ("+endCourse(floors)+"장) 생성"};
  }
  const money=s.match(/^(\S+)\s+([+-]?[\d,]+)원?\s*(지급|차감)$/);
  if(money){
    const amount=Number(money[2].replaceAll(",",""))*(money[3]==="차감"?-1:1);
    if(Number.isSafeInteger(amount)&&amount&&Math.abs(amount)<=10000000)return {...common,fn:functions[2],userId:money[1]==="나"?me:money[1],amount,summary:money[1]+" 잔액 "+amount+"원 변동"};
  }
  const grant=s.match(/^(\S+)\s+([\w:]+)\s+(\d+)개?\s*지급$/);
  if(grant&&byKey.has(grant[2])&&+grant[3]>=1&&+grant[3]<=100)return {...common,fn:functions[3],userId:grant[1]==="나"?me:grant[1],itemId:grant[2],qty:+grant[3],summary:s};
  const flags=s.match(/^([\w:]+)\s+(상점|채굴|상자|운영자|이벤트)\s*(켜기|끄기)$/);
  if(flags&&byKey.has(flags[1])&&channels.includes(sources[flags[2]]))return {...common,fn:functions[4],itemId:flags[1],source:sources[flags[2]],on:flags[3]==="켜기",summary:s};
  if(/^경매\s*마감$/.test(s))return {...common,fn:functions[5],summary:"이번 달 부지 경매 정산"};
  if(/^공지 .{1,100}$/.test(s))return {...common,fn:functions[6],body:s.slice(3),summary:s};
  throw Error("지원하는 작업과 수량을 확인하세요.");
}
export type Plan=ReturnType<typeof plan>;
export function assistant(raw:string,actor:string,name:string,execute:(p:Plan)=>Promise<()=>void>){
  if(!isAdmin())return;
  const d=document.createElement("dialog");d.className="gm-plan";
  d.innerHTML='<h3>운영자 도우미 · 로컬 미리보기</h3><input maxlength="120" placeholder="명령 입력"><select><option>1번 팸부지에 빨간벽돌 1층건물 만들어줘</option><option>1번 부지 철거</option><option>나 10000원 지급</option><option>나 brick 10개 지급</option><option>brick 상점 끄기</option><option>경매 마감</option><option>공지 반가워요!</option></select><p></p><button>취소</button> <button>계획 확인</button>';
  const input=d.querySelector("input")!,select=d.querySelector("select")!,msg=d.querySelector("p")!,[cancel,ok]=d.querySelectorAll("button");
  input.value=raw||select.value;select.onchange=()=>input.value=select.value;
  cancel.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  const audit="ajit.gm.audit";
  function log(p:Plan,event:string,before?:unknown){
    const history=JSON.parse(localStorage.getItem(audit)??"[]");
    localStorage.setItem(audit,JSON.stringify([...history,{actor,event,p,before,time:Date.now()}].slice(-12)));
  }
  let pending:Plan|undefined,undo:(()=>void)|undefined;
  if(remote.active)d.querySelector("h3")!.textContent="운영자 도우미 · 온라인";
  ok.onclick=async()=>{
    if(ok.disabled)return;
    ok.disabled=true;
    if(!isAdmin())return d.close();
    try{
      if(!pending){
        pending=remote.active?await requestPlan("plan",input.value):plan(input.value,name);msg.textContent=pending.summary;
        if(pending.fn==="grantMoney"||pending.fn==="grantItem")msg.style.color="#ab2525";
        ok.textContent="적용";input.disabled=select.disabled=true;return;
      }
      const p=pending;
      if(remote.active){
        await requestPlan(undo?"undo":"apply","",p.planId);
        if(undo||p.fn==="closeAuction"){d.close();return}
        undo=()=>{};msg.textContent="적용 완료 · "+p.summary;
        cancel.textContent="닫기";ok.textContent="되돌리기";return;
      }
      if(undo){undo();log(p,"undo");d.close();return}
      ok.disabled=cancel.disabled=true;
      undo=await execute(p);
      try{log(p,"apply",(undo as {before?:unknown}).before)}catch(err){undo();undo=undefined;throw err}
      msg.textContent="적용 완료 · "+p.summary;cancel.textContent="닫기";ok.textContent="되돌리기";
    }catch(err){msg.textContent=(err as Error).message}
    finally{ok.disabled=cancel.disabled=false}
  };
  if(raw)ok.click();
}
