import {levelProgress} from "./level";
import {bindStorage} from "./storage";
import {bindHold} from "./input";
import {expandBag} from "./bagDialog";
import {usedSlots} from "./bag";
import {setMenu} from "./chatMenu";
import {chatBus,remote,rpc} from "./online";
import {folders,folderTabs,relief} from "./folderIcons";
import {clay} from "./clay";
import type {Service} from "./plaza";
import {displayRack} from "./wardrobe";
import {icon,inventory} from "./inventory";
import {goods,won} from "./economy";
import { EMOTES, type EmoteName } from "./character";
import type { GameSnapshot, ResourceKind } from "./types";

export interface UIHandlers {
  onFlight:()=>void;
  onRide:()=>void;
  finance:import("./localFinance").LocalFinance;
  onAttack:()=>void;
  onJump: () => void;
  onEmote: (name: EmoteName) => void;
  onSell: (kind: ResourceKind) => void;
  onShop:(host:HTMLElement)=>void;
  onExchange:(page:string)=>void;
  canVisit:(name:Service,notify?:boolean)=>boolean;
  onEstate:()=>void;
  onSample:(id:number)=>void;
  onTransfer:(bank:boolean,index:number)=>void;
  onGear:(index:number)=>void;
  onExpand:()=>void;
  onDeposit: () => void;
  onManage:()=>void;
  onChat: (message: string) => void;
  onSitToggle: () => void;
}

type Room="전체"|"팸채팅"|"귓속말";
interface ChatEntry { room?:Room|"시스템"; to?:string; family?:string; name: string; text: string; own?: boolean }
const CHAT_SIZES = ["작게", "중간", "크게"];

