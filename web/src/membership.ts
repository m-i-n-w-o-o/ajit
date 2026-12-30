export const lockout=12*3600000;
export const waitText="팸을 탈퇴한 뒤 12시간 동안은 다른 팸에 가입하거나 새 팸을 만들 수 없어요.";
export function clock(ms:number){
  const s=Math.max(0,Math.ceil(ms/1000));
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":");
}
export function countdown(parent:HTMLElement,left:()=>number,onReady?:()=>void){
  if(left()<=0)return;
  const el=document.createElement("output");el.className="family-delay";parent.append(el);
  const update=()=>{
    const ms=left();
    if(!el.isConnected||ms<=0){el.remove();clearInterval(timer);if(ms<=0)onReady?.();return}
    el.textContent=waitText+" 남은 시간 "+clock(ms);
  };
  const timer=setInterval(update,1000);update();
}
export function departure(leader:boolean,remaining:number){
  return leader&&remaining===0?"dissolve":"leave";
}
