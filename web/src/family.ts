import {openCharter} from "./charter";
import {charterPrice} from "./plots";
import {confirmChoice,promptText,showAlert} from "./input";
import {adjacent,pair,resolveMerge,type Merge} from "./bridge";
import {countdown,departure,lockout} from "./membership";
import {panel} from "./neighbours";
import {town,familyGuide} from "./town";
import {exchange,mailBadge,thumb} from "./exchange";
import {db,remote,rpc} from "./online";
import {indexIcon} from "./profile";
import {fees} from "./classification";
import {pool,enabled} from "./itemDistribution";
import {plotPrefix,routeProfile,transferPlot} from "./servers";
import {isAdmin} from "./wardrobe";
import {sound} from "./sound";
import {ledger,settle,submit,type Ledger,type Choice} from "./estate";
import {bricks,goods,won} from "./economy";
import {legacyCells,LAYER,center,FIRST_FLOOR,cell,finished,endCourse} from "./grid";
import {icon} from "./inventory";
import qr from "qrcode-generator";

import type {Plot} from "./types";
import type {Profile} from "./session";

// 로컬 QA 전용. 정식 출시 전 임시 건물 조작 UI와 함께 제거합니다.
export const TEMP_DEV_CONTROLS=false;
export const finishes=[
  ["크림","#ffe8bd"],["테라코타","#c96344"],["세이지","#93af89"],
  ["슬레이트","#66778a"],["샌드","#dcaf74"],["브라운","#8b573e"]
] as const;
export const BRICKS_PER_FLOOR=FIRST_FLOOR;
type Consent="approved"|"pending"|"off";
type Store={storeId:string;name:string;couponTitle:string;discountText:string;qrPrefix:string;consentStatus:Consent;storeType:"independent"|"franchise"};
export const stores:Store[]=[
  ["호매실 햇살베이커리","아메리카노 할인","아메리카노 1,000원 할인"],
  ["권선 달빛분식","튀김 증정","떡볶이 주문 시 튀김 1개 증정"],
  ["수원 솔숲카페","음료 할인","전 음료 15% 할인"],
  ["탑동 정원국수","곱빼기 서비스","잔치국수 곱빼기 무료 업그레이드"],
  ["금곡 바른떡집","미니 설기 증정","1만원 이상 구매 시 미니 설기 증정"]
].map(([name,couponTitle,discountText],i)=>({name,couponTitle,discountText,storeId:"local-"+i,qrPrefix:"AJIT-DEMO-"+i,consentStatus:"approved",storeType:"independent"}));