export class GameUI {
  readonly root: HTMLElement;
  readonly joystick: HTMLElement;
  readonly knob: HTMLElement;
  private readonly handlers: UIHandlers;
  private snapshot!:GameSnapshot;
  private current="";
  category=0;
  private selected=-1;
  private toastTimer = 0;
  private speechTimer = 0;
  vertical=0; yawRate=0;
  attacking=()=>false;
  private jumpHeld=()=>false;
  get jumping(){return this.jumpHeld()}
  private chatSize = 0;
  private readonly messages: ChatEntry[] = [];

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.innerHTML = this.template();
    this.joystick = this.root.querySelector("#joystick")!;
    this.knob = this.root.querySelector("#joystick-knob")!;
    window.addEventListener("distributionchange",()=>{if(this.current==="shop")this.openPanel("shop")});
    this.bind();
    this.renderChat();
    this.setChatSize(Number(localStorage.getItem("ajit.chat.size"))||0);
    const restore=()=>{const h=Number(localStorage.getItem("ajit.chat.height"));if(h)this.chatHeight(h)};
    restore();window.addEventListener("resize",restore);
  }

  private template(): string {
    const emotes = EMOTES.map((emote) => `<button class="emote-choice" data-emote="${emote.id}" aria-label="${emote.label}"><span>${emote.icon}</span><small>${emote.label}</small></button>`).join("");
    return `
      <header class="top-hud">
        <div id="player-card">
          <canvas id="portrait" width="160" height="160" aria-label="내 캐릭터"></canvas>
          <strong id="player-name"></strong>
          <span>Lv.<b id="level-value">1</b> <progress id="xp-bar" max="100"></progress> <b id="xp-rate"></b></span><small id="xp-total"></small>
          <span id="family-name"></span><small id="store-name"></small>
        </div>
        <button id="mini-map" class="atlas" aria-label="동네 지도 확대"></button>
      </header>
      <div id="build-actions">
        <button id="enter-build" hidden>건축 모드 입장</button>
        <button id="exit-build">나가기</button>
      </div>
      <div id="build-lift"><button data-lift="1">↑ 상승</button><button data-lift="-1">↓ 하강</button></div>
      <button id="exit-room" class="hidden">의회 나가기 ↗</button>

      <div class="world-tag"><span class="world-ping"></span><span id="world-message">채널을 둘러보세요</span></div>
      <div class="demo-ribbon">게임 내 가상 재화·현금 환전 불가</div>

      <div id="emote-bubble" class="emote-bubble" aria-live="polite"></div>
      <div id="speech-bubble" class="speech-bubble" aria-live="polite"><span></span></div>
      <button id="sit-button" class="sit-button hidden" aria-label="의자 앉기"><span class="sit-icon">🪑</span><span id="sit-label">앉기</span></button>
      <section class="side-menu" aria-label="게임 메뉴">
        <button id="more" aria-label="메뉴">☰</button>
        <button id="menu-toggle" aria-label="메뉴 접기" aria-expanded="true"><svg viewBox="0 0 20 12"><path d="M3 10 10 3 17 10" stroke="currentColor" fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg></button>
        ${[["ranking","랭킹"],["bag","가방"]].map(([id,title])=>
          `<button data-panel="${id}" aria-label="${title}">${clay(id)}<small>${title}</small></button>`).join("")}
      </section>

      <section class="panel hidden" id="panel" aria-live="polite">
        <div class="panel-head"><nav class="folders"></nav><div><small id="panel-kicker"></small><h2 id="panel-title">상점</h2></div><button id="panel-close" class="close-button" aria-label="닫기">×</button></div>
        <div id="panel-body"></div><footer id="pack-meter"></footer>
      </section>

      <button class="interaction-hint hidden" data-panel="estate" id="interaction-hint">부동산 이용</button>
      <div id="jackpot" role="status" class="hidden"></div>
      <div id="joystick" class="stick-base" aria-label="이동 조이스틱"><div class="stick-ring"><div id="joystick-knob" class="stick-knob"></div></div><small>이동</small></div>
      <div class="action-cluster">
        <button id="fly" class="hidden">비행</button>
        <button id="ride" class="hidden">탑승</button>
        <button id="attack">공격</button>
        <button id="jump-button" class="action-button jump-action" aria-label="점프"><span>${clay("jump")}</span><small>점프</small></button>

      </div>
        <button id="emote-button" class="action-button emote-action" aria-label="이모트"><span>${clay("smile")}</span><small>이모트</small></button>
      <div id="emote-palette" class="emote-palette hidden">${emotes}</div>

      <div id="rope-tools" hidden><button id="rope-climb">로프로 올라가기</button><button id="rope-cancel" hidden>취소</button></div>
      <section id="chat-dock" class="chat-dock" data-size="0" aria-label="실시간 채팅">
        <div id="chat-controls"><select id="chat-room" aria-label="채팅 종류"><option>전체</option><option>팸채팅</option><option>귓속말</option></select>
        <button id="chat-light" aria-label="채팅 배경 밝기" aria-controls="chat-light-panel" aria-expanded="false">밝기</button>
        <div id="chat-light-panel" hidden><input type="range" id="chat-shade" aria-label="채팅 배경 불투명도" min="0" max="100"><output id="chat-percent"></output></div>
        <button id="chat-hide" aria-label="채팅 감추기">감추기</button>
        <button id="chat-dock-handle" class="chat-dock-handle" aria-label="채팅창 크기 조절">
          <span class="chat-dock-grip"></span><span class="chat-dock-title">채팅</span><span id="chat-dock-size" class="chat-dock-size">작게</span><span class="chat-dock-chevron">▾</span>
        </button>
        <button id="fold-chat" aria-label="채팅 메뉴 펼치기" aria-expanded="false">▲</button>
        </div>
        <div id="chat-show"><button id="chat-open">열기</button><button id="chat-text">채팅만 보기</button></div>
        <div id="chat-dock-log" class="chat-dock-log" aria-live="polite"></div>
        <form id="chat-dock-form" class="chat-dock-form">
          <input id="recipient" placeholder="받는 닉네임" aria-label="귓속말 대상" maxlength="8" hidden>
          <input id="chat-dock-input" maxlength="120" placeholder="메시지 입력" autocomplete="off"/>
          <button type="submit" class="chat-dock-send" aria-label="보내기">보내기</button>
        </form>
      </section>

      <footer class="bottom-hud">
        <span>PC: WASD · 우클릭 드래그 · 휠 · Space</span>
        <span id="fps-indicator">60fps 목표</span>
      </footer>
      <div id="toast" class="toast" role="status"></div>
    `;
  }

  private bind(): void {
    // Secondary touches don't reliably synthesize clicks in mobile Safari.
    const actions: Record<string,()=>void>={
      fly:this.handlers.onFlight,ride:this.handlers.onRide,
      "jump-button":this.handlers.onJump,attack:this.handlers.onAttack,
      "emote-button":()=>this.root.querySelector("#emote-palette")?.classList.toggle("hidden"),
      "sit-button":this.handlers.onSitToggle
    };
    for(const [id,activate] of Object.entries(actions)){
      const button=this.root.querySelector<HTMLButtonElement>("#"+id)!;
      const enabled=()=>!button.disabled&&button.getClientRects().length>0&&getComputedStyle(button).visibility==="visible";
      const held=bindHold(button,enabled,activate,id==="jump-button"?(v,yaw)=>{
        this.vertical=v;this.yawRate=yaw;button.dataset.turn=String(Math.sign(yaw));button.dataset.axis=String(v);
      }:undefined);
      if(id==="jump-button")this.jumpHeld=held;
      if(id==="attack")this.attacking=held;
      // Retain keyboard and assistive activation without replaying a pointer tap.
      button.addEventListener("click",event=>{if(event.detail===0&&enabled())activate()});
    }
    this.root.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const button = target.closest<HTMLButtonElement>("button");
      if (!button) return;
      if(button.id==="menu-toggle"){
        const folded=button.parentElement!.classList.toggle("folded");

        button.setAttribute("aria-expanded",String(!folded));
        button.setAttribute("aria-label",folded?"메뉴 펼치기":"메뉴 접기");
        return;
      }
      const d=button.dataset;
      if(d.outfit!==undefined){this.selected=+d.outfit;this.openPanel("shop");this.root.querySelector("#panel-body")!.scrollTop=0;return}
      if(d.action==="manage"){this.closePanel();this.handlers.onManage();return}
      if(d.folder!==undefined){
        const i=Number(d.folder);


        this.category=i;this.selected=-1;
        this.openPanel(this.current);
        this.root.querySelector("#panel-body")!.scrollTop=0;return;
      }
      if(d.packJump){
        const host=this.root.querySelector("#panel-body")!;
        host.scrollTop=d.packJump==="gear"?host.scrollHeight:0;return;
      }
      if(d.noStorage!==undefined)return this.toast("보관함은 채굴·채집 재료만 지원해요.");
      if(d.box)return this.handlers.onExchange("행운상자");
      if(d.sample!==undefined){this.handlers.onSample(+d.sample);return}
      if(d.gear!==undefined){this.handlers.onGear(+d.gear);return}
      if(d.move!==undefined){this.selected=-1;this.handlers.onTransfer(d.bank==="true",+d.move);return}
      if(d.inspect!==undefined){this.selected=+d.inspect;this.openPanel("bag");this.root.querySelector("#panel-body")!.scrollTop=0;return}
      if(d.action==="bag-expand"&&this.snapshot)return expandBag(this.handlers.finance,this.snapshot.bag,this.snapshot.money,button.getAttribute("aria-label")==="루비 확장");
      if(d.action==="expand"){this.handlers.onExpand();return}
      if (button.dataset.panel) { this.openPanel(button.dataset.panel); return; }
      if (button.id === "panel-close"||d.action==="bank-close") { this.closePanel(); return; }
      if (button.dataset.emote) {
        const emote = EMOTES.find((item) => item.id === button.dataset.emote);
        if (emote) { this.handlers.onEmote(emote.id); this.showEmote(emote.icon); }
        this.root.querySelector("#emote-palette")?.classList.add("hidden");
        return;
      }
      if (button.dataset.action === "sell") this.handlers.onSell(button.dataset.kind as ResourceKind);
      if (button.dataset.action === "deposit") this.handlers.onDeposit();
    });

    this.root.addEventListener("submit", (event) => {
      const form = (event.target as HTMLElement).closest<HTMLFormElement>("#chat-dock-form");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector<HTMLInputElement>("#chat-dock-input");
      const message = input?.value.trim();
      if (!message) return;
      if(!message.startsWith("/")&&this.room==="귓속말"&&!this.recipient)return this.toast("받는 닉네임을 입력하세요");
      if(!message.startsWith("/")&&this.room==="팸채팅"&&!this.family)return this.toast("팸 가입 후 이용할 수 있어요");
      input!.value = "";
      this.handlers.onChat(message);
    });

    const rooms=this.root.querySelector<HTMLSelectElement>("#chat-room")!;
    rooms.onchange=()=>{
      this.room=rooms.value as Room;
      this.root.querySelector("#speech-bubble")!.classList.remove("show");
      this.root.querySelector<HTMLInputElement>("#recipient")!.hidden=this.room!=="귓속말";
      this.renderChat();
    };
    const chat=this.root.querySelector<HTMLElement>("#chat-dock")!;
    const fold=chat.querySelector<HTMLButtonElement>("#fold-chat")!;
    const slider=chat.querySelector<HTMLInputElement>("#chat-shade")!;
    const light=chat.querySelector<HTMLButtonElement>("#chat-light")!;
    const panel=chat.querySelector<HTMLElement>("#chat-light-panel")!;
    const showLight=(open:boolean)=>{
      panel.hidden=!open;light.setAttribute("aria-expanded",String(open));
      if(open)slider.focus({preventScroll:true});
    };
    const closeMenu=()=>{setMenu(fold);showLight(false)};
    fold.onclick=()=>fold.getAttribute("aria-expanded")==="true"?closeMenu():setMenu(fold,true);
    window.addEventListener("pageshow",closeMenu);
    new MutationObserver(closeMenu).observe(this.root.querySelector("#panel")!,{attributes:true,attributeFilter:["class"]});
    document.addEventListener("visibilitychange",closeMenu);
    new MutationObserver(entries=>{
      if(entries.some(e=>["building","racing","indoors"].some(k=>
        this.root.classList.contains(k)!==(e.oldValue??"").split(" ").includes(k))))closeMenu();
    }).observe(this.root,{attributes:true,attributeFilter:["class"],attributeOldValue:true});
    light.onclick=()=>showLight(panel.hidden);
    document.addEventListener("pointerdown",e=>{
      if(!panel.hidden&&!panel.contains(e.target as Node)&&e.target!==light)showLight(false);
    },true);
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!panel.hidden){showLight(false);light.focus();e.stopPropagation()}
    },true);
    const mode=(v:string)=>{
      closeMenu();
      chat.classList.toggle("folded",v!=="full");
      chat.classList.toggle("text-only",v==="text");
      localStorage.setItem("ajit.chat.mode",v);
      this.setText("#chat-text",v==="text"?"숨기기":"채팅만 보기");
      if(v!=="hidden")this.renderChat();
    };
    chat.querySelector<HTMLButtonElement>("#chat-hide")!.onclick=()=>mode("hidden");
    chat.querySelector<HTMLButtonElement>("#chat-open")!.onclick=()=>mode("full");
    chat.querySelector<HTMLButtonElement>("#chat-text")!.onclick=()=>mode(chat.classList.contains("text-only")?"hidden":"text");
    mode(localStorage.getItem("ajit.chat.mode")??(localStorage.getItem("ajit.chat.hidden")==="true"?"hidden":"full"));
    slider.value=localStorage.getItem("ajit.chat.alpha")??"14";
    const tint=()=>{
      chat.style.setProperty("--shade",String(+slider.value/100));
      this.setText("#chat-percent",slider.value+"%");
      localStorage.setItem("ajit.chat.alpha",slider.value);
    };
    slider.oninput=tint;tint();
    // Tap to cycle or drag between the three reading heights.
    const handle = this.root.querySelector<HTMLButtonElement>("#chat-dock-handle")!;
    let drag: { id: number; y: number; from: number; moved: boolean } | null = null;
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, from: chat.offsetHeight, moved: false };
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      const dy = drag.y - event.clientY;
      if (Math.abs(dy) >= 10) drag.moved = true;
      if (!drag.moved) return;
      this.chatHeight(drag.from+dy);
    });
    const finishDrag = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const moved = drag.moved;
      drag = null;
      if(!moved&&event.type==="pointerup")this.setChatSize((this.chatSize+1)%3);
      localStorage.setItem("ajit.chat.height",String(chat.offsetHeight));
    };
    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);
    handle.onclick=e=>{if(!e.detail){
      this.setChatSize((this.chatSize+1)%3);
      localStorage.setItem("ajit.chat.height",String(chat.offsetHeight));
    }};
  }

  private chatHeight(n:number){
    const dock=this.root.querySelector<HTMLElement>("#chat-dock")!;
    const h=Math.max(96,Math.min(n,innerHeight*.65));
    dock.style.setProperty("--dock-h",h+"px");
    this.chatSize=h<123?0:h<180?1:2;
    dock.dataset.size=String(this.chatSize);
    localStorage.setItem("ajit.chat.size",dock.dataset.size);
    this.setText("#chat-dock-size",CHAT_SIZES[this.chatSize]);
    dock.querySelector("#chat-dock-handle")!.setAttribute("aria-label","채팅 크기 · "+CHAT_SIZES[this.chatSize]);
  }
  setChatSize(size: number): void {
    this.chatSize = Math.max(0, Math.min(2, size));
    const dock = this.root.querySelector<HTMLElement>("#chat-dock");
    if (!dock) return;
    dock.dataset.size = String(this.chatSize);
    this.chatHeight([100,146,212][this.chatSize]);
    localStorage.setItem("ajit.chat.size",dock.dataset.size);
    this.setText("#chat-dock-size", CHAT_SIZES[this.chatSize]);
    dock.querySelector("button#chat-dock-handle")!.setAttribute("aria-label","채팅 크기 · "+CHAT_SIZES[this.chatSize]);
    const log = this.root.querySelector<HTMLElement>("#chat-dock-log");
    if (log) log.scrollTop = log.scrollHeight;
  }

  private room:Room="전체";
  private family="";
  private bus?:BroadcastChannel;
  private announcements?:BroadcastChannel;
  get isPublic(){return this.room==="전체"}
  private get recipient(){return this.root.querySelector<HTMLInputElement>("#recipient")!.value.trim()}
  setFamily(id:string,name:string,store:string){
    this.family=remote.active?remote.family:id||name;
    this.setText("#family-name",name);this.setText("#store-name",store);this.renderChat();
  }
  addChat(name: string, text: string, own = false): void {
    const message:ChatEntry={name,text,room:this.room,own};
    if(this.room==="귓속말")message.to=this.recipient;
    if(this.room==="팸채팅")message.family=this.family;
    if(own&&remote.active)void rpc("say",{room_name:this.room,body_text:text,recipient_name:message.to??null}).catch(()=>this.toast("메시지를 보내지 못했어요."));
    else if(own)this.bus?.postMessage({...message,own:false});
    this.receive(message);
  }
  announce(text:string){
    const message:ChatEntry={room:"시스템",name:"[시스템]",text};
    this.receive(message);this.announcements?.postMessage(message);
  }
  mineral(name:string,item:string){
    const m:ChatEntry={room:"시스템",name:"[시스템]",text:name+"님이 희귀 광물 "+item+"을(를) 획득했습니다!"};
    this.receive(m);this.bus?.postMessage(m);
  }
  private receive(m:ChatEntry){
    if(m.room==="귓속말"&&!m.own&&m.to!==this.nickname)return;
    if(m.room==="팸채팅"&&(!this.family||m.family!==this.family))return;
    this.messages.push(m);
    if (this.messages.length > 40) this.messages.shift();
    this.renderChat();
  }

  private renderChat(): void {
    const rows = this.messages.filter(m=>(this.isPublic||m.room===this.room)&&(!m.family||m.family===this.family)).map((m) => {
      const line = document.createElement("div");
      line.dataset.channel=m.room??"전체";
      line.className = "chat-line" + (m.own ? " own" : "");
      const who = document.createElement("strong");
      who.textContent = m.name+(m.to?" → "+m.to:"");
      const body = document.createElement("span");
      body.textContent = m.text;
      line.append(who, body);
      return line;
    });
    const host=this.root.querySelector<HTMLElement>("#chat-dock-log")!;
    host.replaceChildren(...rows);
    host.scrollTop=host.scrollHeight;
  }

  showSpeech(text: string): void {
    const bubble = this.root.querySelector<HTMLElement>("#speech-bubble");
    if (!bubble) return;
    const span = bubble.querySelector("span")!;
    span.textContent = text.length > 46 ? text.slice(0, 45) + "…" : text;
    bubble.classList.add("show");
    window.clearTimeout(this.speechTimer);
    this.speechTimer = window.setTimeout(() => bubble.classList.remove("show"), 4600);
  }

  positionSpeech(x: number, y: number): void {
    const bubble = this.root.querySelector<HTMLElement>("#speech-bubble");
    if (!bubble) return;
    const half = Math.max(70, bubble.offsetWidth / 2 || 90);
    const cx = Math.max(half + 6, Math.min(window.innerWidth - half - 6, x));
    const cy = Math.max(74, Math.min(window.innerHeight - 90, y));
    bubble.style.left = `${cx}px`;
    bubble.style.top = `${cy}px`;
  }

  setSitState(mode: "bed" | "none" | "near" | "seated"): void {
    const button = this.root.querySelector<HTMLElement>("#sit-button");
    if (!button) return;
    button.classList.toggle("hidden", mode === "none");
    button.classList.toggle("seated", mode === "seated");
    if(mode==="bed"){this.setText("#sit-label","눕기");button.setAttribute("aria-label","눕기");return}
    this.setText("#sit-label", mode === "seated" ? "일어나기" : "앉기");
    button.setAttribute("aria-label", mode === "seated" ? "일어나기" : "의자 앉기");
  }

  private nickname = "새싹01";
  private city="";
  setProfile(nickname:string,city:string,province:string){

    if(remote.active)chatBus(m=>this.receive(m));
    else if(typeof BroadcastChannel!=="undefined"){
      this.announcements?.close();
      this.announcements=new BroadcastChannel("ajit.preview.announcements");
      this.announcements.onmessage=e=>this.receive(e.data);
      this.bus?.close();
      this.bus=new BroadcastChannel("ajit.preview."+province);
      this.bus.onmessage=e=>this.receive(e.data);
    }
    this.city=city;
    this.nickname=nickname;
    this.setText("#player-name",nickname);
  }

  proximity(nearEstate:boolean){
    const name=this.current;
    if((name==="bank"||name==="shop")&&!this.handlers.canVisit(name,false))this.closePanel();
    this.root.querySelector("#interaction-hint")!.classList.toggle("hidden",!nearEstate||!!this.current);
  }

  openPanel(name: string): void {
    if(name==="chat"){this.closePanel();this.setChatSize(1);this.root.querySelector<HTMLInputElement>("#chat-dock-input")!.focus();return}
    if((name==="shop"||name==="bank"||name==="estate")&&!this.handlers.canVisit(name))return;
    if(name==="estate"){this.closePanel();this.handlers.onEstate();return}
    const panel = this.root.querySelector<HTMLElement>("#panel")!;
    const title = this.root.querySelector<HTMLElement>("#panel-title")!;
    const kicker = this.root.querySelector<HTMLElement>("#panel-kicker")!;
    const body = this.root.querySelector<HTMLElement>("#panel-body")!;
    this.root.querySelector("#emote-palette")?.classList.add("hidden");
    if(this.current!==name){body.scrollTop=0;this.category=0;this.selected=-1}
    this.current=name;panel.dataset.view=name;panel.classList.toggle("oak",["bank","bag","shop"].includes(name));
    const sheet=name==="bag"||name==="bank";
    panel.classList.toggle("sheet",sheet); panel.classList.toggle("dual",name==="bank");
    const views: Record<string, { title: string; kicker: string; content: string }> = {
      bag:{kicker:"",title:"내 가방",content:name==="bag"?inventory(this.snapshot,false,this.selected,this.category):""},
      bank:{kicker:"",title:"아지트 은행",content:name==="bank"?inventory(this.snapshot,true,-1,this.category):""},
      shop:{kicker:this.city+" 광장",title:"아지트 상점",content:name==="shop"?displayRack(this.snapshot.wardrobe,this.category,this.selected)+(this.category===1?`<section id="supplies">
        <h3>자원 판매 · 한 번에 1개</h3><div class="resource-sells">${this.snapshot.backpack.map(item=>`<button data-action="sell" data-kind="${item.kind}">${goods[item.kind][0]} × ${item.amount}<b>+${won(goods[item.kind][1])}</b></button>`).join("")||"산자락 암벽에서 자원을 채굴해 보세요."}</div></section>`:""):""},
      report: { kicker: "SAFETY", title: "통합 신고 미리보기", content: `<p class="panel-copy">유저·채팅·팸 부지·상점을 신고할 수 있는 화면 구조입니다.</p><label class="form-label">신고 대상<input id="report-target" placeholder="대상 닉네임 또는 부지"/></label><label class="form-label">사유<select id="report-reason"><option>부적절한 표현</option><option>도배 또는 괴롭힘</option><option>팸 부지의 부적절한 글씨/무늬</option><option>기타</option></select></label><button id="report-submit" class="primary-button wide">신고 초안 만들기</button><p class="tiny-note">현재 서버에 전송되지 않습니다. 운영자 확인은 인증·RLS 설계 후 연결합니다.</p>` },
      ranking: { kicker: this.city+" · 1채널", title: this.city+" 채널 랭킹", content: `<div class="ranking-row"><span>1</span><strong>${this.nickname}</strong><small>Lv.1 · ${won(this.snapshot.money)}</small></div><div class="ranking-row"><span>2</span><strong>아직 비어 있어요</strong><small>팸 랭킹</small></div><p class="tiny-note">지역·채널 팸·개인 랭킹은 서버 데이터 연결 후 실제 값으로 표시됩니다.</p>` },
    };
    const view = views[name] ?? views.shop;
    title.textContent = view.title; kicker.textContent = view.kicker; if(sheet||name==="shop")title.insertAdjacentHTML("afterbegin",icon(name)+" ");
    body.innerHTML=view.content+(name==="shop"||name==="bank"?'<small class="currency">게임 내 가상 재화·현금 환전 불가</small>':"");
    panel.querySelector("nav.folders")!.innerHTML=folders[name]?folderTabs(name,this.category):
      '<button aria-pressed="true">'+icon(name==="ranking"?"star":"report")+view.title+'</button>';
    const s=this.snapshot;
    const used=usedSlots(s);
    panel.querySelector("#pack-meter")!.innerHTML=sheet||name==="shop"?
      `<strong>보유 ${sheet?"현금 ":""}${won(s.money)} · ${s.ruby}루비</strong>`+
      (name==="bag"?`<button data-pack-jump="top">칸 ${used}/${s.packSize}</button>
        <progress value="${used}" max="${s.packSize}"></progress><button class="coral" data-action="bag-expand">+ 확장</button>`:
      name==="bank"?'<button data-action="deposit">일괄 보관</button><button data-action="expand">+10칸 확장</button><button class="coral" data-action="bank-close">닫기</button>' :'아이템을 선택해 미리 입어 보세요'):"";
    panel.classList.remove("hidden");
    if(name==="shop"){
      const nav=panel.querySelector<HTMLElement>("nav.folders")!;
      const tab=nav.querySelector<HTMLElement>('[aria-pressed="true"]');
      if(tab)nav.scrollLeft=tab.offsetLeft-(nav.clientWidth-tab.offsetWidth)/2;
    }
    if(name==="bank"){
      bindStorage(this.handlers.finance,body,()=>this.handlers.canVisit("bank"),this.handlers.onTransfer);
      body.querySelector(".pocket h3")!.after(panel.querySelector("nav.folders")!.cloneNode(true));
    }else body.onpointerdown=body.onpointermove=body.onpointerup=body.onpointercancel=body.onlostpointercapture=null;
    if(name==="bag"){
      const search=body.querySelector<HTMLInputElement>(".bag-tools input[type=search]")!;
      const worn=body.querySelector<HTMLInputElement>(".bag-tools input[type=checkbox]")!;
      const filter=()=>{
        for(const card of body.querySelectorAll<HTMLElement>(".bag-card")){
          card.hidden=!card.title.includes(search.value.trim())||worn.checked&&!card.querySelector(".worn236");
        }
      };
      search.oninput=worn.onchange=filter;
    }
    if(name==="shop"||name==="bag")this.handlers.onShop(body);
    const reportButton = body.querySelector<HTMLButtonElement>("#report-submit");
    reportButton?.addEventListener("click", () => {
      const target = body.querySelector<HTMLInputElement>("#report-target")?.value.trim() ?? "";
      if (!target) { this.toast("신고 대상을 입력해 주세요."); return; }
      this.toast("신고 초안을 만들었어요. 서버에는 전송하지 않았습니다.");
    });
  }

  closePanel(): void { this.current="";this.selected=-1; this.root.querySelector("#panel")?.classList.add("hidden"); }

  update(snapshot: GameSnapshot): void {
    const progress=levelProgress(snapshot.xp);
    this.setText("#level-value", String(progress.level));
    this.root.querySelector<HTMLProgressElement>("#xp-bar")!.value=progress.percent;
    this.setText("#xp-rate",progress.percent.toFixed(2)+"%");
    this.setText("#xp-total",snapshot.xp.toLocaleString()+" XP");

    this.snapshot=snapshot;

    if(["shop","bag","bank"].includes(this.current)){
      const panel=this.root.querySelector("#panel-body")!,top=panel.scrollTop;
      this.openPanel(this.current);panel.scrollTop=top;
    }


  }

  celebrate(nick:string,item:string){
    const banner=this.root.querySelector<HTMLElement>("#jackpot")!;
    banner.textContent=nick+"님이 "+item+" 획득!";
    banner.classList.remove("hidden");
    window.setTimeout(()=>banner.classList.add("hidden"),5200);
  }

  private messageTimer=0;
  setMessage(message:string, duration=0){
    clearTimeout(this.messageTimer);
    const tag=this.root.querySelector(".world-tag")!;
    this.setText("#world-message",message);
    tag.classList.remove("dismissed");
    if(duration)this.messageTimer=window.setTimeout(()=>tag.classList.add("dismissed"),duration);
  }

  showEmote(icon: string): void {
    const bubble = this.root.querySelector<HTMLElement>("#emote-bubble")!;
    bubble.textContent = icon;
    bubble.classList.remove("pop");
    void bubble.offsetWidth;
    bubble.classList.add("pop");
    window.setTimeout(() => bubble.classList.remove("pop"), 1500);
  }

  positionEmote(x: number, y: number): void {
    const bubble = this.root.querySelector<HTMLElement>("#emote-bubble");
    if (!bubble) return;
    bubble.style.left = `${x}px`;
    bubble.style.top = `${y}px`;
  }

  toast(message: string): void {
    const toast = this.root.querySelector<HTMLElement>("#toast")!;
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2500);
  }

  private setText(selector: string, value: string): void {
    const element = this.root.querySelector<HTMLElement>(selector);
    if (element) element.textContent = value;
  }
}
