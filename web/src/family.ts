import {plotPrefix,routeProfile,transferPlot} from "./servers";
import {isAdmin} from "./wardrobe";
import {sound} from "./sound";
import {legacyCells,LAYER,center} from "./grid";
import {icon} from "./inventory";
import qr from "qrcode-generator";

import type {Plot} from "./types";
import type {Profile} from "./session";

// 로컬 QA 전용. 정식 출시 전 임시 건물 조작 UI와 함께 제거합니다.
export const TEMP_DEV_CONTROLS=import.meta.env.VITE_AJIT_MODE!=="server";
export const finishes=[
  ["크림","#ffe8bd"],["테라코타","#c96344"],["세이지","#93af89"],
  ["슬레이트","#66778a"],["샌드","#dcaf74"],["브라운","#8b573e"]
] as const;
export const BRICKS_PER_FLOOR=15000;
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
export interface FamilyState {
  canBuild?:Record<string,boolean>;familyNameChangeCount?:number;
  finish?:number;
  ticket:boolean;plot:string;base:string;trade:boolean;storeId:string;consentStatus:Consent;
  approval:boolean;requests:string[];members:string[];wall:string;cells?:number[];legacyCount?:number;coupons:Record<string,Coupon>;
}
type Hooks={report:()=>void;camera:()=>void;exchange:(tab:string)=>void;credit:(amount:number)=>void;nearEstate:()=>boolean;pay:(amount?:number)=>boolean;move:(build:boolean)=>void;sync:()=>void;inside:()=>boolean;region:()=>void;rank:()=>void};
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
  get leader(){return !this.joined}
  get canBuild(){return this.leader||this.joined?.canBuild?.[this.nickname]===true}
  labels=["닉네임","팸명","업체명"]
  shown:boolean[]=JSON.parse(localStorage.getItem("ajit.names")??"[true,true,true]")
  rename(){
    if(!this.leader||!this.plot||this.state.familyNameChangeCount)return;
    const name=prompt("팸명 변경권 · 50,000원 (첫 변경만 원화 가능)")?.trim().normalize("NFKC");
    if(!name)return;
    if(!/^[가-힣a-zA-Z0-9]{2,16}$/.test(name)||/운영|관리자|공식|안내원|admin|gm|시발|씨발|병신|개새끼/i.test(name)||
      this.plots.some(p=>this.ownerName(p).toLowerCase()===name.toLowerCase())||stores.some(s=>s.name===name))return alert("이미 사용 중이거나 사용할 수 없는 팸명이에요.");
    if(confirm(name+"으로 변경할까요? 50,000원이 차감돼요.")&&this.hooks.pay()){
      Object.assign(this.state,{base:name,trade:false,familyNameChangeCount:1});this.save();
    }
  }
  snapshot(plot:Plot):FamilyState|undefined{
    if(!plot.ownerId?.startsWith("ajit.phase1.fam."))return;
    return JSON.parse(localStorage.getItem(plot.ownerId)??"null")??undefined;
  }
  private nickname:string;
  constructor(profile:Profile,private plots:Plot[],private hooks:Hooks){
    this.nickname=profile.nickname;
    const plan=routeProfile(profile);
    this.region=plotPrefix(plan.to);
    const legacy="ajit.phase1.fam."+profile.province+"."+profile.city+".";
    this.key=legacy+localStorage.getItem("ajit.phase1.session")+"."+profile.nickname;
    plan.profile.family??=this.read();
    const oldLease=legacy+plan.profile.family?.plot;
    transferPlot(plan,this.key,plots.map(p=>p.id));
    if(localStorage.getItem(oldLease)===this.key)localStorage.removeItem(oldLease);
    Object.assign(profile,plan.profile);
    this.state=profile.family??this.read()??{
      ticket:false,plot:"",base:profile.nickname+"팸",trade:false,storeId:"",consentStatus:"off",
      approval:false,requests:[],members:[],wall:"",coupons:{}
    };
    // Rebuild the shared lookup from the atomic player snapshot after a crash.
    if(profile.family){
      for(const p of plots){
        const k=this.region+p.id,owner=localStorage.getItem(k);
        if(p.id===this.state.plot&&!owner)localStorage.setItem(k,this.key);
        else if(p.id!==this.state.plot&&owner===this.key)localStorage.removeItem(k);
      }
      localStorage.setItem(this.key,JSON.stringify(this.state));
    }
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
    window.addEventListener("storage",e=>{
      if(!e.key?.startsWith(this.region)&&!e.key?.startsWith("ajit.phase1.fam."))return;
      if(e.key===this.key)this.state=this.read();
      this.occupancy();this.hooks.sync();
    });
  }
  ownerName(plot:Plot){
    if(!plot.ownerId)return "";
    if(plot.ownerId===this.key)return this.name;
    if(!plot.ownerId.startsWith("ajit.phase1.fam."))return "선점 부지";
    const other:FamilyState=JSON.parse(localStorage.getItem(plot.ownerId)??"null");
    if(!other)return "선점 부지";
    const shop=stores.find(s=>s.storeId===other.storeId&&s.consentStatus==="approved");
    return other.trade&&other.wall.length>=BRICKS_PER_FLOOR&&other.consentStatus==="approved"&&shop?shop.name:other.base;
  }
  private occupancy(){
    this.joined=undefined;
    for(const p of this.plots){
      p.ownerId=localStorage.getItem(this.region+p.id);
      if(!this.personal.plot&&p.ownerId&&p.ownerId!==this.key){
        const other=this.snapshot(p);
        if(other?.members.includes(this.nickname))this.joined=other;
      }
    }
  }
  get plot(){return this.plots.find(p=>p.id===this.state.plot)}
  isFinished(plot:Plot){
    if(!plot.ownerId?.startsWith("ajit.phase1.fam."))return false;
    if(plot.ownerId===this.key)return this.state.plot===plot.id&&this.complete;
    try{
      const other:FamilyState=JSON.parse(localStorage.getItem(plot.ownerId)??"null");
      return other?.plot===plot.id&&other.wall.length>=BRICKS_PER_FLOOR;
    }catch{return false}
  }
  // Local preview only. Resolve the owner from the channel, not the caller.
  canEnter(plotId:string){
    const owner=localStorage.getItem(this.region+plotId);
    if(!owner?.startsWith("ajit.phase1.fam."))return false;
    try{
      const building:FamilyState=JSON.parse(localStorage.getItem(owner)??"null");
      if(!building||building.plot!==plotId||building.wall.length<BRICKS_PER_FLOOR)return false;
      if(owner===this.key)return this.state.plot===plotId&&this.complete;
      return !this.personal.plot&&building.members.includes(this.nickname);
    }catch{return false}
  }
  get complete(){return this.state.wall.length>=BRICKS_PER_FLOOR}
  get store(){return stores.find(s=>s.storeId===this.state.storeId)}
  get linked(){return this.complete&&this.state.consentStatus==="approved"&&this.store?.consentStatus==="approved"?this.store:undefined}
  get name(){return this.state.trade&&this.linked?this.linked.name:this.state.base}
  get progress(){return this.state.wall.length.toLocaleString("ko-KR")+" / 15,000장"}
  save(){
    if(this.joined){
      const p=this.plot;
      if(!p||!this.ownsPlot())return;
      const owner=this.snapshot(p)!;
      if(!owner.canBuild?.[this.nickname]||!owner.members.includes(this.nickname))return;
      const {wall,cells,legacyCount,finish}=this.state;
      localStorage.setItem(p.ownerId!,JSON.stringify(Object.assign(owner,{wall,cells,legacyCount,finish})));
    }else localStorage.setItem(this.key,JSON.stringify(this.state));
    this.hooks.sync();
  }
  private page(title:string,body:string){
    clearInterval(this.timer);
    this.dialog.classList.toggle("actions-drawer",title==="행동");
    this.dialog.classList.remove("indexed");
    this.dialog.innerHTML=`<header><h2>${title}</h2><button data-fam="close" aria-label="닫기">×</button></header><section>${body}</section>`;
    if(!this.dialog.open)this.dialog.showModal();
    this.dialog.scrollTop=0;
  }
  menu(tab="프로필"){
    const row=(id:string,label:string,note="")=>btn(id,label+(note?"<small>"+note+"</small>":""));
    const panes:Record<string,string>={
      프로필:row("me",icon("smile")+escapeText(this.nickname),"내 프로필 · 장착 정보")+row("friends",icon("group")+"친구 · 거래")+row("auction",icon("hammer")+"경매장")+row("wallet",icon("ticket")+"내 쿠폰"),
      팸:row("manage","팸 관리",this.plot?this.plot.number+" · "+this.progress:"팸 만들기와 부지 선택")+row("estate","부동산","부지 구매 · 선점 · 매매"),
      도감:row("catalog","통합 아이템 도감","6개 분류 · 수집률")+row("exchange","행운상자 · 장비","교환 · 개봉 · 장착"),
      설정:row("report","신고")+this.labels.map((v,i)=>btn("label"+i,v+" 표시 · "+(this.shown[i]?"ON":"OFF"),this.shown[i])).join("")+row("ranking","채널 순위")+row("camera","시점 초기화")+row("notice","공지 · 업데이트"),
      음량:"",
      서버:row("region","서버 변경","상세 지역별 진행도 이어하기")
    };
    if(isAdmin())panes.운영자=row("commands","운영자 명령어","채팅 단축어");
    if(!Object.hasOwn(panes,tab))return;
    this.page("행동",tab==="프로필"?panes[tab]:'<h3>'+tab+'</h3>'+panes[tab]);
    this.dialog.classList.add("indexed");
    const nav=document.createElement("nav");
    const icons=["smile","group","book","settings","audio","network","key"];
    nav.innerHTML=Object.keys(panes).map((name,i)=>btn("idx-"+name,icon(icons[i])+name,name===tab)).join("");
    this.dialog.append(nav);
    if(tab==="음량")this.dialog.querySelector("section")!.append(sound.controls());
  }
  estate(){
    if(!this.hooks.nearEstate()){this.dialog.close();return}
    this.occupancy();
    const free=this.plots.filter(p=>!p.ownerId).length;
    this.page("부동산",`<article><small>수원 광장 · 로컬 테스트</small><h2>빈 부지 ${free} / ${this.plots.length}</h2>
      ${this.plot?this.plot.number+" · "+escapeText(this.name):"부지 한 곳을 선택해 팸을 시작하세요."}</article>`+
      (this.plot?btn("manage","내 부지 관리")+btn("sale","부지 매도 · 50,000원"):
        this.state.ticket?btn("manage","빈 부지 선택 · 선점"):btn("buy","팸 만들기 구매권 · 50,000원")));
  }
  private async sell(){
    const plot=this.plot;
    if(!plot||!this.hooks.nearEstate())return;
    await this.exclusive(this.region,()=>{
      if(localStorage.getItem(this.region+plot.id)!==this.key||this.read().plot!==plot.id)return;
      localStorage.removeItem(this.region+plot.id);
      Object.assign(this.state,{plot:"",finish:undefined,wall:"",cells:[],legacyCount:0,storeId:"",trade:false,consentStatus:"off",requests:[],members:[]});
      this.hooks.credit(50000);
      this.occupancy();this.save();
    });
    this.estate();
  }
  buy(confirmed=false){
    if(!this.plot&&!this.state.ticket&&!confirmed&&!window.confirm("팸 만들기 구매권을 구매하시겠습니까? (50,000원)"))return;
    if(!this.plot&&!this.state.ticket&&this.hooks.pay()){
      this.state.ticket=true;this.save();
    }
    this.manage();
  }
  ownsPlot(){
    return !!this.plot&&localStorage.getItem(this.region+this.state.plot)===this.plot.ownerId&&!!this.plot.ownerId&&this.canBuild;
  }
  offerPlot(id:string){
    this.occupancy();
    if(this.plot||!this.state.ticket||!this.plots.some(p=>p.id===id&&!p.ownerId))return;
    this.page("이 위치에 개설하기",`<article><h2>${this.plots.find(p=>p.id===id)!.number}</h2>팸 개설권 1장을 사용해 ${escapeText(this.state.base)}을 개설할까요?</article>
      <input type="hidden" id="claim-location" value="${id}">
      <output></output>${btn("close","취소")}${btn("claim","이 위치에 개설하기")}`);
  }
  private naming(){
    const s=this.state;
    return `<h3>팸 이름</h3><div>${btn("direct","직접 팸명",!s.trade)}${btn("trade","등록 상호명",s.trade)}</div>
      <label>기본 팸명<input maxlength="16" id="fam-name" ${this.plot?"readonly":""} value="${escapeText(s.base)}"></label>
      <label>가상 업체 선택<select id="store-choice"><option value="">연결 안 함</option>${stores.map(x=>`<option value="${x.storeId}" ${s.storeId===x.storeId?"selected":""}>${x.name}</option>`).join("")}</select></label>
      <p>독립 점포는 점주 동의, 프랜차이즈는 본사 승인이 필요해요. 완공 후 등록할 수 있고 비노출 시 기본 팸명으로 돌아가요.</p>`;
  }
  manage(){
    const s=this.state;
    if(!this.plot){
      this.occupancy();
      this.page("팸 관리",s.ticket?this.naming()+`<h3>빈 부지 선택</h3><p>번호 아래는 동서(X) · 남북(Z) 좌표예요. 선택 후 개설하면 자리가 확정돼요.</p>
        <div class="plots">${this.plots.map(p=>`<button data-fam="plot" data-id="${p.id}" ${p.ownerId?"disabled":""}>${p.number}<small>${p.ownerId?"선점":p.x+" · "+p.z}</small></button>`).join("")}</div>
        <output></output>${btn("claim","선택한 부지에 팸 개설")}`:
        '<h3>아직 만든 팸이 없어요</h3><p>구매권 한 장으로 원하는 빈 부지에 팸을 만들 수 있어요.</p>'+btn("buy","팸 만들기 구매권 · 50,000원"));
      return;
    }
    if(!this.leader)return this.page("팸 관리",escapeText(this.name)+" · "+this.progress+btn("visit","부지 이동")+btn("build","건축 모드 입장"));
    this.page("팸 관리",`<article><small>${this.complete?"1층 완공":"건설 중"} · ${this.plot.number}</small><h2>${escapeText(this.name)}</h2>
      ${s.trade?"등록 상호명":"직접 팸명"} · ${s.approval?"승인 후 가입":"자유 가입"}
      <progress max="${BRICKS_PER_FLOOR}" value="${s.wall.length}"></progress>1층　${this.progress}<small>하루 500장 기준 30일</small>
      <p>업체 · ${this.linked?.name??"미등록"}　간판 · ${this.linked?"노출":"없음"}</p></article>
      <div>${btn("visit","부지 이동")}${btn("build","건설 진입")}</div>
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
    if(name&&!this.plot)this.state.base=name.slice(0,16);
  }
  private async click(id:string,source:HTMLButtonElement){
    const s=this.state;
    this.remember();
    if(id.startsWith("idx-"))return this.menu(id.slice(4));
    if(id==="report"){this.dialog.close();return this.hooks.report()}
    if(id.startsWith("label")){
      const i=+id.slice(5);this.shown[i]=!this.shown[i];localStorage.setItem("ajit.names",JSON.stringify(this.shown));return this.menu("설정");
    }
    if(id.startsWith("grant")&&this.leader){
      const user=s.members[+id.slice(5)];if(!user)return;
      s.canBuild??={};s.canBuild[user]=!s.canBuild[user];this.save();return this.settings();
    }
    if(id==="notice")return this.page("공지",'<article>광역 서버와 통합 도감, 오토바이 동승 기능이 추가됐어요.</article>'+btn("idx-설정","돌아가기"));
    if(id==="camera"){this.dialog.close();return this.hooks.camera()}
    if(id==="me"){this.dialog.close();return this.hooks.exchange("내 프로필")}
    if(id==="close")return this.dialog.close();
    const tabs:Record<string,string>={exchange:"행운상자",catalog:"도감",auction:"경매장",friends:"친구",commands:"명령어"};
    if(tabs[id]){this.dialog.close();return this.hooks.exchange(tabs[id])}
    if(id==="region"){this.dialog.close();return this.hooks.region()}
    if(id==="ranking"){this.dialog.close();return this.hooks.rank()}
    if(id==="estate")return this.estate();
    if(id==="sale"&&this.plot){
      this.page("부지 매도",`<h3>${this.plot.number}번 부지를 매도하시겠습니까?</h3><p>매도 대금은 50,000원입니다. 기존 팸과 건물, 벽돌 및 업체 연결이 사라지며 되돌릴 수 없어요.</p>`+btn("estate","취소")+btn("sell","매도 확정"));
      return;
    }
    if(id==="sell")return this.sell();
    if(id==="buy")return this.buy();
    if(id==="plot"){
      const current=source;
      if(!current)return;
      this.dialog.querySelectorAll(".plots button").forEach(b=>b.setAttribute("aria-pressed",String(b===current)));
      this.dialog.querySelector("output")!.textContent=this.plots.find(p=>p.id===current.dataset.id)!.number+" 선택";
      return;
    }
    if(id==="claim"){
      const p=this.dialog.querySelector<HTMLInputElement>("#claim-location")?.value??this.dialog.querySelector<HTMLButtonElement>('.plots [aria-pressed=true]')?.dataset.id;
      if(!p||!this.plots.some(plot=>plot.id===p)||!s.ticket){this.dialog.querySelector("output")!.textContent="빈 부지를 선택해 주세요.";return}
      await this.exclusive(this.region,()=>{
        if(localStorage.getItem(this.region+p)||this.read().plot||!this.read().ticket)return;
        localStorage.setItem(this.region+p,this.key);
        s.plot=p;s.ticket=false;s.cells=[];s.legacyCount=0;this.occupancy();this.save();
      });
      this.state=this.read();
      this.occupancy();this.hooks.sync();return this.manage();
    }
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
        if(name&&id.startsWith("yes"))s.members.push(name);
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
      if(!confirm("이 부지의 건물과 벽돌을 모두 삭제할까요? 팸과 부지 소유권은 유지돼요."))return;
      Object.assign(s,{wall:"",cells:[],legacyCount:0,finish:undefined});
    }else if(action==="paint"){
      if(finish!==undefined&&!finishes[finish])return;
      s.finish=finish;
    }else if(!this.complete){
      // Keep hand-placed cells and fill only supported columns in the test shortcut.
      if(s.cells){
        const occupied=new Set(s.cells);
        for(const id of legacyCells(BRICKS_PER_FLOOR+500)){
          if(s.cells.length>=BRICKS_PER_FLOOR)break;
          // The timber lintel supports the first course spanning the doorway.
          const lintel=Math.floor(id/LAYER)===34&&center(id).z>5.5&&Math.abs(center(id).x)<1;
          if(id>=0&&!occupied.has(id)&&(id<LAYER||lintel||occupied.has(id-LAYER))){
            s.cells.push(id);occupied.add(id);
          }
        }
        // Finish with a supported floor inside the wall ring.
        for(let id=0;s.cells.length<BRICKS_PER_FLOOR&&id<LAYER;id++){
          if(!occupied.has(id)&&Math.abs(center(id).x)<5&&Math.abs(center(id).z)<5)s.cells.push(id);
        }
        s.wall=s.wall.padEnd(s.cells.length,"012345");
      }else s.wall=s.wall.padEnd(BRICKS_PER_FLOOR,"012345");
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
      this.state.coupons[id]=this.read().coupons[id]??{id:store.qrPrefix+"-"+crypto.randomUUID(),issued:Date.now(),used:false};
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
