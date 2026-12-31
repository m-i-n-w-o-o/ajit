import {minimum,permits,groups,groupOf,remaining,type Lot} from "./auction";
import {relief} from "./folderIcons";
import {samples} from "./gear";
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
type Tab="입찰 내역"|"경매장"|"등록"|"구매 희망"|"우편함"|"아이템 선택하기";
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
  function action(host:HTMLElement,label:string,op:string,args:()=>Record<string,unknown>,summary?:()=>string){
    const b=add(host,label,async()=>{
      if(busy)return;
      const params=args();
      if(["amount","instant"].some(k=>k in params&&(!Number.isSafeInteger(params[k])||Number(params[k])<=0)))return void(p.textContent="양의 정수로 입력하세요.");
      if(["fulfil","buyout","wish","list","bid"].includes(op)){
        const confirm=panel(label,summary?summary()+" · 진행할까요?":(host.querySelector("strong")?.textContent??"")+" · "+(params.amount?won(Number(params.amount)):host.querySelector("small")?.textContent)+" · 진행할까요?");
        confirm.button("취소");confirm.button("확인",()=>{confirm.d.close();void execute()});return;
      }
      await execute();
      async function execute(){
        if(busy||!b.isConnected)return;
        busy=b.disabled=true;
        try{
          const row=await rpc("commerce_action",{op,...params});
          if(op==="bid")remember(String(params.target));
          window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
          await show(op==="wish"?"구매 희망":op==="list"?"경매장":tab);
          if(!d.querySelector(".lot-tools"))p.textContent=(row.received?row.received+"건 수령 · ":"처리 완료 · ")+won(row.money);
        }catch(e){const error=panel("거래 안내",(e as Error).message);error.button("확인")}
        finally{busy=b.disabled=false}
      }
    });
    return b;
  }
  // The API exposes the current leader only. Remember successful bids on this
  // device, never use this cache to decide a price or authorize an operation.
  const historyKey="ajit.auction.bids."+remote.id;
  function history():string[]{
    try{const ids=JSON.parse(localStorage.getItem(historyKey)??"[]");return Array.isArray(ids)?ids:[]}catch{return []}
  }
  function remember(id:string){
    try{localStorage.setItem(historyKey,JSON.stringify([...new Set([...history(),id])].slice(-500)))}catch{/* private browsing */}
  }
  function listings(rows:Lot[],money:number,gender:string){
    const ids=new Set(history());
    const mine=tab==="입찰 내역";
    const lots=rows.filter(v=>byKey.has(v.item)&&!gmOnly(v.item)&&Date.parse(v.ends)>Date.now()&&
      (!mine||v.bidder===remote.id||ids.has(v.id)));
    const bar=document.createElement("div");bar.className="lot-tools";grid.before(bar);
    bar.innerHTML='<input type="search" placeholder="아이템 이름 검색" aria-label="아이템 이름 검색"><label>등급 <select aria-label="등급"></select></label><label>착용 가능만 <input type="checkbox"></label>';
    const search=bar.querySelector("input")!,grade=bar.querySelector("select")!,wear=bar.querySelectorAll("input")[1];
    for(const g of ["전체","5등급","4등급","3등급","2등급","1등급","S급"])grade.add(new Option(g,g));
    const chips=document.createElement("div");chips.className="lot-chips";bar.after(chips);
    let group=0,selected:Lot|undefined;
    const wearable=(v:Lot)=>{
      const item=v.item.startsWith("i:")&&samples[Number(v.item.slice(2))];
      return item&&(remote.admin||item.gender==="unisex"||item.gender===gender);
    };
    add(bar,"검색",filter);
    const preview=add(bar,"착용 미리보기",()=>{
      if(selected&&wearable(selected))window.dispatchEvent(new CustomEvent("ajit:try-lot",{detail:Number(selected.item.slice(2))}));
    });
    preview.insertAdjacentHTML("afterbegin",relief("coat"));
    search.oninput=grade.onchange=wear.onchange=filter;
    const buttons=groups.map((name,i)=>{
      const b=add(chips,name,()=>{group=i;filter()});
      b.insertAdjacentHTML("afterbegin",i===0?"▦ ":i===6?"••• ":relief(["","coat","bag","hammer","bricks","gift"][i]));
      return b;
    });
    const purse=document.createElement("strong");purse.textContent="보유 현금 "+won(money);foot.prepend(purse);
    const step=document.createElement("div");step.className="bid-step";foot.append(step);
    const price=field(step,"입찰가",0);price.inputMode="numeric";
    function adjust(dir:number){
      if(!selected)return;
      price.value=String(Math.max(minimum(selected),Math.min(1e9,(+price.value||0)+dir*bidStep(selected.current_price))));
      update();
    }
    const minus=add(step,"−",()=>adjust(-1)),plus=add(step,"+",()=>adjust(1));
    const bid=action(foot,"입찰하기","bid",()=>({target:selected!.id,amount:+price.value}),()=>description(+price.value));
    const buy=action(foot,"즉시 구입","buyout",()=>({target:selected!.id}),()=>description(selected!.buyout!));
    function description(amount:number){return byKey.get(selected!.item)!.name+" · "+won(amount)}
    function update(){
      const allowed=selected&&permits(selected,remote.id,money,+price.value);
      price.disabled=!selected||selected.seller===remote.id;
      minus.disabled=price.disabled||+price.value<=+price.min;
      plus.disabled=price.disabled||+price.value>=1e9;
      bid.disabled=!allowed?.bid;buy.disabled=!allowed?.buy;
      preview.disabled=!selected||!wearable(selected);
    }
    price.oninput=update;
    price.onchange=()=>adjust(0);
    function select(v?:Lot){
      selected=v;
      for(const card of grid.querySelectorAll("button"))card.setAttribute("aria-pressed",String(card.dataset.lot===v?.id));
      price.min=String(v?minimum(v):0);price.value=price.min;
      update();
    }
    function filter(){
      buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===group)));
      grid.replaceChildren();grid.scrollTop=0;select();
      for(const v of lots){
        const item=byKey.get(v.item)!;
        if(group&&groupOf(item.category)!==group||grade.selectedIndex&&grade.value!==item.grade||
          wear.checked&&!wearable(v)||!item.name.toLowerCase().includes(search.value.trim().toLowerCase()))continue;
        const card=add(grid,"",()=>select(selected===v?undefined:v));card.dataset.lot=v.id;card.setAttribute("aria-pressed","false");
        const seller=v.seller===remote.id?"내 매물":"판매자 "+v.seller.slice(0,5);
        card.innerHTML='<img alt=""><strong></strong><b></b><small></small><span></span>';
        card.querySelector("img")!.src=thumb(v.item);
        card.querySelector("strong")!.textContent=item.name;
        const badge=card.querySelector("b")!;badge.textContent=item.grade;badge.dataset.grade=item.grade;
        const details=card.querySelector("small")!,clock=document.createElement("time");
        details.textContent=(v.bidder===remote.id?"최고 입찰 · ":mine?"추월됨 · ":"")+seller+" · ";
        clock.dateTime=v.ends;clock.textContent=remaining(v.ends);details.append(clock);
        card.querySelector("span")!.textContent="현재가 "+won(v.current_price)+"　│　즉시 구입 "+(v.buyout?won(v.buyout):"없음");
      }
      if(!grid.childElementCount)grid.textContent=mine?"진행 중인 내 입찰이 없어요.":"조건에 맞는 경매가 없어요.";
    }
    filter();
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
    const auction=tab!=="우편함"&&tab!=="아이템 선택하기";
    d.classList.toggle("auction",auction);
    if(auction)d.id="auction";else d.removeAttribute("id");
    const title=d.querySelector("h2")!;
    title.textContent=auction?"아지트 경매장":tab==="아이템 선택하기"?"아이템 도감":tab;
    if(auction)title.insertAdjacentHTML("afterbegin",relief("hammer"));
    foot.replaceChildren(p);d.querySelectorAll(".filters,.lot-tools,.lot-chips").forEach(el=>el.remove());
    grid.replaceChildren();p.textContent="";nav.replaceChildren();
    const menu:Tab[]=auction?["경매장","입찰 내역","등록","구매 희망"]:["아이템 선택하기","경매장","등록","구매 희망","우편함"];
    for(const key of menu){
      const label=key==="아이템 선택하기"?"도감":auction&&key==="경매장"?"경매 목록":key==="등록"?"내 경매 등록":key;
      add(nav,label,()=>void show(key)).disabled=key===tab;
    }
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
        const {data,error}=await db.from("exchange_lots").select("*").eq("seller",remote.id);
        if(rev!==version)return;
        if(error)throw Error("내 경매를 불러오지 못했어요.");
        for(const v of data){
          const a=tile(v.item,"등록 중 · "+won(v.current_price));
          const clock=document.createElement("time");clock.dateTime=v.ends;clock.textContent=remaining(v.ends);a.append(clock);
        }
        for(const v of me.items){
          const i=byKey.get(v.item_id);if(!i||!i.price||gmOnly(i.key))continue;
          const a=tile(i.key,"× "+v.qty),start=field(a,"시작가",Math.ceil(i.price*.3)),buy=field(a,"즉시 구매가",i.price);
          action(a,"3시간 등록","list",()=>({sku:i.key,amount:+start.value,instant:+buy.value}),
            ()=>i.name+" · 시작가 "+won(+start.value)+" · 즉시 구입 "+won(+buy.value)+" · 3시간 등록 후 취소할 수 없어요.");
          add(a,"입력 취소",()=>{start.value=String(Math.ceil(i.price*.3));buy.value=String(i.price)});

        }
      }else{
        if(tab==="구매 희망")add(foot,"도감에서 등록",()=>void show("아이템 선택하기"));
        const {data,error}=await db.from(tab==="우편함"?"parcels":tab==="구매 희망"?"purchase_wishes":"exchange_lots").select("*");
        if(rev!==version)return;
        if(error)throw Error("목록을 불러오지 못했어요.");
        if(tab==="경매장"||tab==="입찰 내역"){
          p.remove();
          return listings(data,me.money,me.appearance?.gender);
        }
        if(tab==="우편함"&&data.length)action(foot,"모두 받기","all",()=>({}));
        if(tab==="우편함")p.textContent="미수령 우편 "+data.length+"건 · 보유 "+won(me.money);
        for(const v of data){
          const ref=()=>({target:v.id});
          if(tab==="우편함"){
            action(tile(v.item,v.reason+" · "+(v.item?"× "+v.qty:won(v.cash))),"수령","claim",ref);
          }else if(tab==="구매 희망"){
            const own=v.buyer===remote.id;
            action(tile(v.item,won(v.amount)),own?"취소·환불":"판매하기",own?"withdraw":"fulfil",ref);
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
      t.textContent=remaining(t.dateTime);
    }
  },1000);
  d.addEventListener("close",()=>clearInterval(timer));void show(tab);
}