type Coupon={id:string;issued:number;used:boolean};
type Shell=Pick<FamilyState,"wall"|"cells"|"legacyCount"|"decor"|"finish">;
export interface FamilyState {
  signTier?:number;
  merge?:Merge;annexes?:Record<string,Shell>;
  memberKeys?:Record<string,string>;ownerName?:string;levels?:Record<string,number>;
  decor?:import("./decor").Layout[];
  storedDecor?:number[];created?:boolean;warehouse?:number[];gridVersion?:number;settled?:number;net?:number;
  canBuild?:Record<string,boolean>;familyNameChangeCount?:number;
  finish?:number;
  ticket:boolean;plot:string;base:string;trade:boolean;storeId:string;consentStatus:Consent;
  approval:boolean;requests:string[];members:string[];wall:string;cells?:number[];legacyCount?:number;coupons:Record<string,Coupon>;
}
import {clay} from "./clay";
type Hooks={openPanel:(name:string)=>void;level:()=>number;logout:()=>void;assistant:()=>void;transfer:(i:number,n:number)=>boolean;profile:(host:HTMLElement)=>void;settings:(host:HTMLElement)=>void;grant:(key:string)=>void;balance:()=>number;report:()=>void;camera:()=>void;exchange:(tab:string)=>void;credit:(amount:number)=>void;nearEstate:()=>boolean;pay:(amount?:number)=>boolean;move:(build:boolean)=>void;sync:()=>void;inside:()=>boolean;region:()=>void;rank:()=>void};
const day=86400000;
const btn=(id:string,label:string,active=false)=>`<button data-fam="${id}" aria-pressed="${active}">${label}</button>`;
const escapeText=(v:string)=>v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export class Family {
  readonly key:string;
  private region:string;
  private dialog=document.createElement("dialog");
  private timer=0;
  private couponStore="";
  personal!:FamilyState;
  private joined?:FamilyState;
  get state(){return this.joined??this.personal}
  set state(v:FamilyState){this.personal=v}
  private server?:{id:string|null;leader:boolean;count:number;build:boolean;name:string;remaining:number};
  private nextJoin=0;
  private revision=0;
  private get leftKey(){return "ajit.left."+localStorage.getItem("ajit.phase1.session")}
  private remaining=()=>{
    if(remote.active)return this.nextJoin-performance.now();
    const left=localStorage.getItem(this.leftKey);
    return left?Number(left)+lockout-Date.now():0;
  };
  private restricted(){
    if(this.remaining()<=0)return false;
    this.menu("팸");return true;
  }
  get leader(){return remote.active?!!this.server?.leader:!this.joined}
  get canBuild(){return remote.active?!!this.server?.build:this.leader||this.joined?.canBuild?.[this.nickname]===true}
  labels=["닉네임","팸명","업체명"]
  shown:boolean[]=JSON.parse(localStorage.getItem("ajit.names")??"[true,true,true]")
  rename(free=false){
    if(!free&&!enabled("rename","shop"))return;
    if(!this.leader||!this.state.created||this.state.familyNameChangeCount||this.read()?.familyNameChangeCount)return;
    const name=promptText(free?"팸명 변경권 사용":"팸명 변경권 · 1,000,000원 (첫 변경만 원화 가능)")?.trim().normalize("NFKC");
    if(!name)return;
    if(!/^[가-힣a-zA-Z0-9]{2,16}$/.test(name)||/피클|아지트|피코|아띠|운영|관리자|공식|안내원|admin|gm|시발|씨발|병신|개새끼/i.test(name)||
      this.duplicate(name)||this.plots.some(p=>this.ownerName(p).toLowerCase()===name.toLowerCase())||stores.some(s=>s.name===name))return showAlert("이미 사용 중이거나 사용할 수 없는 팸명이에요.");
    if(confirmChoice(name+"으로 변경할까요?"+(free?"":" 1,000,000원이 차감돼요."))){
      if(!free&&!this.hooks.pay(fees.family))return showAlert("원화가 부족해요.");
      Object.assign(this.state,{base:name,trade:false,familyNameChangeCount:1});this.save();
    }
  }
  snapshot(plot:Plot):FamilyState|undefined{
    if(!plot.ownerId?.startsWith("ajit.phase1.fam."))return;
    const s=JSON.parse(localStorage.getItem(plot.ownerId)??"null");
    if(!s)return;
    this.migrate(s);
    if(s.plot!==plot.id)return {...s,plot:plot.id,wall:"",cells:undefined,decor:[],legacyCount:undefined,...s.annexes?.[plot.id]};
    return s;
  }
  changeNickname(name:string){
    const old=this.nickname;
    const update=(f:FamilyState)=>{
      for(const list of [f.members,f.requests])if(list.includes(old))list[list.indexOf(old)]=name;
      for(const dict of [f.canBuild,f.levels,f.memberKeys])if(dict&&old in dict){Object.assign(dict,{[name]:dict[old]});delete dict[old]}
    };
    this.nickname=this.personal.ownerName=name;update(this.personal);
    localStorage.setItem(this.key,JSON.stringify(this.personal));
    for(const p of this.plots){
      const f=this.snapshot(p);
      if(f&&(f.members.includes(old)||f.requests.includes(old))){
        update(f);localStorage.setItem(p.ownerId!,JSON.stringify(f));
      }
    }
    this.occupancy();
  }
  private nickname:string;
  constructor(profile:Profile,private plots:Plot[],private hooks:Hooks){
    this.nickname=profile.nickname;
    const plan=routeProfile(profile);
    this.region=plotPrefix(plan.to);
    const legacy="ajit.phase1.fam."+profile.province+"."+profile.city+".";
    profile.familyIdentity??=profile.nickname;
    this.key=legacy+localStorage.getItem("ajit.phase1.session")+"."+profile.familyIdentity;
    const savedNet=profile.family?.net??0;
    plan.profile.family=this.read()??profile.family;
    const oldLease=legacy+plan.profile.family?.plot;
    transferPlot(plan,this.key,plots.map(p=>p.id));
    if(localStorage.getItem(oldLease)===this.key)localStorage.removeItem(oldLease);
    Object.assign(profile,plan.profile);
    this.state=profile.family??this.read()??{
      ticket:false,plot:"",base:profile.nickname+"팸",trade:false,storeId:"",consentStatus:"off",
      approval:false,requests:[],members:[],wall:"",coupons:{}
    };
    window.addEventListener("distributionchange",()=>{
      if(this.dialog.open&&this.dialog.querySelector('[data-fam="idx-운영자"][aria-pressed=true]'))this.menu("운영자");
    });
    this.personal.ownerName=this.nickname;this.personal.net=savedNet;
    this.migrate(this.personal);
    if(this.personal.plot)this.personal.created=true;
    const book=this.book();
    this.reconcile(book);
    this.collect(book);
    localStorage.setItem(this.key,JSON.stringify(this.personal));
    this.dialog.id="fam";
    document.body.append(this.dialog);
    this.dialog.onclose=()=>{pressed=false;clearInterval(this.timer)};
    // A touch on a world sign opens this dialog during pointerup. Its synthetic
    // click must not dismiss the new dialog or activate a button underneath.
    let pressed=false;
    this.dialog.onpointerdown=()=>pressed=true;
    this.dialog.onpointercancel=()=>pressed=false;
    this.dialog.onclick=e=>{
      if(e.detail&&!pressed)return;
      pressed=false;
      const button=(e.target as HTMLElement).closest("button");
      if(e.target===this.dialog&&!button&&(e as MouseEvent).clientX<this.dialog.getBoundingClientRect().left)this.dialog.close();
      if(button?.dataset.fam)void this.click(button.dataset.fam,button);
    };
    this.dialog.onchange=e=>{
      const t=e.target as HTMLSelectElement;
      if(t.id==="store-choice"){
        this.remember();this.state.storeId=t.value;
        this.state.consentStatus=t.value?"pending":"off";
        this.save();this.manage();
      }
    };
    this.occupancy();
    const check=()=>{if(Date.now()>=this.book().deadline)void this.closeMonth(false)};
    if(remote.active){
      const refresh=()=>void this.onlinePlots().catch(()=>{});
      queueMicrotask(refresh);
      window.addEventListener("ajit:sync",refresh);
      db.channel("beta.plots")
        .on("postgres_changes",{event:"*",schema:"public",table:"plots"},refresh)
        .on("postgres_changes",{event:"*",schema:"public",table:"family_members"},refresh).subscribe();
      window.addEventListener("online",refresh);
      window.setInterval(()=>void rpc("market_action",{op:"refresh"}).catch(()=>{}),60000);
    }else{window.setInterval(check,15000);queueMicrotask(check)}
    window.addEventListener("storage",e=>{
      if(!e.key?.startsWith(this.region)&&!e.key?.startsWith("ajit.phase1.fam."))return;
      const net=this.personal.net??0;
      if(e.key===this.key||e.key===this.region+"ledger")this.personal=this.read();
      this.personal.net=net;this.collect(this.book());
      this.occupancy();this.hooks.sync();
    });
  }
  private async onlinePlots(){
    const epoch=++this.revision;
    const [lots,own]=await Promise.all([
      db.from("plots").select("plot_no,family_id,building_data,families(name,owner_id)"),
      rpc("family_status")
    ]);
    if(!lots.data||!own||epoch!==this.revision)return;
    const changed=this.server?.id!==own.id||this.server?.leader!==own.leader;
    this.server=own;remote.family=own.id??"";
    this.nextJoin=performance.now()+own.remaining;
    this.personal.created=!!own.id;this.personal.base=own.name??this.nickname+"팸";
    let mine="";
    for(const p of this.plots){
      const row=lots.data.find(v=>v.plot_no===p.number);
      const fam=row?.families as unknown as {name:string;owner_id:string}|null;
      const spec=row?.building_data;
      const brick=["red","yellow","blue","marble","glass","crystal"].indexOf(spec?.brick);
      const key=this.region+p.id;
      if(!fam&&brick<0){localStorage.removeItem(key);continue}
      const self=!!own.id&&row?.family_id===own.id;
      const owner=self?this.key:"ajit.phase1.fam.server."+p.id;
      const state:FamilyState=self?this.personal:{
        ticket:false,plot:p.id,base:fam?.name??"",trade:false,storeId:"",consentStatus:"off",
        approval:false,requests:[],members:[],wall:"",coupons:{},created:true,gridVersion:2
      };
      state.signTier=[0,1,2].includes(spec?.signTier)?spec.signTier:0;
      if(self){mine=p.id;state.plot=p.id}
      if(brick>=0||!self){
        state.wall=brick<0?"":String(brick).repeat(endCourse(spec.floors));
        state.cells=legacyCells(state.wall.length);state.legacyCount=state.wall.length;
      }
      localStorage.setItem(owner,JSON.stringify(state));localStorage.setItem(key,owner);
    }
    if(this.personal.plot&&!mine){this.personal.cells=[];this.personal.wall=""}
    this.personal.plot=mine;
    if(changed&&this.dialog.open){
      for(const tab of ["프로필","팸"])if(this.dialog.querySelector('[data-fam="idx-'+tab+'"][aria-pressed=true]'))this.menu(tab);
    }
    localStorage.setItem(this.key,JSON.stringify(this.personal));
    this.occupancy();this.hooks.sync();
  }
  ownerName(plot:Plot){
    if(!plot.ownerId)return "";
    if(plot.ownerId===this.key)return this.name;
    if(!plot.ownerId.startsWith("ajit.phase1.fam."))return "선점 부지";
    const other:FamilyState=JSON.parse(localStorage.getItem(plot.ownerId)??"null");
    if(!other)return "선점 부지";
    const shop=stores.find(s=>s.storeId===other.storeId&&s.consentStatus==="approved");
    return other.trade&&finished(other.cells??legacyCells(other.wall.length))>0&&other.consentStatus==="approved"&&shop?shop.name:other.base;
  }
  private occupancy(){
    this.joined=undefined;
    for(const p of this.plots){
      p.ownerId=localStorage.getItem(this.region+p.id);
      if(!remote.active&&!this.personal.created&&!this.personal.plot&&p.ownerId&&p.ownerId!==this.key){
        const other=this.snapshot(p);
        if(other?.members.includes(this.nickname))this.joined=other;
      }
    }
  }
  get bridge(){
    const s=this.state;
    if(remote.active||!s.created||!s.merge||![s.merge.left,s.merge.right].includes(s.plot))return;
    return resolveMerge(this.plots,s.merge);
  }
  bridgeOwned(){
    const g=this.bridge;
    return !!g&&[g.a,g.b].every(p=>localStorage.getItem(this.region+p.id)===p.ownerId);
  }
  get neighbor(){
    const g=this.bridge;
    return g&&(g.a===this.plot?g.b:g.a);
  }
  get roofsReady(){
    const other=this.neighbor;
    if(!other||!this.complete)return false;
    const shell=this.state.annexes?.[other.id];
    return !!shell&&finished(shell.cells??legacyCells(shell.wall.length))>0;
  }
  reconcileBridge(){
    for(const p of this.plots)p.plotGroupId=p.id;
    const g=this.bridge;
    if(g){g.a.plotGroupId=g.b.plotGroupId=g.a.id;return}
    if(this.state.merge&&!remote.active){
      delete this.state.merge;
      if(this.leader)localStorage.setItem(this.key,JSON.stringify(this.state));
    }
  }
  private mergeControls(){
    const p=this.plot;if(!p)return "";
    if(this.bridge)return btn("split","합병 해제")+btn("switch-lot","다른 부지 건축 · "+this.neighbor!.number)+"<p>양쪽 1층 완공 후 천장부터 연결해요. 아래 길은 비워 둬요.</p>";
    const options=this.plots.filter(q=>adjacent(p,q)&&q.ownerId===this.key);
    return options.length?options.map(q=>btn("merge:"+q.id,"좌우 합병 · "+p.number+" + "+q.number)).join(""):
      "<p>좌우 합병 · 같은 줄 18m 간격의 이웃 부지를 같은 팸이 소유해야 해요.</p>";
  }
  get plot(){return this.plots.find(p=>p.id===this.state.plot)}
  levelsAt(plot:Plot){
    if(plot.id===this.plot?.id)return this.floors;
    const state=this.snapshot(plot);
    return state?finished(state.cells??legacyCells(state.wall.length)):0;
  }
  // Local preview only. Resolve the owner from the channel, not the caller.
  canEnter(plotId:string){
    if(isAdmin())return this.plots.some(p=>p.id===plotId&&this.levelsAt(p)>0);
    if(remote.active)return !!this.server?.id&&this.personal.plot===plotId&&this.complete;
    const owner=localStorage.getItem(this.region+plotId);
    if(!owner?.startsWith("ajit.phase1.fam."))return false;
    try{
      const building:FamilyState=JSON.parse(localStorage.getItem(owner)??"null");
      if(!building||building.plot!==plotId||!finished(building.cells??legacyCells(building.wall.length)))return false;
      if(owner===this.key)return this.state.plot===plotId&&this.complete;
      return !this.personal.plot&&building.members.includes(this.nickname);
    }catch{return false}
  }
  recordLevel(level:number){
    const s=this.state;if(!s.created||s.levels?.[this.nickname]===level)return;
    const key=this.joined?this.plot?.ownerId:this.key;
    if(!key)return;
    const saved:FamilyState=JSON.parse(localStorage.getItem(key)??"null")??s;
    s.levels=saved.levels={...saved.levels,[this.nickname]:level};
    localStorage.setItem(key,JSON.stringify(saved));
  }
  get floors(){return finished(this.state.cells??legacyCells(this.state.wall.length))}
  get complete(){return this.floors>0}
  get store(){return stores.find(s=>s.storeId===this.state.storeId)}
  get linked(){return this.complete&&this.state.consentStatus==="approved"&&this.store?.consentStatus==="approved"?this.store:undefined}
  get name(){return this.state.trade&&this.linked?this.linked.name:this.state.base}
  get progress(){return this.state.wall.length.toLocaleString("ko-KR")+" / "+BRICKS_PER_FLOOR.toLocaleString("ko-KR")+"장"}
  save(){
    if(this.joined){
      const p=this.plot;
      if(!p||!this.ownsPlot())return;
      const owner=this.snapshot(p)!;
      if(!owner.canBuild?.[this.nickname]||!owner.members.includes(this.nickname)||owner.plot!==this.state.plot)return;
      if(owner.merge?.left!==this.state.merge?.left||owner.merge?.right!==this.state.merge?.right)return;
      const {wall,cells,legacyCount,finish,warehouse,gridVersion,decor,merge}=this.state;
      localStorage.setItem(p.ownerId!,JSON.stringify(Object.assign(owner,{wall,cells,legacyCount,finish,warehouse,gridVersion,decor,merge})));
    }else localStorage.setItem(this.key,JSON.stringify(this.state));
    this.hooks.sync();
  }
  private page(title:string,body:string){
    clearInterval(this.timer);
    this.dialog.classList.remove("actions-drawer");
    this.dialog.classList.remove("indexed","oak","home-menu");
    delete this.dialog.dataset.menu;
    this.dialog.innerHTML=`<header><h2>${title}</h2><button data-fam="close" aria-label="닫기">×</button></header><section>${body}</section>`;
    if(!this.dialog.open)this.dialog.showModal();
    this.dialog.scrollTop=0;
  }
  menu(tab="메뉴"){
    if(tab==="메뉴"){
      const item=(id:string,label:string,symbol:string,detail="")=>btn(id,
        '<i>'+icon(symbol)+'</i><span>'+label+'</span>'+detail+icon("next"));
      const group=(title:string,rows:string)=>'<div class="menu-group"><h3>'+title+'</h3>'+rows+'</div>';
      const account='<small>'+escapeText(this.nickname)+' · Lv.'+this.hooks.level()+
        '<br>보유 '+won(this.hooks.balance())+'</small>';
      this.page("아지트 메뉴",
        group("내 정보",item("idx-프로필","프로필","smile",account))+
        group("가방 · 경제 · 거래",
          item("bag","가방","bag")+item("shop","상점","shop")+item("auction","경매장","hammer")+
          item("catalog","도감","book")+item("idx-도감","행운상자 · 장비","ticket"))+
        group("팸 · 커뮤니티",
          item("idx-팸","팸 · 랭킹","estate")+item("idx-친구","친구","group")+item("ranking","랭킹","star")+
          (remote.active?item("idx-우편함","우편함","mail"):""))+
        group("이동 · 설정",
          item("map","동네 지도","map")+item("idx-설정","설정","settings")+item("notice","도움말","report"))+
        (isAdmin()?group("운영자 전용",item("idx-운영자","운영자","key")):""));
      this.dialog.classList.add("oak","home-menu");
      const mail=this.dialog.querySelector<HTMLElement>('[data-fam="idx-우편함"]');
      if(mail)void mailBadge(mail);
      return;
    }
    const icons:Record<string,string>={manage:"⌂",estate:"▤",friends:"♧",catalog:"▥",exchange:"♢",region:"◎",ranking:"★",camera:"↺",notice:"✉",commands:"⌘"};
    const row=(id:string,label:string,note="")=>btn(id,
      '<i aria-hidden="true">'+(icons[id]??"+")+'</i><span>'+label+(note?"<small>"+note+"</small>":"")+'</span><b aria-hidden="true">›</b>');
    const panes:Record<string,string>={
      프로필:"",
      팸:row("manage","팸 관리",this.plot?this.plot.number+" · "+this.progress:"팸 만들기와 부지 선택")+row("estate","부동산","월간 입찰 · 방어"),
      친구:row("friends","친구 목록","친구 정보 · 1:1 거래"),
      도감:row("catalog","통합 아이템 도감","6개 분류 · 수집률")+row("exchange","행운상자 · 장비","교환 · 개봉 · 장착"),
      설정:row("hud279","HUD 버튼 편집","위치 · 크기 · 투명도")+row("region","서버 변경","상세 지역별 진행도 이어하기")+this.labels.map((v,i)=>btn("label"+i,'<span>'+v+' 표시</span><i class="switch" aria-hidden="true"></i>',this.shown[i])).join("")+row("ranking","채널 순위")+row("camera","시점 초기화")+row("notice","공지 · 업데이트"),
    };
    if(remote.active)panes.팸=row("online-fam","팸·부지","온라인 개설 · 월간 입찰")+row("online-deal","거래","거래 요청 확인")+row("online-auction","경매장");
    if(remote.active)panes.우편함="";
    if(isAdmin())panes.운영자=row("assistant","대화형 AI","계획 확인 후 적용 · 미리보기")+row("commands","운영자 명령어","채팅 단축어");
    if(!Object.hasOwn(panes,tab))return;
    this.page(tab==="팸"?"우리 팸":tab,tab==="프로필"?panes[tab]:'<h3>'+tab+'</h3>'+panes[tab]);
    this.dialog.classList.add("indexed");
    if(tab==="설정"||tab==="팸"){
      this.dialog.classList.add("oak");this.dialog.dataset.menu=tab;
    }
    const nav=document.createElement("nav");
    nav.innerHTML=Object.keys(panes).map((name,i)=>btn("idx-"+name,indexIcon(i,name===tab)+name,name===tab)).join("");
    this.dialog.append(nav);
    if(this.dialog.classList.contains("oak")){
      nav.insertAdjacentHTML("afterbegin",btn("idx-메뉴","메뉴"));
      if(tab==="팸"){
        const section=this.dialog.querySelector("section")!;
        const member=this.server?.id||(!remote.active&&this.state.created);
        const name=remote.active?this.server?.name:this.state.base;
        section.insertAdjacentHTML("afterbegin",'<article class="house-summary">'+clay("estate")+'<b>'+
          (member?escapeText(name??""):"소속 팸 없음")+'</b><small>'+(member?"팸원 "+(this.server?.count??this.state.members.length+1)+"명":"팸을 만들거나 가입하세요")+'</small></article>');
      }
    }
    const inbox=nav.querySelector<HTMLElement>('[data-fam="idx-우편함"]');
    if(inbox)void mailBadge(inbox);
    if(tab==="운영자"&&isAdmin()){
      const host=this.dialog.querySelector("section")!;
      const search=document.createElement("input"),list=document.createElement("div");
      const visibility=document.createElement("button");
      const label=()=>visibility.textContent=remote.hidden?"투명 모드 · 공개 모드로 변경":"공개 모드 · 투명 모드로 변경";
      label();host.prepend(visibility);
      visibility.onclick=()=>{if(isAdmin()){remote.hidden=!remote.hidden;label();window.dispatchEvent(new Event("ajit:visibility"))}};
      list.className="rewards236";search.placeholder="운영자 지급 · 이름 또는 ID";host.append(search,list);
      const refresh=()=>{list.innerHTML=pool("admin",true).filter(i=>(i.name+" "+i.key).includes(search.value.trim()))
        .map(i=>btn("reward-"+i.key,'<img loading="lazy" alt="" src="'+thumb(i.key)+'"><strong>'+escapeText(i.name)+'</strong><small>'+escapeText(i.category)+'</small>')).join("")};
      search.oninput=refresh;refresh();
    }
    const host=this.dialog.querySelector("section")!;
    if(tab==="프로필")this.hooks.profile(host);
    else host.classList.add("menu-cards");
    if(tab==="설정"){this.hooks.settings(host);host.prepend(sound.controls())}
    if(tab==="팸"||tab==="프로필"){
      if(remote.active?this.server?.id:this.state.created){
        const leave=document.createElement("button");
        leave.className="leave-family";leave.textContent="팸 탈퇴";leave.onclick=()=>this.confirmLeave();
        host.append(leave);
      }else countdown(host,this.remaining);
    }
    const logout=document.createElement("button");logout.className="beta-logout";
    logout.textContent=(remote.active?"온라인":"로컬 프리뷰")+" · 로그아웃";logout.onclick=this.hooks.logout;host.append(logout);
  }
  private confirmLeave(){
    const remaining=remote.active?(this.server?.count??1)-1:this.state.members.length;
    const action=departure(this.leader,remaining),target=this.server?.id;
    const title=action==="dissolve"?"팸을 해체하고 탈퇴할까요?":"정말 팸을 탈퇴할까요?";
    const note=action==="dissolve"?"부지와 시설이 해체됩니다. ":this.leader?"가장 먼저 가입한 멤버에게 팸장을 위임합니다. ":"";
    const {d,p,button}=panel(title,note+"탈퇴 후 12시간 동안 다른 팸에 가입하거나 새 팸을 만들 수 없어요.");
    button("취소");
    const yes=button("탈퇴",async()=>{
      if(yes.disabled)return;
      yes.disabled=true;
      try{
        if(remote.active){
          const result=await rpc("family_action",{op:action,target});
          this.revision++;this.server=result;remote.family="";
          this.nextJoin=performance.now()+result.remaining;
        }else{
          this.leaveLocal(action);
          localStorage.setItem(this.leftKey,String(Date.now()));
        }
        const clean:FamilyState={ownerName:this.nickname,gridVersion:2,ticket:false,plot:"",base:this.nickname+"팸",
          trade:false,storeId:"",consentStatus:"off",approval:false,requests:[],members:[],wall:"",coupons:{}};
        this.personal=clean;this.joined=undefined;
        localStorage.setItem(this.key,JSON.stringify(clean));
        this.occupancy();this.hooks.sync();d.close();this.menu("팸");
        if(remote.active)window.dispatchEvent(new Event("ajit:sync"));
      }catch(e){p.textContent=(e as Error).message;yes.disabled=false}
    });
  }
  private leaveLocal(action:string){
    const key=this.joined?this.plot?.ownerId:this.key;
    const owner:FamilyState=JSON.parse(localStorage.getItem(key??"")??"null");
    if(!key||!owner?.created||departure(this.leader,owner.members.length)!==action)throw Error("멤버가 바뀌었어요. 다시 확인하세요.");
    if(!this.leader){
      owner.members=owner.members.filter(n=>n!==this.nickname);
      delete owner.canBuild?.[this.nickname];delete owner.memberKeys?.[this.nickname];delete owner.levels?.[this.nickname];
      localStorage.setItem(key,JSON.stringify(owner));return;
    }
    const book=this.book(),next=owner.members.shift();
    const heir=next&&(owner.memberKeys?.[next]??"ajit.phase1.fam.successor."+this.region+next);
    if(heir){
      owner.ownerName=next;delete owner.levels?.[this.nickname];
      owner.net=book.net[heir]??0;
      localStorage.setItem(heir,JSON.stringify(owner));
    }
    for(const [id,lease] of Object.entries(book.leases))if(lease.owner===key){
      if(heir){lease.owner=heir;localStorage.setItem(this.region+id,heir)}
      else {delete book.leases[id];localStorage.removeItem(this.region+id)}
    }
    delete book.changes[key];delete book.net[key];
    for(const bid of book.bids)if(bid.owner===key){
      if(heir)bid.owner=heir;
      else this.hooks.credit(bid.choices.reduce((sum,c)=>sum+c.price,0));
    }
    book.bids=book.bids.filter(b=>b.owner!==key);
    localStorage.setItem(this.region+"ledger",JSON.stringify(book));
  }
  private duplicate(name:string){
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i)!;
      if(key===this.key||!key.startsWith("ajit.phase1.fam."))continue;
      const other=JSON.parse(localStorage.getItem(key)??"null");
      if((other?.created||other?.plot)&&other.base?.toLowerCase()===name.toLowerCase())return true;
    }
    return false;
  }
  private migrate(s:FamilyState){
    if(s.gridVersion===2)return;
    s.gridVersion=2;s.warehouse??=bricks.map(()=>0);
    const old=s.wall;
    if(!old)return;
    // Preserve the old course pattern for filled shells. For custom walls
    // collapse coincident larger cells and bank the surplus by material.
    const shell=old.length>=15000||!s.cells;
    const ids=shell?legacyCells(Math.min(old.length,FIRST_FLOOR)):s.cells!;
    const used=new Set<number>();s.cells=[];s.wall="";
    for(let i=0;i<old.length;i++){
      const v=ids[i],id=shell?v:cell((v%72-35.5)*.19,(Math.floor(v/72)%144-71.5)*.095,Math.floor(v/(72*144*2)));
      if(id===undefined||id<0||used.has(id)){s.warehouse[+old[i]]++;continue}
      used.add(id);s.wall+=old[i];s.cells.push(id);
    }
  }
  private book():Ledger{
    const k=this.region+"ledger",saved=localStorage.getItem(k);
    if(saved){
      const book:Ledger=JSON.parse(saved);
      for(const lease of Object.values(book.leases))lease.price=Math.max(10000,lease.price);
      return book;
    }
    const book=ledger(Date.now());
    for(const p of this.plots){
      const owner=localStorage.getItem(this.region+p.id);
      if(owner)book.leases[p.id]={owner,price:10000};
    }
    localStorage.setItem(k,JSON.stringify(book));return book;
  }
  private collect(book:Ledger){
    const net=book.net[this.key]??0;
    this.hooks.credit(net-(this.personal.net??0));this.personal.net=net;
  }
  private reconcile(book:Ledger){
    // Replay from a single journal write. The round marker prevents double returns.
    for(const [key,c] of Object.entries(book.changes)){
      const s:FamilyState=key===this.key?this.personal:JSON.parse(localStorage.getItem(key)??"null");
      if(!s||(s.settled??0)>=c.round)continue;
      this.migrate(s);
      if(c.lost){
        delete s.merge;delete s.annexes;
        for(const digit of s.wall)s.warehouse![+digit]++;
        const stock=s.storedDecor??=[];
        for(const floor of s.decor??[])for(const p of floor?.items??[])stock[p.id]=(stock[p.id]??0)+1;
        Object.assign(s,{wall:"",cells:[],decor:[],finish:undefined,legacyCount:0});
      }
      s.plot=c.plot;s.settled=c.round;s.created=true;
      localStorage.setItem(key,JSON.stringify(s));
    }
    for(const p of this.plots){
      const k=this.region+p.id,owner=book.leases[p.id]?.owner;
      if(owner)localStorage.setItem(k,owner);
      else localStorage.removeItem(k);
    }
  }
  private commit(book:Ledger){
    localStorage.setItem(this.region+"ledger",JSON.stringify(book));
    this.reconcile(book);this.collect(book);this.occupancy();
    localStorage.setItem(this.key,JSON.stringify(this.personal));this.hooks.sync();
  }
  async previewCommand(p:import("./gm").Plan){
    if(!isAdmin())throw Error("권한이 없어요.");
    const book=this.book(),before=structuredClone(book),saved=new Map<string,string|null>();
    const remember=(k:string)=>saved.set(k,localStorage.getItem(k));
    remember(this.key);
    for(const {owner} of Object.values(book.leases))remember(owner);
    for(const {owner} of book.bids)remember(owner);
    const self=structuredClone(this.personal);
    if(p.fn==="closeAuction"){
      settle(book,Date.now(),true);this.commit(book);
    }else if(p.fn==="clearPlot"||p.fn==="buildHouse"){
      const lot=this.plots.find(v=>v.number===p.plot)!;
      const key=lot.ownerId||"ajit.phase1.fam.demo."+this.region+lot.id;
      remember(key);
      const state:FamilyState=key===this.key?this.personal:JSON.parse(saved.get(key)??"null")??
        {...structuredClone(this.personal),base:"시범 "+p.plot,created:true,trade:false,plot:lot.id,wall:"",warehouse:[],decor:[],members:[],requests:[],coupons:{},gridVersion:2};
      if(!state.plot||state.plot!==lot.id)throw Error("부지 정보를 확인하세요.");
      const stock=state.warehouse??=[];
      for(const n of state.wall)stock[+n]=(stock[+n]??0)+1;
      state.wall=p.fn==="buildHouse"?String(p.brick).repeat(endCourse(p.floors)):"";
      state.cells=legacyCells(state.wall.length);state.legacyCount=state.wall.length;state.finish=undefined;
      localStorage.setItem(key,JSON.stringify(state));
      if(!lot.ownerId)book.leases[lot.id]={owner:key,price:10000};
      this.commit(book);
    }
    const after=JSON.stringify(book);
    return Object.assign(()=>{
      if(!isAdmin()||JSON.stringify(this.book())!==after)throw Error("정산 상태가 바뀌었어요.");
      for(const [k,v] of saved)if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
      this.personal.net=book.net[this.key]??0;
      this.hooks.credit((self.net??0)-this.personal.net);
      this.personal=self;this.commit(before);
    },{before:{ledger:before,owners:[...saved]}});
  }
  async closeMonth(test:boolean){
    if(test&&!isAdmin())return;
    await this.exclusive(this.region,()=>{
      const book=this.book();
      if(settle(book,Date.now(),test))this.commit(book);
    });
    if(test)this.showAuction();
  }
  private async bid(){
    if(!this.leader||!this.personal.created||!this.hooks.nearEstate())return;
    const choices:Choice[]=[];
    for(const [i,row] of this.dialog.querySelectorAll<HTMLElement>(".choice").entries()){
      const plot=row.querySelector("select")!.value,price=Number(row.querySelector("input")!.value);
      if(!plot&&!price)continue;
      if(i!==choices.length||!this.plots.some(p=>p.id===plot))return showAlert("1지망부터 차례로 선택하세요.");
      choices.push({plot,price});
    }
    try{
      await this.exclusive(this.region,()=>{
        const book=this.book();
        if(settle(book,Date.now())){this.commit(book);throw Error("마감됐어요. 새 회차를 확인하세요.")}
        submit(book,this.key,choices,this.hooks.balance());this.commit(book);
      });
      this.showAuction();
    }catch(e){showAlert((e as Error).message)}
  }
  private storageInfo(){
    const s=this.state;
    return "<article>팸 창고 · 건축 시 먼저 사용"+bricks.map((k,i)=>"<p>"+goods[k][0]+" "+(s.warehouse?.[i]??0)+btn("deposit-"+i,"가방에서 입금")+btn("withdraw-"+i,"꺼내기")+"</p>").join("")+
      (s.storedDecor??[]).map((n,i)=>n?btn("withdraw-"+(6+i),"회수 가구 #"+(i+1)+" × "+n+" 꺼내기"):"").join("")+"</article>";
  }
  estate(id=""){
    if(remote.active){void town("팸·부지");return}
    if(!this.hooks.nearEstate()){this.dialog.close();return}
    this.showAuction(id);
  }
  private showAuction(id=""){
    const book=this.book(),mine=book.bids.find(b=>b.owner===this.key),fund=book.realEstateTreasury;
    const form=[1,2,3].map(i=>'<label class="choice">'+i+'지망<select><option value="">부지 선택</option>'+
      this.plots.map(p=>'<option value="'+p.id+'" '+(i===1&&id===p.id?'selected':'')+'>'+p.number+'번 · '+(p.ownerId?escapeText(this.ownerName(p))+" "+won(book.leases[p.id]?.price??0):"빈 부지")+'</option>').join("")+
      '</select><input inputmode="numeric" type="number" min="10000" placeholder="최소 1만원"></label>').join("");
    this.page("부동산 · 월간 경매",'<article>'+new Date(book.deadline).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"})+
      ' 00:00 KST 마감 · 매월 1일<br>입찰금 전액 예치 후 낙찰가만 차감합니다. 종전 가격보다 5% 이상 높아야 소유권이 바뀌며 동액은 선입찰 우선입니다.</article>'+
      (!this.leader?"팸장만 입찰할 수 있어요.":!this.state.created?btn("manage","팸 만들기"):mine?mine.choices.map((c,i)=>'<p>'+ (i+1)+'지망 · '+this.plots.find(p=>p.id===c.plot)?.number+'번 · '+won(c.price)+' 예치</p>').join(""):form+btn("submit","입찰금 예치 · 제출"))+
      '<article>부동산 공용 금고 · '+won(fund.balance)+' · 행사 70% / 소각 30% · 낙찰 '+fund.history.length+'건</article>'+btn("manage","팸 관리")+(isAdmin()?btn("settle","[운영자] 경매 마감"):""));
  }
  private charter(){
    if(remote.active||this.restricted()||!this.leader||this.personal.created)return;
    this.dialog.close();
    openCharter(this.plots.map(p=>({...p,owner:p.ownerId?this.ownerName(p):""})),this.personal.ticket,async(name,id,tier,approval)=>{
      let error="";
      await this.exclusive(this.region,()=>{
        this.occupancy();
        const s=this.personal,book=this.book(),p=this.plots.find(p=>p.id===id);
        if(remote.active||!this.leader||s.created||this.read()?.created||!p||p.ownerId||book.leases[id]){
          error="부지를 다시 확인해 주세요.";return;
        }
        if(!/^[가-힣a-zA-Z0-9 ]{2,16}$/.test(name)||/피클|아지트|피코|아띠|운영|관리자|공식|안내원|admin|gm|시발|씨발|병신/i.test(name.replaceAll(" ",""))||this.duplicate(name)||stores.some(v=>v.name===name)){
          error="이미 사용 중이거나 사용할 수 없는 팸명이에요.";return;
        }
        if(!this.hooks.pay(charterPrice(tier,s.ticket))){error="원화가 부족해요.";return}
        Object.assign(s,{ticket:false,created:true,base:name,approval,plot:id,signTier:tier});
        book.leases[id]={owner:this.key,price:10000};
        this.commit(book);
      });
      return error;
    });
  }
  ownsPlot(){
    return !!this.plot&&(!this.leader||this.plot.ownerId===this.key)&&localStorage.getItem(this.region+this.state.plot)===this.plot.ownerId&&!!this.plot.ownerId&&this.canBuild;
  }
  offerPlot(id:string){this.estate(id)}
  private naming(){
    const s=this.state;
    return `<h3>팸 이름</h3><div>${btn("direct","직접 팸명",!s.trade)}${btn("trade","등록 상호명",s.trade)}</div>
      <label>기본 팸명<input maxlength="16" id="fam-name" ${this.state.created?"readonly":""} value="${escapeText(s.base)}"></label>
      <label>가상 업체 선택<select id="store-choice"><option value="">연결 안 함</option>${stores.map(x=>`<option value="${x.storeId}" ${s.storeId===x.storeId?"selected":""}>${x.name}</option>`).join("")}</select></label>
      <p>독립 점포는 점주 동의, 프랜차이즈는 본사 승인이 필요해요. 완공 후 등록할 수 있고 비노출 시 기본 팸명으로 돌아가요.</p>`;
  }
  manage(useTicket=false){
    if(remote.active){void town("팸·부지");return}
    const s=this.state;
    if(useTicket&&!s.created)return this.charter();
    if(!this.plot){
      this.occupancy();
      this.page("팸 관리",s.created?escapeText(s.base)+this.storageInfo()+btn("settings","팸 설정")+btn("estate","월간 부지 경매"):
        btn("charter","팸 개설 · 건설")+
        this.plots.filter(p=>p.ownerId).map(p=>'<button data-fam="join" data-id="'+p.id+'">'+escapeText(this.ownerName(p))+(this.snapshot(p)?.requests.includes(this.nickname)?" · 승인 대기":" · 가입")+'</button>').join(""));
      return;
    }
    if(!this.leader)return this.page("팸 관리",escapeText(this.name)+" · "+this.progress+btn("visit","부지 이동")+btn("build","건축 모드 입장"));
    this.page("팸 관리",`<article><small>${this.complete?"1층 완공":"건설 중"} · ${this.plot.number}</small><h2>${escapeText(this.name)}</h2>
      ${s.trade?"등록 상호명":"직접 팸명"} · ${s.approval?"승인 후 가입":"자유 가입"}
      <progress max="${BRICKS_PER_FLOOR}" value="${s.wall.length}"></progress>1층　${this.progress}<small>하루 375장 기준 한 달에 3층</small>
      <p>업체 · ${this.linked?.name??"미등록"}　간판 · ${this.linked?"노출":"없음"}</p></article>
      <div>${this.mergeControls()}${this.storageInfo()}${btn("visit","부지 이동")}${btn("build","건설 진입")}</div>
      ${!this.complete&&TEMP_DEV_CONTROLS?btn("fill","[임시] 1층 완공 테스트"):""}
      ${btn("settings","팸 설정 · 가입 신청 "+s.requests.length+"건")}
      ${this.naming()}${btn("save","팸명 저장")}
      <p>${this.store?.name??"선택한 업체 없음"} · ${s.consentStatus==="approved"?"동의 완료":s.consentStatus==="pending"?"등록 대기":"비노출"}</p>
      ${this.complete&&this.store?btn("link","동의 업체 등록"):""}
      <div>${btn("hide","비노출")}${btn("unlink","연결 해제")}</div>${btn("wallet","내 쿠폰")}`);
  }
  private settings(){
    const s=this.state;
    this.page("팸 설정",`<h3>가입 방식</h3><div>${btn("free","자유 가입",!s.approval)}${btn("approval","승인 후 가입",s.approval)}</div>
      <h3>승인 대기 · ${s.requests.length}</h3>${s.requests.map((n,i)=>escapeText(n)+'<div>'+btn("yes"+i,"수락")+btn("no"+i,"거절")+'</div>').join("")}
      <p>가입 멤버 · ${s.members.map((n,i)=>btn("grant"+i,escapeText(n)+" · 건축 "+(s.canBuild?.[n]?"ON":"OFF"))).join("")||"없음"}</p>${btn("request","로컬 테스트 · 가입 신청 추가")}${btn("manage","팸 관리")}`);
  }
  private remember(){
    const name=this.dialog.querySelector<HTMLInputElement>("#fam-name")?.value.trim();
    if(name&&!this.state.created)this.state.base=name.slice(0,16);
  }
  private async click(id:string,source:HTMLButtonElement){
    if(["join","create","buy"].includes(id)&&this.restricted())return;
    const s=this.state;
    this.remember();
    if(id.startsWith("merge:")||id==="split"||id==="switch-lot"){
      if(remote.active||!this.leader||!this.ownsPlot()||!this.plot)return;
      this.occupancy();
      if(id.startsWith("merge:")){
        const other=this.plots.find(p=>p.id===id.slice(6));
        if(!other||s.merge)return;
        try{s.merge=pair(this.plot,other,this.key)}catch(e){return showAlert((e as Error).message)}
      }else if(id==="split"){
        if(!confirmChoice("연결부의 벽돌을 제거하고 합병을 해제할까요?"))return;
        delete s.merge;
      }else{
        const q=this.neighbor;if(!q||this.hooks.inside())return;
        const {wall,cells,legacyCount,finish,decor}=s;
        const shells=s.annexes??={};shells[s.plot]={wall,cells,legacyCount,finish,decor};
        Object.assign(s,{wall:"",cells:undefined,legacyCount:undefined,finish:undefined,decor:[]},shells[q.id],{plot:q.id});
        delete shells[q.id];
      }
      this.save();return this.manage();
    }
    if(id==="bag"||id==="shop"){this.dialog.close();return this.hooks.openPanel(id)}
    if(id==="map"){this.dialog.close();return document.querySelector<HTMLButtonElement>("#mini-map")!.click()}
    if(id==="idx-우편함"){this.dialog.close();return exchange("우편함")}
    if(id.startsWith("idx-"))return this.menu(id.slice(4));
    if(/^(deposit|withdraw)-/.test(id)&&this.leader&&s.created){
      const i=Number(id.split("-")[1]),out=id.startsWith("withdraw");
      const stock=i<6?(s.warehouse??=bricks.map(()=>0)):(s.storedDecor??=[]),index=i<6?i:i-6;
      const n=Number(promptText("이동 수량","1"));
      if(!Number.isSafeInteger(n)||n<1||out&&n>(stock[index]??0)||!out&&i>=6)return;
      if(!this.hooks.transfer(i,out?n:-n))return showAlert("가방 수량 또는 공간을 확인해 주세요.");
      stock[index]=(stock[index]??0)+(out?-n:n);this.save();return this.manage();
    }
    if(id==="join"){
      const p=this.plots.find(p=>p.id===source.dataset.id);
      if(!p?.ownerId||this.personal.created||this.joined)return;
      const owner=this.snapshot(p);
      if(!owner||owner.requests.includes(this.nickname)||owner.members.includes(this.nickname))return;
      (owner.memberKeys??={})[this.nickname]=this.key;
      (owner.approval?owner.requests:owner.members).push(this.nickname);
      localStorage.setItem(p.ownerId,JSON.stringify(owner));this.occupancy();this.hooks.sync();return this.manage();
    }
    if(id.startsWith("reward-")){
      const key=id.slice(7);
      if(isAdmin()&&enabled(key,"admin")){this.dialog.close();this.hooks.grant(key)}
      return;
    }
    if(id==="online-auction"){this.dialog.close();return exchange()}
    if(remote.active&&id.startsWith("online-")){this.dialog.close();return town(id==="online-fam"?"팸·부지":id==="online-deal"?"거래":"경매장")}
    if(id==="assistant"&&isAdmin()){this.dialog.close();return this.hooks.assistant()}
    if(id==="report"){this.dialog.close();return this.hooks.report()}
    if(id.startsWith("label")){
      const i=+id.slice(5);this.shown[i]=!this.shown[i];localStorage.setItem("ajit.names",JSON.stringify(this.shown));return this.menu("설정");
    }
    if(id.startsWith("grant")&&this.leader){
      const user=s.members[+id.slice(5)];if(!user)return;
      s.canBuild??={};s.canBuild[user]=!s.canBuild[user];this.save();return this.settings();
    }
    if(id==="notice")return this.page("공지",'<article>광역 서버와 통합 도감, 오토바이 동승 기능이 추가됐어요.</article>'+btn("idx-설정","돌아가기"));
    if(id==="hud279"){this.dialog.close();window.dispatchEvent(new Event("ajit:edit-hud"));return}
    if(id==="camera"){this.dialog.close();return this.hooks.camera()}
    if(id==="me"){this.dialog.close();return this.hooks.exchange("내 프로필")}
    if(id==="close")return this.dialog.close();
    const tabs:Record<string,string>={exchange:"행운상자",catalog:"도감",auction:"경매장",friends:"친구",commands:"명령어"};
    if(tabs[id]){this.dialog.close();return this.hooks.exchange(tabs[id])}
    if(id==="region"){this.dialog.close();return this.hooks.region()}
    if(id==="ranking"){this.dialog.close();return this.hooks.rank()}
    if(id==="estate")return this.estate();
    if(id==="manage")return this.manage();
    if(id==="charter")return this.charter();
    if(id==="submit")return this.bid();
    if(id==="settle"&&isAdmin())return this.closeMonth(true);
    if(id==="visit"||id==="build"){
      this.dialog.close();this.hooks.move(id==="build");
      return;
    }
    if(id==="direct"||id==="trade"){
      s.trade=id==="trade";
      for(const k of ["direct","trade"])this.dialog.querySelector('[data-fam='+k+']')!.setAttribute("aria-pressed",String(k===id));
      this.save();if(this.plot)this.manage();return;
    }
    if(id==="settings")return this.settings();
    if(["free","approval","request"].includes(id)||/^(yes|no)\d+$/.test(id)){
      if(id==="free"||id==="approval")s.approval=id==="approval";
      else if(id==="request")(s.approval?s.requests:s.members).push("이웃"+(s.requests.length+s.members.length+1));
      else{
        const [name]=s.requests.splice(Number(id.replace(/\D/g,"")),1);
        if(name&&id.startsWith("yes")){
          const member=s.memberKeys?.[name];
          const session=member?.split(".").at(-2);
          if(session&&Number(localStorage.getItem("ajit.left."+session)??-lockout)+lockout>Date.now()){
            s.requests.unshift(name);return showAlert("탈퇴 후 재가입 대기 중인 멤버입니다.");
          }
          s.members.push(name);
        }
      }
      this.save();return this.settings();
    }
    if(id==="fill"){this.testBuilding("fill");return this.manage()}
    if(id==="link"&&this.complete&&this.store?.consentStatus==="approved")s.consentStatus="approved";
    if(id==="hide"||id==="unlink")s.consentStatus="off";
    if(id==="unlink")s.storeId="";
    if(id==="wallet"){
      this.page("내 쿠폰",stores.filter(x=>s.coupons[x.storeId]).map(x=>btn("show"+x.storeId,x.name)).join("")||"<p>등록된 업체 간판을 눌러 쿠폰을 받아 보세요.</p>");return;
    }
    if(id.startsWith("show"))return this.coupon(id.slice(4));
    if(id==="use"){
      await this.exclusive(this.key,()=>{
        const c=this.read().coupons[this.couponStore];
        if(!c||c.used||localStorage.getItem(this.key+".used."+c.id)||Date.now()>=c.issued+day)return;
        localStorage.setItem(this.key+".used."+c.id,"1");
        c.used=true;s.coupons[this.couponStore]=c;this.save();
      });
      return this.coupon(this.couponStore);
    }
    this.save();this.manage();
  }
  testBuilding(action:"clear"|"fill"|"paint",finish?:number){
    if(!TEMP_DEV_CONTROLS||!this.ownsPlot()||this.hooks.inside())return;
    const s=this.state;
    if(action==="clear"){
      if(!confirmChoice("이 부지의 건물과 벽돌을 모두 삭제할까요? 팸과 부지 소유권은 유지돼요."))return;
      Object.assign(s,{wall:"",cells:[],decor:[],legacyCount:0,finish:undefined});
    }else if(action==="paint"){
      if(finish!==undefined&&!finishes[finish])return;
      s.finish=finish;
    }else if(this.floors<5){
      s.cells??=legacyCells(s.wall.length);
      const occupied=new Set(s.cells);
      for(const id of legacyCells(endCourse(this.floors+1)))if(!occupied.has(id))s.cells.push(id);
      s.wall=s.wall.padEnd(s.cells.length,"012345");
    }
    this.save();
  }
  private read():FamilyState{
    try{return JSON.parse(localStorage.getItem(this.key)??"null")??this.personal}
    catch{return this.state}
  }
  private async exclusive(key:string,fn:()=>void){
    if(navigator.locks)await navigator.locks.request(key,fn);
    else fn();
  }
  async issue(){
    const store=this.linked;
    if(!store)return;
    await this.exclusive(this.key,()=>{
      const id=store.storeId;
      const old=this.read().coupons[id];
      this.state.coupons[id]=old&&!old.used&&Date.now()<old.issued+day?old:{id:store.qrPrefix+"-"+crypto.randomUUID(),issued:Date.now(),used:false};
      this.save();
    });
    this.coupon(store.storeId);
  }
  private coupon(id:string){
    this.couponStore=id;
    const store=stores.find(x=>x.storeId===id)!;
    const c=this.state.coupons[id];
    const title=store.name;
    const detail=`<h3>${store.couponTitle}</h3><p>${store.discountText} · 로컬 테스트 전용</p>`;
    const used=c.used||localStorage.getItem(this.key+".used."+c.id);
    if(used||Date.now()>=c.issued+day){
      this.page(title,detail+"<article>"+(used?"사용 완료(소멸)":"기간 만료")+"</article>");return;
    }
    const code=qr(0,"M");code.addData(c.id);code.make();
    const src=code.createDataURL(6,24);
    this.page(title,detail+`<img alt="1회용 QR 쿠폰" src="${src}"><output></output>
      <a download="ajit-coupon.gif" href="${src}">QR 이미지 다운로드</a>${btn("use","사장님 QR 확인(사용 처리)")}`);
    const tick=()=>{
      const left=Math.ceil((c.issued+day-Date.now())/1000);
      if(left<=0||localStorage.getItem(this.key+".used."+c.id))return this.coupon(id);
      this.dialog.querySelector("output")!.textContent="남은 시간　"+[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,"0")).join(":");
    };
    this.timer=window.setInterval(tick,500);tick();
  }
}
