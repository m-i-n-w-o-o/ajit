import {remote,available,rpc,db} from "./online";
import {items,byKey,labels,channels,enabled} from "./itemDistribution";
import {gmOnly,points} from "./classification";
import {won,bidStep} from "./economy";
import {panel} from "./neighbours";

export const thumb=(key:string)=>import.meta.env.BASE_URL+"thumbs/"+key.replaceAll(":","-")+".webp";
export async function mailBadge(host:HTMLElement){
  if(!remote.active||!available("commerce"))return;
  const {count}=await db.from("parcels").select("id",{count:"exact",head:true}).eq("recipient",remote.id);
  if(count)host.dataset.unread=String(count);
}
type Tab="경매장"|"등록"|"구매 희망"|"우편함"|"아이템 선택하기";
export function exchange(tab:Tab="경매장"){
  const {d,p,foot,button}=panel(tab,"");
  d.classList.add("exchange236","oak");
  const close=button("×");close.setAttribute("aria-label","닫기");d.prepend(close);
  const nav=document.createElement("nav"),grid=document.createElement("section");
  p.before(nav);foot.before(grid);

  let busy=false,version=0;
  const add=(el:HTMLElement,label:string,click:()=>void)=>{
    const b=document.createElement("button");b.textContent=label;b.onclick=click;el.append(b);return b;
  };
  const field=(el:HTMLElement,title:string,value:number)=>{
    const input=document.createElement("input");input.type="number";input.min="1";input.max="1000000000";
    input.value=String(value);input.setAttribute("aria-label",title);
    const label=document.createElement("label");label.textContent=title;label.append(input);el.append(label);return input;
  };
  const tile=(key:string|null,info:string)=>{
    const a=document.createElement("div");a.className="exchange-item";
    if(key&&byKey.has(key)){
      const img=document.createElement("img");img.src=thumb(key);img.alt="";img.loading="lazy";a.append(img);
    }
    if(!key){const coin=document.createElement("span");coin.textContent="🪙";a.append(coin)}
    const name=document.createElement("strong");name.textContent=key?byKey.get(key)?.name??key:"원화";
    const small=document.createElement("small");small.textContent=info;a.append(name,small);grid.append(a);return a;
  };
  function action(host:HTMLElement,label:string,op:string,args:()=>Record<string,unknown>){
    const b=add(host,label,async()=>{
      if(busy)return;
      const params=args();
      if(["amount","instant"].some(k=>k in params&&(!Number.isSafeInteger(params[k])||Number(params[k])<=0)))return void(p.textContent="양의 정수로 입력하세요.");
      if(["fulfil","buyout","wish","list","bid"].includes(op)){
        const confirm=panel(label,(host.querySelector("strong")?.textContent??"")+" · "+(params.amount?won(Number(params.amount)):host.querySelector("small")?.textContent)+" · 진행할까요?");
        confirm.button("취소");confirm.button("확인",()=>{confirm.d.close();void execute()});return;
      }
      await execute();
      async function execute(){
        if(busy||!b.isConnected)return;
        busy=b.disabled=true;
        try{
          const row=await rpc("commerce_action",{op,...params});
          window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
          await show(op==="wish"?"구매 희망":op==="list"?"경매장":tab);
          p.textContent=(row.received?row.received+"건 수령 · ":"처리 완료 · ")+won(row.money);
        }catch(e){p.textContent=(e as Error).message}
        finally{busy=b.disabled=false}
      }
    });
  }
  function catalog(){
    const filters=document.createElement("div");filters.className="filters";grid.before(filters);
    const category=document.createElement("select"),grade=document.createElement("select");
    category.add(new Option("종류 선택",""));grade.add(new Option("등급 선택",""));grade.disabled=true;
    for(const x of new Set(items.map(v=>v.category)))category.add(new Option(x,x));
    filters.append(category,grade);
    category.onchange=()=>{
      grid.replaceChildren();grade.length=1;grade.disabled=!category.value;
      const grades=new Set(items.filter(v=>v.category===category.value).map(v=>v.grade));
      for(const g of [...grades].sort((a,b)=>points(a)-points(b)))grade.add(new Option(g,g));
    };
    grade.onchange=()=>{
      grid.replaceChildren();
      for(const i of items.filter(v=>v.category===category.value&&v.grade===grade.value)){
        const source=channels.filter(c=>enabled(i.key,c)).map(c=>labels[c]).join(" · ");
        const a=tile(i.key,i.grade+" · "+(i.obtain||source||"별도 지급"));
        if(!remote.active||!available("commerce")||gmOnly(i.key)||!i.price)continue;
        add(a,"구매 희망 등록",()=>{
          const val=field(a,"예치 금액",i.price);a.querySelector("button")!.remove();
          action(a,"예치 후 등록","wish",()=>({sku:i.key,amount:+val.value}));
        });
      }
    };
    // Keep the three selection stages visible with the first available group.
    if(category.length>1){category.selectedIndex=1;category.dispatchEvent(new Event("change"))}
    if(grade.length>1){grade.selectedIndex=1;grade.dispatchEvent(new Event("change"))}
  }
  async function show(next:Tab){
    const rev=++version;tab=next;
    d.dataset.exchange=next;
    d.querySelector("h2")!.textContent=next==="아이템 선택하기"?"아이템 도감":next==="경매장"?"아지트 경매장":next;
    foot.replaceChildren();
    foot.append(p);d.querySelector(".filters")?.remove();
    grid.replaceChildren();p.textContent="";nav.replaceChildren();
    for(const key of ["아이템 선택하기","경매장","등록","구매 희망","우편함"] as const)
      add(nav,key==="아이템 선택하기"?"도감":key,()=>void show(key)).disabled=key===tab;
    if(tab==="아이템 선택하기"){
      p.textContent="종류와 등급을 고른 뒤 아이템을 선택하세요.";
      return catalog();
    }
    if(!remote.active||!available("commerce")){p.textContent="온라인 거래 서버 업데이트 후 이용할 수 있어요.";return}
    try{
      await rpc("market_action",{op:"refresh"});
      const me=await rpc("my_profile");
      if(rev!==version)return;
      p.textContent="보유 "+won(me.money)+" · 경매 3시간 · 수수료 5%";
      if(tab==="등록"){
        for(const v of me.items){
          const i=byKey.get(v.item_id);if(!i||!i.price||gmOnly(i.key))continue;
          const a=tile(i.key,"× "+v.qty),start=field(a,"시작가",Math.ceil(i.price*.3)),buy=field(a,"즉시 구매가",i.price);
          action(a,"등록","list",()=>({sku:i.key,amount:+start.value,instant:+buy.value}));
        }
      }else{
        const {data,error}=await db.from(tab==="우편함"?"parcels":tab==="경매장"?"exchange_lots":"purchase_wishes").select("*");
        if(rev!==version)return;
        if(error)throw Error("목록을 불러오지 못했어요.");
        if(tab==="우편함"&&data.length)action(foot,"모두 받기","all",()=>({}));
        if(tab==="우편함")p.textContent="미수령 우편 "+data.length+"건 · 보유 "+won(me.money);
        for(const v of data){
          const ref=()=>({target:v.id});
          if(tab==="우편함"){
            action(tile(v.item,v.reason+" · "+(v.item?"× "+v.qty:won(v.cash))),"수령","claim",ref);
          }else if(tab==="구매 희망"){
            const own=v.buyer===remote.id;
            action(tile(v.item,won(v.amount)),own?"취소·환불":"판매하기",own?"withdraw":"fulfil",ref);
          }else{
            const a=tile(v.item,(v.bidder?"최고가 ":"시작가 ")+won(v.current_price)+" · 즉시 "+(v.buyout?won(v.buyout):"없음"));
            const clock=document.createElement("time");clock.dateTime=v.ends;a.append(clock);
            if(v.seller===remote.id)continue;
            const val=field(a,"입찰가",v.current_price+(v.bidder?bidStep(v.current_price):0));
            action(a,"입찰","bid",()=>({...ref(),amount:+val.value}));
            if(v.buyout)action(a,"즉시 구매","buyout",ref);
          }
        }
      }
      if(!grid.childElementCount)grid.textContent="표시할 항목이 없어요.";
    }catch(e){if(rev===version)p.textContent=(e as Error).message}
  }
  const timer=setInterval(()=>{
    for(const t of grid.querySelectorAll("time")){
      const seconds=Math.ceil((Date.parse(t.dateTime)-Date.now())/1000);
      if(seconds<=0){if(!busy)void show(tab);break}
      t.textContent=new Date(seconds*1000).toISOString().slice(11,19);
    }
  },1000);
  d.addEventListener("close",()=>clearInterval(timer));void show(tab);
}
