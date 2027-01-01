import {book} from "./collectionBook";
import {confirmChoice,promptText} from "./input";
import {unavailable} from "./compatibility";
import {town} from "./town";
import {exchange} from "./exchange";
import {available,remote,rpc} from "./online";
import {gmOnly,craft,designs,ingredients} from "./classification";
import {enabled,boxReward,byKey} from "./itemDistribution";
import {relief} from "./folderIcons";
import {icon,picture} from "./inventory";
import {sections,catalog,chest,cost} from "./catalog";
import {bidStep,tradeTTL,retail,exchangeFees,bricks,goods,kinds,recipes,insects,won,HITS_PER_HOUR,FIELD_PER_HOUR,type Kind} from "./economy";
import {samples,description,completedSet,isAdmin,type Wardrobe} from "./wardrobe";
import type {ResourceStack} from "./types";
import "./market.css";

export type Person={licenseAt?:number;store?:string;id:string;name:string;gender:"male"|"female";level:number;family:string;gear:Wardrobe};
export type Collection={extras?:Record<string,number>;boxes:number[];seen:number[];friends:string[]};
export const fresh=():Collection=>({boxes:[0,0,0,0,0],seen:[],friends:[]});
export const commands=[
 "돈 <금액>","벽돌 <종류|전체> <수량>","광물 <종류|전체> <수량>","행운상자 <+1~+5> <수량>","아이템 <id> [수량]",
 "날개","운영자세트","레벨 <레벨>","이동 <x,z|상점|은행|부동산|광산|부지번호>","속도 <배수>","날기","공지 <메시지>",
 "건물완공","건물초기화","가상유저 <켜기|끄기>","상점재고 <종류> <수량>","경매초기화","경매마감","도감해금","친구추가 <이름>","거래 <이름>","도움말"
];
const esc=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const button=(key:string,title:string,off=false,glyph="")=>'<button data-do="'+esc(key)+'" '+(off?'disabled':'')+'>'+(glyph?icon(glyph):'')+esc(title)+'</button>';
const input=(id:string,name:string,value=1,min=1)=>'<label>'+name+' <input type="number" inputmode="numeric" id="'+id+'" min="'+min+'" value="'+value+'"></label>';
export const positive=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=1e9;
type Items=Record<string,number>;
type Bid={id:string;seller:string;item:string;price:number;buy:number;end:number;bidder?:string};
type Trade={expires:number;names:string[];offers:Items[];approvals:boolean[];version:string};
type Board={fees?:number;stock:Items;list:Bid[];mail:Record<string,Items>;deals:Trade[];bots:Record<string,Items>;people:Record<string,Person>};
const empty=():Board=>({stock:{},list:[],mail:{},deals:[],bots:{},people:{}});
const label=(key:string)=>key==="cash"?"원화":goods[key as Kind]?.[0]??(key.startsWith("b:")?"+"+key.slice(2)+" 행운상자":labelId(+key.slice(2)));
const describe=(items:Items)=>Object.entries(items).filter(([,n])=>n).map(([k,n])=>label(k)+" × "+n.toLocaleString()).join(" · ")||"없음";
const add=(to:Items,from:Items,sign=1)=>{
  for(const [k,n] of Object.entries(from))to[k]=(to[k]??0)+sign*n;
};
const check=(ok:unknown,msg="수량 또는 금액을 확인하세요")=>{if(!ok)throw Error(msg)};
type Hooks={location:()=>{pos_x:number;pos_z:number};misc:()=>Items;receive:(key:string)=>void;near:(id:string)=>boolean;
  thumbnails:(host:HTMLElement)=>void;
  seatLabel:(id:string)=>string;board:(id:string)=>void;person:()=>Person;demos:()=>Person[];pack:ResourceStack[];capacity:()=>number;collection:Collection;
  balance:()=>number;pay:(delta:number)=>void;shop:()=>boolean;save:()=>void;
  equip:(id:number)=>void;portrait:(p:Person,c:HTMLCanvasElement)=>void;
  announce:(s:string)=>void;toast:(s:string)=>void;command:(s:string)=>void;
};
const tabIcons:Record<string,string>={"벽돌·광물":"tool","풀·곤충":"star","행운상자":"bag","인물·표정":"smile","장비·세트":"shirt","탈것·날개":"bike","장비":"shirt","도감":"ticket","경매장":"bank","친구":"group","거래":"shop","내 프로필":"smile","명령어":"star"};
const tabButton=(key:string,name:string,active=false)=>button(key,name,active,tabIcons[name]);
const tabs=["행운상자","장비","도감","경매장","친구","거래"];
const nonce=()=>crypto.randomUUID();
export class Market{
  private dialog=document.createElement("dialog");
  private tab="";
  private section=0;
  private auctions=0;
  private peer="";
  private key:string;
  private me:string;
  private revision="";
  private feedback="";
  private last=0;
  constructor(region:string,private h:Hooks){
    this.key="ajit.exchange."+region;
    this.me=h.person().id;
    this.dialog.id="exchange";document.body.append(this.dialog);
    this.dialog.oncancel=()=>this.cancelTrade();
    window.addEventListener("pagehide",()=>this.cancelTrade());
    this.dialog.onclick=e=>{
      const el=(e.target as HTMLElement).closest<HTMLButtonElement>("button[data-do]");
      if(!el)return;
      void this.click(el.dataset.do!);
    };
    this.dialog.oninput=()=>{
      if(this.tab!=="거래")return;
      for(const btn of this.dialog.querySelectorAll<HTMLButtonElement>('[data-do^="approve"]'))btn.disabled=true;
      const form=this.dialog.querySelector("fieldset");
      if(form&&!form.dataset.dirty){
        form.dataset.dirty="1";
        void this.run(b=>{
          const t=this.current(b);if(t?.approvals.some(Boolean)){
            this.verify(t);this.reset(t);this.revision=t.version;
            this.dialog.querySelector("output")!.textContent="조건 변경 · 양쪽 승인 해제";
          }
        },false);
      }
    };
    window.addEventListener("storage",e=>{
      if(e.key!==this.key)return;
      const b=this.read();
      const request=b.deals.find(t=>t.names.includes(this.me));
      if(request&&!this.trading)this.showTrade(request.names.find(n=>n!==this.me)!);
      if(!request&&this.trading)this.endTrade();
      if(b.mail[this.me])void this.run(()=>{},false);
      if(this.dialog.open&&["거래","친구","경매장"].includes(this.tab)&&!this.dialog.querySelector("fieldset[data-dirty]"))this.render(b);
    });
    window.addEventListener("distributionchange",()=>{
      if(this.dialog.open&&["도감","행운상자"].includes(this.tab))this.render(this.read());
    });
    void this.run(()=>{},false);
  }
  private read():Board{return JSON.parse(localStorage.getItem(this.key)??"null")??empty()}
  private people(b:Board){return Array.from(new Map([...Object.values(b.people),...this.h.demos()].map(p=>[p.id,p])).values()).filter(p=>p.id!==this.me)}
  private current(b:Board){return b.deals.find(t=>t.names.includes(this.me)&&t.names.includes(this.peer))}
  private reset(t:Trade){t.approvals=[false,false];t.version=nonce()}
  private verify(t:Trade){check(t.version===this.revision,"조건이 변경됐어요. 다시 확인하세요.")}
  private inventory(){
    const all:Items={cash:this.h.balance()},gear=this.h.person().gear;
    for(const s of this.h.pack)add(all,{[s.kind]:s.amount});
    this.h.collection.boxes.forEach((n,i)=>all["b:"+(i+1)]=n);
    for(const id of gear.owned)if(!gmOnly("i:"+id))add(all,{["i:"+id]:1});
    return all;
  }
  // Reserve listing items, offered assets and bids before publishing. The
  // recipient claims offline settlement from the shared region's mailbox.
  private apply(items:Items){
    const h=this.h,g=h.person().gear;
    for(const [k,n] of Object.entries(items)){
      if(!n||gmOnly(k)&&!isAdmin())continue;
      if(k==="cash")h.pay(n);
      else if(byKey.has(k)&&!k.startsWith("i:")&&!k.startsWith("b:")&&!Object.hasOwn(goods,k))h.receive(k);
      else if(k.startsWith("b:"))h.collection.boxes[+k.slice(2)-1]+=n;
      else if(k.startsWith("i:")){
        const id=+k.slice(2),slot=samples[id].slot;
        if(n>0){
          for(let i=0;i<n;i++)g.owned.push(id);
          if(!h.collection.seen.includes(id))h.collection.seen.push(id);
        }else{
          for(let i=n;i<0;i++)g.owned.splice(g.owned.indexOf(id),1);
          if(!g.owned.includes(id)&&g.selected[11]===id){g.selected[11]=-1;g.equipped[11]=false}
          if(!g.owned.includes(id)&&g.selected[slot]===id){g.selected[slot]=-1;g.equipped[slot]=false}
        }
      }else if(n>0){
        const stack=h.pack.find(s=>s.kind===k);
        if(stack)stack.amount+=n;
        else h.pack.push({kind:k as Kind,amount:n});
      }else{
        let left=-n;
        for(const s of h.pack)if(s.kind===k){const use=Math.min(left,s.amount);s.amount-=use;left-=use}
        for(let i=h.pack.length-1;i>=0;i--)if(!h.pack[i].amount)h.pack.splice(i,1);
      }
    }
  }
  private credit(b:Board,user:string,items:Items){
    add(user.startsWith("bot:")?b.bots[user]:(b.mail[user]??={}),items);
  }
  private finish(b:Board,a:Bid,cancel=false){
    const item={[a.item]:1};
    if(!a.bidder||cancel){
      this.credit(b,a.seller,item);
      if(a.bidder)this.credit(b,a.bidder,{cash:a.price});
    }else{
      this.credit(b,a.bidder,item);const fee=Math.ceil(a.price*.05);b.fees=(b.fees??0)+fee;this.credit(b,a.seller,{cash:a.price-fee});
    }
    b.list.splice(b.list.indexOf(a),1);
  }
  trading="";
  private edit=-1;
  private botEdit=false;
  busy(id:string){return this.read().deals.some(t=>t.names.includes(id))}
  private showTrade(id:string){
    this.trading=this.peer=id;this.tab="거래";this.edit=-1;this.feedback="";
    this.dialog.close();this.render(this.read());this.dialog.show();
  }
  private endTrade(){
    this.trading=this.peer="";this.dialog.close();this.dialog.removeAttribute("data-trading");
  }
  cancelTrade(id=this.trading){
    if(!id)return;
    if(this.trading===id)this.endTrade();
    return this.run(b=>{
      const t=b.deals.find(t=>t.names.includes(this.me)&&t.names.includes(id));if(!t)return;
      t.names.forEach((u,i)=>this.credit(b,u,t.offers[i]));b.deals.splice(b.deals.indexOf(t),1);
    },false);
  }
  tick(now:number){
    if(this.trading&&!this.h.near(this.trading))this.cancelTrade();
    if(now-this.last<5000)return;
    this.last=now;
    if(this.read().list.some(a=>a.end<=Date.now())||this.read().deals.some(t=>!(t.expires>Date.now())))void this.run(()=>{});
  }
  private async run(fn:(b:Board,delta:Items)=>void,refresh=true){
    const commit=()=>{
      const b=this.read(),delta:Items={};
      for(const a of [...b.list])if(a.end<=Date.now())this.finish(b,a);
      for(const t of [...b.deals])if(!(t.expires>Date.now())){
        t.names.forEach((u,i)=>this.credit(b,u,t.offers[i]));b.deals.splice(b.deals.indexOf(t),1);
        if(t.names.includes(this.me))this.endTrade();
      }
      fn(b,delta);
      add(delta,b.mail[this.me]??{});delete b.mail[this.me];
      const next=this.inventory();add(next,delta);
      check(Object.values(next).every(n=>Number.isSafeInteger(n)&&n>=0),"보유 수량 또는 잔액이 부족해요");
      const count=(inventory:Items)=>Object.keys(inventory).filter(key=>key!=="cash"&&inventory[key]>0).length;
      check(count(next)<=Math.max(count(this.inventory()),this.h.capacity()),"가방을 비우고 다시 시도하세요.");
      b.people[this.me]=this.h.person();
      localStorage.setItem(this.key,JSON.stringify(b));
      this.apply(delta);this.h.save();
      if(refresh&&this.dialog.open)this.render(b);
    };
    try{if(navigator.locks)await navigator.locks.request(this.key,commit);else commit();return true}
    catch(e){this.notice(e instanceof Error?e.message:"거래를 저장하지 못했어요");return false}
  }
  private notice(s:string){
    this.feedback=s;
    if(this.dialog.open)this.dialog.querySelector("output")!.textContent=s;
    else this.h.toast(s);
  }
  preview(canvas:HTMLCanvasElement){this.h.portrait(this.h.person(),canvas)}
  private producing=false;
  private async produce(host:HTMLElement,op:string,args:Record<string,unknown>){
    if(this.producing)return;
    this.producing=true;
    const buttons=host.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
    buttons.forEach(b=>b.disabled=true);
    try{
      const row=await rpc("box_action",{op,...args});
      window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
      this.feedback=label(row.reward)+(op==="open"?" 획득":op==="craft"?" 교환 완료":" 제작 완료");
      this.h.toast(this.feedback);
    }catch(e){this.feedback=(e as Error).message;this.h.toast(this.feedback)}
    finally{
      buttons.forEach(b=>b.disabled=false);this.producing=false;
      if(this.dialog.open)this.render(this.read());
    }
  }
  shop(host:HTMLElement){
    const b=this.read(),div=document.createElement("section");div.className="stock";
    const display=(stock:Record<string,number>)=>{
      div.innerHTML="<h3>유저 벽돌 재고</h3>"+bricks.filter(k=>enabled(k,"shop"))
        .sort((x,y)=>retail(x)-retail(y)).map(k=>'<button data-do="'+k+'"><strong class="shop-name">'+goods[k][0]+'</strong><img width="32" height="32" alt="" src="'+import.meta.env.BASE_URL+'thumbs/'+k+'.webp">'+'<span>'+(stock[k]??0)+"개 · "+won(retail(k))+"</span>"+'</button>').join("");
    };
    const refresh=()=>{if(remote.active){
      if(!available("commerce")){div.textContent="벽돌 재고 · 서버 업데이트 대기";return}
      void rpc("shop_stock").then(display).catch(e=>div.textContent=e.message);
    }else display(b.stock)};
    refresh();
    div.onclick=async e=>{
      const target=(e.target as HTMLElement).closest("button"),key=target?.dataset.do as Kind;
      if(!target||target.disabled||!key||!enabled(key,"shop"))return;
      if(!remote.active)return void this.stock(key,-1);
      if(!this.h.shop())return this.h.toast("상점에 가까이 가세요.");
      target.disabled=true;
      try{
        const row=await rpc("player_action",{op:"buy",sku:key});
        window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
        this.h.toast(goods[key][0]+" 구매 완료");refresh();
      }catch(e){this.h.toast((e as Error).message)}
      finally{target.disabled=false}
    };
    host.prepend(div);
    const maker=document.createElement("details");
    maker.className="workbench";
    const draw=()=>{
      const inv=this.inventory();
      if(!available("workshop")){maker.innerHTML="<summary>S급 제작 · 서버 업데이트 대기</summary><p>"+unavailable+"</p>";return}
      maker.innerHTML="<summary>S급 제작 · 은하 여행자</summary><p>한 부위당 필요한 공통 재료</p>"+
        ingredients.map(([k,n])=>"<div>"+goods[k as Kind][0]+" "+n+" · 보유 "+(inv[k]||0)+" ("+((inv[k]||0)>=n?"충분":"부족 "+(n-(inv[k]||0)))+")</div>").join("")+
        designs.map(i=>'<button data-craft="'+i.key+'" '+(craft(i.key,inv)?"":"disabled")+'>'+i.name+' · 제작</button>').join("");
    };
    maker.onclick=async e=>{
      const key=(e.target as HTMLElement).dataset.craft;
      if(!key)return;
      if(remote.active){
        if(!this.h.shop())return this.h.toast("상점에 가까이 가세요.");
        await this.produce(maker,"workshop",{design:key,...this.h.location()});
        draw();return;
      }
      const ok=await this.run((_,delta)=>{
        const result=craft(key,this.inventory());
        if(!this.h.shop()||!result)throw Error("재료 또는 상점 위치를 확인해 주세요");
        add(delta,result);
      },false);
      if(ok)this.h.toast(byKey.get(key)!.name+" 제작 완료");
      draw();
    };
    draw();host.prepend(maker);
  }
  stock(k:Kind,n:1|-1){
    return this.run((b,d)=>{
      check(this.h.shop()&&kinds.includes(k),"상점에 가까이 가세요");
      check(enabled(k,"shop"),"판매가 중단됐어요");
      if(bricks.includes(k)){
        b.stock[k]=(b.stock[k]??0)+n;check(b.stock[k]>=0,"재고가 없어요");
      }else check(n===1);
      d[k]=-n;d.cash=n>0?goods[k][1]:-retail(k);
    });
  }
  adminStock(keys:Kind[],n:number){
    if(isAdmin()&&Number.isSafeInteger(n)&&n>=0)return this.run(b=>{for(const k of keys)if(bricks.includes(k))b.stock[k]=n});
  }
  clearAuctions(){if(isAdmin())return this.run(b=>{for(const a of [...b.list])this.finish(b,a,true)})}
  find(name:string){return this.people(this.read()).find(p=>p.name===name)}
  friend(id:string){
    check(this.people(this.read()).some(p=>p.id===id),"대상을 찾을 수 없어요");
    if(!this.h.collection.friends.includes(id))this.h.collection.friends.push(id);
    this.h.save();this.notice("친구로 추가했어요");
  }
  open(tab="행운상자",id=""){
    if(remote.active&&tab==="경매장"){this.dialog.close();exchange();return}
    if(remote.active&&tab==="도감"){this.dialog.close();exchange("아이템 선택하기",{...this.inventory(),...this.h.misc()});return}
    if(remote.active&&tab==="거래"){
      this.dialog.close();
      void town(tab,id.replace("ajit.phase1.fam.",""));return;
    }
    if(this.trading)return this.h.toast("상대방이 거래 중입니다.");
    if(tab==="거래"&&id){
      if(!this.h.near(id))return this.notice("가까이 가야 거래할 수 있어요");
      void this.run(b=>{
        check(!b.deals.some(t=>t.names.includes(this.me)||t.names.includes(id)),"상대방이 거래 중입니다.");
        check(this.h.near(id));
        if(id.startsWith("bot:"))b.bots[id]??={cash:100000,brick:100,ochre:50,bug:10,"b:1":2};
        b.deals.push({expires:Date.now()+tradeTTL,names:[this.me,id],offers:[{},{}],approvals:[false,false],version:nonce()});
      },false).then(ok=>{if(ok)this.showTrade(id)});
      return;
    }
    if(tab==="명령어"&&!isAdmin())return;
    if(tab==="도감")this.section=0;
    if(tab==="경매장")this.auctions=0;
    this.tab=tab;this.peer=id;this.feedback="";
    this.render(this.read());if(!this.dialog.open)this.dialog.showModal();
  }
  private render(b:Board){
    const h=this.h,me=h.person(),all=this.inventory(),peer=this.tab==="내 프로필"?me:this.people(b).find(p=>p.id===this.peer);
    const owned=Array.from(new Set(me.gear.owned)),c=h.collection;
    const itemOptions=(items:Items)=>Object.keys(items).filter(k=>!gmOnly(k)&&k!=="cash"&&items[k]>0).map(k=>'<option value="'+k+'">'+label(k)+" × "+items[k]+"</option>").join("");
    const tab=this.tab;
    let body="";
    if(tab==="행운상자")body=recipes.map((r,i)=>{
      const recipe=cost(i);
      return '<article class="reward">'+chest(i)+'<strong>+'+(i+1)+' 행운상자 · '+c.boxes[i]+'개</strong><p>'+recipe+'</p>'+button("craft:"+i,available("craft")?"교환":"교환 준비 중",!available("craft"))+button("open:"+i,available("open")?"열기":"열기 준비 중",!available("open")||!c.boxes[i])+"</article>";
    }).join("");
    if(tab==="장비")body="<p>같은 성별·테마 8부위 · 등급별 모든 능력치 상승 "+(completedSet(me.gear)?"적용 중":"")+"</p>"+owned.map(id=>{
      const item=samples[id],slot=item.slot,active=me.gear.equipped[slot]&&me.gear.selected[slot]===id;
      return button("wear:"+id,(slot===1?"상의 · ":"")+labelId(id)+" × "+me.gear.owned.filter(v=>v===id).length+(active?" · 해제":" · 장착"),!available("equip")||item.gender!=="unisex"&&item.gender!==me.gender);
    }).join("")||"";
    if(tab==="도감")body='<div class="collection-book"></div>';
    if(tab==="친구")body=this.people(b).map(p=>button("person:"+p.id,(c.friends.includes(p.id)?"♥ ":"")+p.name+" · Lv."+p.level)).join("")||"아직 만난 이웃이 없어요.";
    if((tab==="프로필"||tab==="내 프로필")&&peer)body='<div class="identity"><canvas class="full-body" width="320" height="320"></canvas><section><h3>'+esc(peer.name)+" · Lv."+peer.level+"</h3>"+esc(peer.family||"")+
      '<div class="worn">'+peer.gear.selected.map((id,i)=>peer.gear.equipped[i]&&id>=0?'<span title="'+esc(labelId(id))+'">'+picture("i:"+id,1)+'</span>':"").join("")+'</div>'+
      (completedSet(peer.gear)?"풀세트 효과 활성":"")+(peer===me?button("tab:장비","내 장비"):button("friend","친구 추가",c.friends.includes(peer.id))+button("trade","거래하기"))+(h.seatLabel(peer.id)?button("board",h.seatLabel(peer.id)):"")+"</section></div>";
    if(tab==="경매장"){
      const listings=b.list.filter(a=>!gmOnly(a.item)).filter(a=>this.auctions===0||(this.auctions===1?a.seller:a.bidder)===this.me);
      const form='<article><small>시작가 30% 이상 · 낙찰 수수료 5% · 3시간 고정</small><select id="lot">'+owned.filter(id=>!gmOnly("i:"+id)).map(id=>'<option value="i:'+id+'">'+labelId(id)+'</option>').join("")+'</select>'+input("start","시작가",100)+input("buyout","즉구가",1000)+button("list","3시간 등록")+'</article>';
      body='<div class="ledger-head"><strong>'+["경매장","내 판매","내 입찰"][this.auctions]+'</strong><span class="price">'+won(h.balance())+'</span></div>'+
        listings.map(a=>'<article class="auction-row"><img alt="" data-thumb="'+Number(a.item.slice(2))+'"><strong>'+label(a.item)+'<small>'+esc(b.people[a.seller].name)+" · "+Math.max(0,Math.ceil((a.end-Date.now())/60000))+'분</small></strong><span class="price">'+won(a.price)+'</span>'+
          (a.seller===this.me?button("cancelBid:"+a.id,"등록 취소",!!a.bidder):input("bid"+a.id,"입찰",a.price+bidStep(a.price))+button("bid:"+a.id,"입찰")+button("buy:"+a.id,"즉시구매 "+won(a.buy)))+'</article>').join("")+
        (listings.length?"":"<p>표시할 경매 물품이 없어요.</p>")+'<details '+(!listings.length?"open":"")+'><summary>물품 등록</summary>'+form+'</details>';
    }
    if(tab==="거래"&&this.trading){
      const t=this.current(b);if(!t)return this.endTrade();
      const i=t.names.indexOf(this.me),bot=this.peer.startsWith("bot:");
      this.revision=t.version;
      const half=(j:number)=>{
        const o=t.offers[j],keys=Object.keys(o).filter(k=>k!=="cash"&&o[k]),suffix=j===i?"":"Bot";
        const edit=(k:number)=>j===i||bot?'data-do="edit'+suffix+':'+k+'"':"disabled";
        return '<section><strong>'+(j===i?"내 거래":"상대방 · "+esc(peer?.name??""))+'</strong> <small>'+(t.approvals[j]?"승인 완료":"승인 대기")+'</small>'+
          (j!==i&&bot?button("approveBot","가상 승인",t.approvals[j]):"")+
          '<div class="offer">'+Array.from({length:8},(_,k)=>'<button '+edit(k)+' title="'+(keys[k]?esc(label(keys[k])):"물품 추가")+'">'+(keys[k]?picture(keys[k],o[keys[k]]):"")+'</button>').join("")+
          '</div><button class="coins" '+edit(8)+'>🪙 '+won(o.cash||0)+'</button></section>';
      };
      body=half(i)+'<center>⇅</center>'+half(1-i)+'<footer>'+button("cancel","거절")+button("approve","승인",t.approvals[i])+'</footer>';
      if(this.edit>=0){
        const j=this.botEdit?1-i:i,suffix=this.botEdit?"Bot":"",o=t.offers[j],pool={...(this.botEdit?this.bot(b):all)};add(pool,o);
        const k=Object.keys(o).filter(k=>k!=="cash"&&o[k])[this.edit];
        body+='<fieldset><strong>'+(this.botEdit?"상대방":"내 거래")+'</strong><select id="item'+suffix+'"><option value="">물품 빼기</option>'+itemOptions(pool)+'</select>'+
          input("qty"+suffix,"수량",o[k]||1)+input("cash"+suffix,"원화",o.cash||0,0)+button("offer"+suffix,"반영")+button("back","취소")+'</fieldset>';
      }
    }else if(tab==="거래")body=button("tab:친구","친구 목록에서 거래 상대 선택");
    if(tab==="명령어"&&isAdmin())body="<p>꺾쇠는 필수 값, 대괄호는 생략 가능한 값이에요. 종류는 재료 이름, 아이템은 도감 번호를 입력하세요.</p>"+commands.map((cmd,i)=>'<article>/'+esc(cmd)+" "+button("insert:"+i,"입력")+button("run:"+i,"실행")+"</article>").join("");
    const nav=tab==="도감"?[tabButton("current","전체",true)]:
      tabs.map(t=>tabButton("tab:"+t,t,t===tab||tab==="프로필"&&t==="친구"));
    if(tab==="경매장")nav.splice(0,nav.length,...["scale","vault","hammer"].map((key,i)=>
      '<button data-do="auction:'+i+'" aria-label="'+["경매장","내 판매","내 입찰"][i]+'" '+(i===this.auctions?"disabled":"")+'>'+relief(key)+'</button>'));
    if(tab==="내 프로필"||tab==="명령어")nav.splice(0,nav.length,tabButton("current",tab,true),tabButton("tab:장비","장비"),tabButton("tab:친구","친구"));
    if(tab==="프로필"||tab==="내 프로필")nav.splice(0,nav.length,tabButton("current",tab,true));
    const d=this.dialog,scroll=d.querySelector("header strong")?.textContent===tab?d.querySelector("main")?.scrollTop??0:0;
    d.toggleAttribute("data-trading",!!this.trading);d.dataset.page=tab;
    d.innerHTML='<header><strong>'+esc(tab)+'</strong><button data-do="close" aria-label="닫기">×</button></header><nav class="folders">'+nav.join("")+'</nav><output></output><main>'+body+'</main>';
    if(tab==="도감"){
      const counts={...all,...c.extras,...h.misc()};
      book(d.querySelector(".collection-book")!,key=>!!counts[key]||key.startsWith("i:")&&(me.gear.owned.includes(+key.slice(2))||c.seen.includes(+key.slice(2))));
    }
    const lot=d.querySelector<HTMLSelectElement>("#lot");
    if(lot){
      const price=()=>{
        const value=byKey.get(lot.value)?.cost??1;
        const start=d.querySelector<HTMLInputElement>("#start")!;
        start.value=start.min=String(Math.max(1,Math.ceil(value*.3)));
        d.querySelector<HTMLInputElement>("#buyout")!.value=String(Math.max(2,value));
      };
      lot.onchange=price;price();
    }
    d.querySelector("output")!.textContent=this.feedback||(tab==="경매장"?"":"보유 "+won(h.balance()));
    d.querySelector("main")!.scrollTop=scroll;
    if(tab==="경매장"||tab==="도감"&&this.section>=4)h.thumbnails(d);
    if(this.trading){
      h.thumbnails(d);d.querySelector("output")!.textContent=this.feedback||"이동 시 거래가 취소돼요";
    }
    if(tab==="거래"&&peer){
      const t=this.current(b);
      t?.offers.forEach((o,i)=>{
        const suffix=t.names[i]===this.me?"":"Bot";
        const key=Object.keys(o).filter(k=>k!=="cash"&&o[k]>0)[this.edit];
        const field=(name:string)=>d.querySelector<HTMLInputElement>("#"+name+suffix);
        if(!field("item"))return;
        field("cash")!.value=String(o.cash??0);
        if(key){field("item")!.value=key;field("qty")!.value=String(o[key])}
      });
    }
    if((tab==="프로필"||tab==="내 프로필")&&peer){h.portrait(peer,d.querySelector("canvas")!);h.thumbnails(d)}
  }
  private bot(b:Board){
    return b.bots[this.peer]??={cash:100000,brick:100,ochre:50,bug:10,"b:1":2};
  }
  private async click(action:string){
    const [op,...parts]=action.split(":"),arg=parts.join(":"),id=Number(arg);
    const h=this.h,d=this.dialog,read=(key:string)=>(d.querySelector<HTMLInputElement>("#"+key)?.value??"");
    this.feedback="";
    if(this.trading){
      if(op==="cancel"||op==="close")return this.cancelTrade();
      if(!h.near(this.trading))return this.cancelTrade();
      if(op==="back"||op.startsWith("edit")){
        this.edit=op==="back"?-1:id;this.botEdit=op==="editBot";return this.render(this.read());
      }
      if(op.startsWith("approve")){
        const t=this.current(this.read());
        if(t?.offers.some(o=>Object.entries(o).some(([k,n])=>{
          if(!n)return false;
          const item=k.startsWith("i:")?samples[+k.slice(2)]:undefined;
          return k==="cash"&&n>=500000||["b:4","b:5"].includes(k)||item?.slot===5||(item?.number??0)>=15||/전설|명품/.test(label(k));
        }))&&!confirmChoice("⚠️ 고가의 아이템이 포함되어 있습니다. 정말 거래하시겠습니까?"))return;
      }
    }
    if(op==="close")return d.close();
    if(op==="auction"){this.auctions=id;this.render(this.read());d.querySelector("main")!.scrollTop=0;return}
    if(op==="book"&&sections[id]){this.section=id;this.render(this.read());d.querySelector("main")!.scrollTop=0;return}
    if(op==="tab")return this.open(arg);
    if(op==="person")return this.open("프로필",arg);
    if(op==="trade"||op==="deal")return this.open("거래",arg||this.peer);
    if(op==="board"){d.close();return h.board(this.peer)}
    if(op==="friend"){this.friend(this.peer);return this.render(this.read())}
    if(op==="wear"){h.equip(id);return this.render(this.read())}
    if(op==="insert"||op==="run"){
      if(!isAdmin()||!commands[id])return;
      const [cmd,...hint]=commands[id].split(" ");
      if(op==="run"){
        const value=hint.length?promptText(hint.join(" ")):"";
        if(value===null)return;
        d.close();h.command("/"+cmd+" "+value);
      }else{
        d.close();
        const input=document.querySelector<HTMLInputElement>("#chat-dock-input")!;
        input.value="/"+cmd+" ";input.focus();
      }
      return;
    }
    if(remote.active&&(op==="craft"||op==="open"))return this.produce(d,op,{tier:id+1});
    const expected=this.revision,peerId=this.peer;

    const success=await this.run((b,delta)=>{
      if(op==="craft"){
        check(!!recipes[id]);delta.cash=-exchangeFees[id];
        const inv=this.inventory();
        for(const [k,n] of Object.entries(recipes[id])){
          if(k!=="insects"){delta[k]=-n;continue}
          let need=n;
          for(const bug of insects){
            const used=Math.min(need,inv[bug]??0);
            delta[bug]=-used;need-=used;
          }
          check(!need,"희귀 곤충이 부족해요");
        }
        delta["b:"+(id+1)]=1;
        this.feedback="+"+(id+1)+" 행운상자 교환 완료";
      }else if(op==="open"){
        check(h.collection.boxes[id]>0);
        const reward=boxReward(id+1,isAdmin());
        check(reward,"지금은 이 상자에 보상이 없어요");
        delta["b:"+(id+1)]=-1;add(delta,{[reward.key]:1});
        this.feedback=reward.name+" 획득";
      }else if(op==="list"){
        const item=read("lot"),price=+read("start"),buy=+read("buyout");
        check(item.startsWith("i:")&&this.inventory()[item]>0&&positive(price)&&price>=Math.ceil((byKey.get(item)?.cost??Infinity)*.3)&&positive(buy)&&buy>price);
        delta[item]=-1;
        b.list.push({item,id:nonce(),price,buy,seller:this.me,end:Date.now()+10800000});
      }else if(["bid","buy","cancelBid"].includes(op)){
        const a=b.list.find(a=>a.id===arg);
        if(!a)throw Error("경매가 종료됐어요");
        if(op==="cancelBid"){
          check(a.seller===this.me&&!a.bidder);this.finish(b,a);return;
        }
        check(!gmOnly(a.item)&&a.seller!==this.me);
        const amount=op==="buy"?a.buy:+read("bid"+arg);
        check(positive(amount)&&(op==="buy"||amount<a.buy&&amount>=a.price+bidStep(a.price)));
        if(a.bidder)this.credit(b,a.bidder,{cash:a.price});

        delta.cash=-amount;a.bidder=this.me;a.price=amount;
        if(op==="buy")this.finish(b,a);
      }else{
        check(peerId===this.peer&&expected===this.revision,"조건이 변경됐어요. 다시 확인하세요.");
        const bot=op.endsWith("Bot");
        check(this.people(b).some(p=>p.id===this.peer)&&(!bot||this.peer.startsWith("bot:")));
        const t=this.current(b);if(!t||!this.trading||!h.near(this.peer))throw Error("거래가 종료됐어요");
        this.verify(t);
        const i=t.names.indexOf(bot?this.peer:this.me);
        if(op==="cancel"){
          t.names.forEach((user,j)=>this.credit(b,user,t!.offers[j]));
          b.deals.splice(b.deals.indexOf(t),1);this.feedback="거래를 취소했어요";return;
        }
        if(op.startsWith("offer")){
          const suffix=bot?"Bot":"",item=read("item"+suffix),n=+read("qty"+suffix),cash=+read("cash"+suffix);
          const pool=bot?this.bot(b):delta;
          add(pool,t.offers[i]);
          check(cash===0||positive(cash));
          const next:Items={...t.offers[i],cash};
          const previous=Object.keys(next).filter(k=>k!=="cash"&&next[k])[this.edit];
          if(previous)delete next[previous];
          if(item){
            check(!gmOnly(item)&&positive(n)&&item!=="cash"&&(bot?pool[item]>0:!!this.inventory()[item]||!!t.offers[i][item]));
            next[item]=n;
          }
          check(Object.keys(next).length<=9);add(pool,next,-1);
          if(bot)check(Object.values(pool).every(x=>x>=0));
          this.edit=-1;t.offers[i]=next;this.reset(t);this.feedback="조건 반영 · 양쪽 승인 해제";
        }else if(op==="approve"||op==="approveBot"){
          check(t.offers.some(o=>Object.values(o).some(n=>n>0)),"거래 조건을 먼저 입력하세요");
          check(t.offers.every(o=>!Object.keys(o).some(gmOnly)));
          t.approvals[i]=true;
          if(t.approvals.every(Boolean)){
            t.names.forEach((user,j)=>this.credit(b,user,t!.offers[1-j]));
            b.deals.splice(b.deals.indexOf(t),1);this.feedback="양쪽 승인 · 거래 완료";
          }
        }
      }
    });
    if(success&&this.feedback==="양쪽 승인 · 거래 완료")h.toast(this.feedback);

  }
}
const labelId=(id:number)=>samples[id].name+" · "+description(id);
