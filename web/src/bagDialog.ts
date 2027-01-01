import {available,remote,rpc} from "./online";
import {panel} from "./neighbours";
import {capacity,packs,prices,type Bag} from "./bag";
import {won} from "./economy";

export function expandBag(local:import("./localFinance").LocalFinance,bag:Bag,money:number,iapFirst=false){
  const {d,p,foot,button}=panel("가방 확장","");
  d.classList.add("oak","bag-upgrade");
  const nav=document.createElement("nav"),list=document.createElement("section");
  p.before(nav);p.after(list);
  const close=button("×");
  close.setAttribute("aria-label","닫기");d.prepend(close);
  foot.textContent="현재 "+capacity(bag)+"칸 · 보유 "+won(money);
  const online=remote.active,ready=available("bagExpand");
  let pending=false;
  function draw(iap:boolean){
    list.replaceChildren();
    Array.from(nav.children).forEach((v,i)=>v.setAttribute("aria-pressed",String(!!i===iap)));
    const info="인앱 상품과 서버 검증 준비 중이에요. 결제가 진행되지 않아요.";
    p.textContent=iap?info:bag.stage===3?"게임머니 확장을 모두 완료했어요.":!ready?"서버 업데이트 후 이용할 수 있어요. 차감되지 않아요.":"한 단계씩 순서대로 확장할 수 있어요.";
    function card(title:string,price:number,label:string,disabled:boolean){
      const item=document.createElement("article"),b=document.createElement("button");
      item.innerHTML='<strong>'+title+'</strong><span>'+won(price)+'</span>';
      b.disabled=disabled;b.textContent=label;item.append(b);list.append(item);return b;
    }
    // No native purchase bridge or verified ASC products are registered.
    if(iap)return packs.forEach(pack=>card(pack.name+" +"+pack.slots+"칸",pack.price,bag[pack.key]?"지급 완료":"준비 중",true));
    prices.forEach((price,i)=>{
      const label=i<bag.stage?"완료":i>bag.stage?"이전 단계 필요":!ready?"준비 중":money<price?"잔액 부족":"확장하기";
      const b=card(i+1+"차 · +10칸",price,label,i!==bag.stage||!ready||money<price);
      b.onclick=()=>{
        if(pending||remote.active!==online||!available("bagExpand"))return;
        const ask=panel("가방 확장",won(price)+"으로 10칸을 추가할까요?");
        ask.button("취소");ask.button("확인",async()=>{
          ask.d.close();
          if(pending||!d.open||remote.active!==online||!available("bagExpand"))return;
          pending=true;d.querySelectorAll("button").forEach(el=>el.disabled=true);
          try{
            if(online){
              await rpc("expand_bag",{expected_stage:i});
              window.dispatchEvent(new Event("ajit:sync"));
            }else local.upgrade(i);
            d.close();
          }catch(e){
            p.textContent=(e as Error).message;
            if(online)window.dispatchEvent(new Event("ajit:sync"));close.disabled=false;
          }
        });
      };
    });
  }
  for(const label of ["게임머니(원)로 구매하기","인앱 결제로 확장하기"]){
    const b=document.createElement("button");b.textContent=label;b.onclick=()=>draw(label.startsWith("인앱"));nav.append(b);
  }
  draw(iapFirst);
}
