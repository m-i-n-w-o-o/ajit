import {unavailable} from "./compatibility";
import {countdown} from "./membership";
import {available,db,remote,rpc} from "./online";
import {byKey} from "./itemDistribution";
import {panel} from "./neighbours";
import {bidStep,won} from "./economy";
import {channel} from "./beta";

const name=(s:string)=>byKey.get(s)?.name??s;
export async function town(tab:string,peer="",refresh=true){
  const {d,p,button,foot}=panel("온라인 · "+tab,"동기화 중…");
  button("닫기");
  const host=document.createElement("section");foot.before(host);
  const line=(text:string)=>{
    const el=document.createElement("p");el.textContent=text;host.append(el);
  };
  const pick=document.createElement("select");
  const row=(label:string,op:string,target:string|null=null,item:()=>string|null=()=>null,quantity?:number)=>{
    const input=document.createElement("input");
    input.type="number";input.min=String(quantity);input.value=String(quantity);input.setAttribute("aria-label",label+" 수량 또는 원화");
    const b=button(label,async()=>{
      if(b.disabled)return;
      b.disabled=true;
      try{
        await rpc("market_action",{op,target,sku:item(),amount:quantity?+input.value:0});
        window.dispatchEvent(new Event("ajit:sync"));
        d.close();void town(tab,"",false);
      }catch(e){p.textContent=(e as Error).message;b.disabled=false}
    });
    if(op==="family"&&!available("createFamily")){b.disabled=true;b.textContent="팸 개설 · "+unavailable}
    const form=document.createElement("div");form.className="town-action";
    if(quantity)form.append(input);form.append(b);host.append(form);
  };
  try{
    if(refresh)await rpc("market_action",{op:"refresh"});
    const me=await rpc("my_profile");
    p.textContent=channel+" · "+won(me.money);
    const items=me.items.filter((i:{item_id:string})=>byKey.has(i.item_id));
    for(const v of items)pick.add(new Option(name(v.item_id)+" × "+v.qty,v.item_id));
    if(tab==="팸·부지"){
      const data=await rpc("family_status"),end=performance.now()+data.remaining;

      const field=document.createElement("input");host.append(field);
      if(data.id&&!data.leader){
        field.remove();line(data.name+" · 팸장만 입찰할 수 있어요.");
      }else if(data.id){
        field.placeholder="부지 번호 1~50";field.type="number";field.min="1";field.max="50";
        line(data.name+" · 신청 순서대로 3지망까지 예치합니다.");
        row("입찰","plot",null,()=>field.value,10000);
      }else{
        field.placeholder="팸 이름";field.maxLength=16;
        row("팸 개설 · 50,000원","family",null,()=>field.value);
        const families=await db.from("families").select("id,name").order("name");
        for(const fam of families.data??[]){
          const join=button(fam.name+" 가입",async()=>{
            join.disabled=true;
            try{
              await rpc("family_action",{op:"join",target:fam.id});
              d.close();window.dispatchEvent(new Event("ajit:sync"));
            }catch(e){p.textContent=(e as Error).message;join.disabled=false}
          });
          host.append(join);
        }
      }
      if(!data.id&&end>performance.now()){
        const controls=host.querySelectorAll<HTMLButtonElement|HTMLInputElement>("input,button");
        controls.forEach(b=>b.disabled=true);
        countdown(host,()=>end-performance.now(),()=>controls.forEach(b=>b.disabled=false));
      }
      const {data:plots}=await db.from("plots").select("plot_no,winning_bid,families(name)").not("family_id","is",null);
      for(const lot of plots??[])line(lot.plot_no+"번 · "+(lot.families as any)?.name+" · "+won(lot.winning_bid));
    }else if(tab==="거래"){
      const {data}=await db.from("deals").select("*").eq("status","open");
      if(!data?.length){
        if(peer)row("거래 요청","invite",peer);
        else line("가까운 캐릭터를 눌러 거래 요청을 보내세요.");
      }
      for(const v of data??[]){
        const left=v.user_a===remote.id;
        for(const first of [left,!left]){
          const offer=first?v.offer_a:v.offer_b;
          line((first===left?"내 거래":"상대방")+" · "+(Object.entries(offer).map(([id,n])=>name(id)+" × "+n).join(", ")||"없음")+((first?v.approve_a:v.approve_b)?" ✓":""));
        }
        host.append(pick);if(items.length)row("조건 변경","offer",v.id,()=>pick.value,1);
        row("승인","approve",v.id,()=>v.revision);row("거절","cancel",v.id);
      }
    }else{
      if(items.length){
        host.append(pick);line("시작가는 기준가의 30% 이상 · 24시간 · 낙찰 수수료 5%");
        row("등록","list",null,()=>pick.value,Math.ceil((byKey.get(pick.value)?.cost??1)*.3));
      }
      const {data}=await db.from("exchange_lots").select("*").order("ends");
      for(const v of data??[]){
        line(name(v.item)+" · "+won(v.current_price)+" · "+new Date(v.ends).toLocaleString("ko-KR"));
        if(v.seller!==remote.id)row("입찰","bid",v.id,()=>null,v.current_price+bidStep(v.current_price));
      }
    }
    button("새로고침",()=>{d.close();void town(tab,peer)});
  }catch(e){p.textContent=(e as Error).message}
}
