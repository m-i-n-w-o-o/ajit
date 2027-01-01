import {openCharter} from "./charter";
import {plotPositions} from "./plots";
import {thumb,exchange} from "./exchange";
import {unavailable} from "./compatibility";
import {countdown} from "./membership";
import {available,db,remote,rpc} from "./online";
import {byKey} from "./itemDistribution";
import {panel} from "./neighbours";
import {bidStep,won} from "./economy";
import {channel} from "./beta";

const name=(s:string)=>byKey.get(s)?.name??s;
export const familyGuide=`<div class="family-guide">
<details><summary>① 팸 개설 방법</summary>미가입 상태에서 50,000원을 준비하세요. 한글·영문·숫자 2~16자로 입력하고 개설을 누르면 서버가 중복·사칭 여부를 검사합니다. 운영진 사칭과 무단 상호 사용은 금지합니다. 땅콩 등록 상호는 독립점 점주 또는 프랜차이즈 본사 승인 후에만 표시할 수 있으며, 현재 자동 연동되지 않습니다.</details>
<details><summary>② 부지와 건축</summary>부지 없이 개설할 수 있어요. 팸장이 부동산에서 1~50번에 각 10,000원 이상, 최대 3지망까지 순서대로 예치합니다. 월간 부지 경매 낙찰 후 최대 5층까지 건축합니다. 좌우 인접 부지 연결 시 1층 도로는 비우고 2층 바닥부터 쌓으세요.</details>
<details><summary>③ 팸장 권한</summary>팸장은 부지 입찰과 건축·설정을 담당합니다. 가입 승인, 추방·직급, 공지와 운영 기능은 현재 서버가 제공하는 범위에서만 사용할 수 있어요. 탈퇴 전 다른 멤버가 있으면 위임하고 마지막 한 명이면 해산합니다.</details></div>`;
export async function town(tab:string,peer="",refresh=true){
  if(tab==="경매장")return exchange();
  const {d,p,button,foot}=panel("온라인 · "+tab,"동기화 중…");
  d.classList.add("oak","town-view");
  d.dataset.town=tab;d.querySelector("h2")!.textContent=tab==="거래"?"1:1 거래":"우리 팸";
  const close=button("×");close.setAttribute("aria-label","닫기");d.prepend(close);
  foot.append(p);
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
      if(op==="plot"&&!item()){p.textContent="지도에서 입찰할 부지를 선택해 주세요.";return}
      b.disabled=true;
      try{
        await rpc("market_action",{op,target,sku:item(),amount:quantity?+input.value:0});
        window.dispatchEvent(new Event("ajit:sync"));
        d.close();void town(tab,"",false);
      }catch(e){p.textContent=(e as Error).message;b.disabled=false}
    });
    if(op==="family"&&!available("createFamily")){b.disabled=true;b.textContent="팸 개설 · "+unavailable}
    const form=document.createElement("div");form.className="town-action";form.dataset.op=op;
    if(quantity)form.append(input);form.append(b);host.append(form);
  };
  try{
    if(refresh)await rpc("market_action",{op:"refresh"});
    const me=await rpc("my_profile");
    p.textContent=(me.nickname||channel)+" · 보유 "+won(me.money);
    const items=me.items.filter((i:{item_id:string})=>byKey.has(i.item_id));
    for(const v of items)pick.add(new Option(name(v.item_id)+" × "+v.qty,v.item_id));
    if(tab==="팸·부지"){
      const data=await rpc("family_status"),end=performance.now()+data.remaining;

      const {data:plots}=await db.from("plots").select("plot_no,winning_bid,families(name)").not("family_id","is",null);
      const lots=plotPositions().map((pos,index)=>{
        const plot=plots?.find(p=>p.plot_no===index+1);
        return {...pos,id:String(index+1),number:index+1,owner:plot?(plot.families as any)?.name||"점유":""};
      });
      const field=document.createElement("input");host.append(field);
      if(data.id&&!data.leader){
        field.remove();line(data.name+" · 팸장만 입찰할 수 있어요.");
      }else if(data.id){
        field.type="hidden";
        const map=document.createElement("div");map.className="lots";
        for(const lot of lots){
          const pin=button(String(lot.number),()=>{
            field.value=lot.id;
            for(const p of map.children)p.setAttribute("aria-pressed",String(p===pin));
          });
          pin.title=lot.owner;pin.style.left=50+lot.x*.46+"%";pin.style.top=50+lot.z*.45+"%";
          map.append(pin);
        }
        host.append(map);
        line(data.name+" · 신청 순서대로 3지망까지 예치합니다.");
        row("입찰","plot",null,()=>field.value,10000);
      }else{
        host.insertAdjacentHTML("beforeend",familyGuide);
        if(available("familyCharter")&&plots){
          field.remove();
          host.append(button("팸 개설 · 건설",()=>openCharter(lots,false,async(name,id,tier,approval)=>{
            try{
              await rpc("create_charter",{name,plot_no:Number(id),sign_tier:tier,approval});
              d.close();window.dispatchEvent(new Event("ajit:sync"));return "";
            }catch(e){return (e as Error).message}
          })));
        }else{
          field.placeholder="팸 이름";field.maxLength=16;
          row("팸 개설 · 50,000원","family",null,()=>field.value);
        }
        const families=await db.from("families").select("id,name").order("name");
        for(const fam of families.data??[]){
          const join=button(fam.name+" 가입",async()=>{
            join.disabled=true;
            try{
              const status=await rpc("family_action",{op:"join",target:fam.id});
              if(status.id)d.close();
              else{p.textContent="가입 신청 완료 · 팸장 승인을 기다려 주세요.";join.disabled=false}
              window.dispatchEvent(new Event("ajit:sync"));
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
          const side=document.createElement("article"),title=document.createElement("strong");
          title.textContent=(first===left?"내 거래":"상대방")+" · "+((first?v.approve_a:v.approve_b)?"승인 완료":"승인 대기");
          side.append(title);
          for(const [id,n] of Object.entries(offer)){
            const slot=document.createElement("div");
            if(byKey.has(id)){
              const img=document.createElement("img");img.alt="";img.src=thumb(id);slot.append(img);
            }
            slot.append(id==="cash"?won(Number(n)):name(id)+" × "+n);
            side.append(slot);
          }
          while(side.childElementCount<5)side.append(document.createElement("div"));
          host.append(side);
        }
        host.append(pick);if(items.length)row("조건 변경","offer",v.id,()=>pick.value,1);
        row("승인","approve",v.id,()=>v.revision);row("거절","cancel",v.id);
      }
    }
    button("새로고침",()=>{d.close();void town(tab,peer)});
  }catch(e){p.textContent=(e as Error).message}
}
