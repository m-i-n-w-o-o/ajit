import {icon,inventory} from "./inventory";
import {goods,bricks,won} from "./economy";
import { EMOTES, type EmoteName, type Gender } from "./character";
import type { GameSnapshot, ResourceKind } from "./types";

export interface UIHandlers {
  onJump: () => void;
  onMine: () => void;
  onEmote: (name: EmoteName) => void;
  onBuild: (kind: ResourceKind) => void;
  onRemoveBrick: () => void;
  onReplaceBrick: (kind: ResourceKind) => void;
  onSell: (kind: ResourceKind) => void;
  onBuyTool: () => void;
  onTransfer:(bank:boolean,index:number)=>void;
  onGear:(index:number)=>void;
  onExpand:()=>void;
  onDeposit: () => void;
  onCreateFam: () => void;
  onGender: (gender: Gender) => void;
  onNickname: (nickname: string) => void;
  onChat: (message: string) => void;
  onSitToggle: () => void;
}

interface ChatEntry { name: string; text: string; own?: boolean }
const CHAT_SIZES = ["접힘", "기본", "넓게"];

export class GameUI {
  readonly root: HTMLElement;
  readonly joystick: HTMLElement;
  readonly knob: HTMLElement;
  private readonly handlers: UIHandlers;
  private snapshot!:GameSnapshot;
  private current="";
  private selected=-1;
  private toastTimer = 0;
  private speechTimer = 0;
  private chatSize = 0;
  private readonly messages: ChatEntry[] = [{ name: "운영안내", text: "이곳은 로컬 미리보기 채팅입니다." }];

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.innerHTML = this.template();
    this.joystick = this.root.querySelector("#joystick")!;
    this.knob = this.root.querySelector("#joystick-knob")!;
    this.bind();
    this.renderChat();
    this.setChatSize(0);
    this.root.querySelector<HTMLInputElement>("#nickname-input")!.oninput=e=>{
      const v=(e.target as HTMLInputElement).value;
      this.setText("#length",v.length+" / "+(/[가-힣]/.test(v)?6:10));
    };
  }

  private template(): string {
    const emotes = EMOTES.map((emote) => `<button class="emote-choice" data-emote="${emote.id}" aria-label="${emote.label}"><span>${emote.icon}</span><small>${emote.label}</small></button>`).join("");
    return `
      <header class="top-hud">
        <div class="brand-mark"><span class="brand-dot"></span><div><strong>아지트</strong><small>수원 · 제1채널</small></div></div>
        <div class="meter-group">
          <div class="level-pill"><span>Lv.</span><strong id="level-value">1</strong><div class="xp-track"><i id="xp-fill"></i></div></div>
          <div class="coin-pill" title="게임 내 가상 재화·현금 환전 불가"><span class="coin-icon">●</span><strong id="coin-value">0</strong><small>원</small></div>
          <button class="hud-icon-button" data-panel="ranking" aria-label="랭킹">${icon("star")}</button>
        </div>
      </header>

      <div class="world-tag"><span class="world-ping"></span><span id="world-message">수원 채널을 둘러보세요</span></div>
      <div class="demo-ribbon">게임 내 가상 재화·현금 환전 불가</div>

      <div id="emote-bubble" class="emote-bubble" aria-live="polite"></div>
      <div id="speech-bubble" class="speech-bubble" aria-live="polite"><span></span></div>
      <button id="sit-button" class="sit-button hidden" aria-label="의자 앉기"><span class="sit-icon">🪑</span><span id="sit-label">앉기</span></button>
      <section class="side-menu" aria-label="게임 메뉴">
        <button data-panel="shop"><span>${icon("shop")}</span><small>상점</small></button>
        <button data-panel="bank"><span>${icon("bank")}</span><small>은행</small></button>
        <button data-panel="chat"><span>${icon("chat")}</span><small>채팅</small></button>
        <button data-panel="report"><span>${icon("report")}</span><small>신고</small></button>
      </section>

      <section class="panel hidden" id="panel" aria-live="polite">
        <div class="panel-head"><div><small id="panel-kicker">아지트</small><h2 id="panel-title">상점</h2></div><button id="panel-close" class="close-button" aria-label="닫기">×</button></div>
        <div id="panel-body"></div>
      </section>

      <div class="interaction-hint hidden" id="interaction-hint">E · 상호작용</div>
      <div class="quick-hud">
        <button class="resource-card" data-panel="bag">${icon("bag")}<div><strong id="pack-count"></strong><small>봇짐</small></div></button>
        <button class="resource-card" data-panel="bank">${icon("bank")}<div><strong id="bank-count"></strong><small>은행 보관</small></div></button>
        <button class="resource-card" data-panel="build">${icon("build")}<div><strong id="xp-value"></strong><small>건축</small></div></button>
      </div>
      <div id="jackpot" role="status" class="hidden"></div>
      <div id="joystick" class="stick-base" aria-label="이동 조이스틱"><div class="stick-ring"><div id="joystick-knob" class="stick-knob"></div></div><small>이동</small></div>
      <div class="action-cluster">
        <button id="jump-button" class="action-button jump-action" aria-label="점프"><span>${icon("jump")}</span><small>점프</small></button>
        <button id="mine-button" class="action-button mine-action" aria-label="호미질"><span>${icon("tool")}</span><small>채굴</small></button>
        <button id="emote-button" class="action-button emote-action" aria-label="이모트"><span>${icon("smile")}</span><small>이모트</small></button>
      </div>
      <div id="emote-palette" class="emote-palette hidden">${emotes}</div>

      <section id="chat-dock" class="chat-dock" data-size="0" aria-label="실시간 채팅">
        <button id="chat-dock-handle" class="chat-dock-handle" aria-label="채팅창 크기 조절">
          <span class="chat-dock-grip"></span><span class="chat-dock-title">채팅</span><span id="chat-dock-size" class="chat-dock-size">기본</span><span class="chat-dock-chevron">▾</span>
        </button>
        <div id="chat-dock-log" class="chat-dock-log" aria-live="polite"></div>
        <form id="chat-dock-form" class="chat-dock-form">
          <input id="chat-dock-input" maxlength="120" placeholder="메시지 입력" autocomplete="off"/>
          <button type="submit" class="chat-dock-send" aria-label="보내기">보내기</button>
        </form>
      </section>

      <footer class="bottom-hud">
        <span>PC: WASD · 우클릭 드래그 · 휠 · Space</span>
        <span id="fps-indicator">60fps 목표</span>
      </footer>
      <div id="toast" class="toast" role="status"></div>
      <div id="onboarding" class="onboarding">
        <div class="key" style="--loading-bg:url(${new URL("assets/loading-bg.webp",document.baseURI).href})"></div><div class="brand"><div>✦　 S U W O N　 ✦</div><b>아지트</b><small>우리 손으로 만드는 작은 마을</small></div>
        <article><div class="row"><label for="nickname-input">닉네임</label><small>수원 · 1채널</small></div>
        <div class="field"><input id="nickname-input" maxlength="10" autocomplete="off" value="새싹이"><span id="length">3 / 6</span></div>
        <div class="gender"><button class="gender-choice active" data-gender="male">남자</button><button class="gender-choice" data-gender="female">여자</button></div>
        <button class="enter" id="start-button" disabled>입장하기　→</button>
        <div class="track"><i></i></div><small id="loading">마을 준비 중</small></article>
      </div>
    `;
  }

  private bind(): void {
    // Secondary touches don't reliably synthesize clicks in mobile Safari.
    const actions: Record<string,()=>void>={
      "jump-button":this.handlers.onJump,
      "mine-button":this.handlers.onMine,
      "emote-button":()=>this.root.querySelector("#emote-palette")?.classList.toggle("hidden"),
      "sit-button":this.handlers.onSitToggle
    };
    for(const [id,activate] of Object.entries(actions)){
      const button=this.root.querySelector<HTMLButtonElement>("#"+id)!;
      button.addEventListener("pointerdown",event=>{
        if(event.button!==0)return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        activate();
      });
      // Retain keyboard and assistive activation without replaying a pointer tap.
      button.addEventListener("click",event=>{if(event.detail===0)activate()});
    }
    this.root.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const button = target.closest<HTMLButtonElement>("button");
      if (!button) return;
      const d=button.dataset;
      if(d.gear!==undefined){this.handlers.onGear(+d.gear);return}
      if(d.move!==undefined){this.selected=-1;this.handlers.onTransfer(d.bank==="true",+d.move);return}
      if(d.inspect!==undefined){this.selected=+d.inspect;this.openPanel("bag");return}
      if(d.action==="expand"){this.handlers.onExpand();return}
      if (button.dataset.panel) { this.openPanel(button.dataset.panel); return; }
      if (button.id === "panel-close") { this.closePanel(); return; }
      if (button.dataset.emote) {
        const emote = EMOTES.find((item) => item.id === button.dataset.emote);
        if (emote) { this.handlers.onEmote(emote.id); this.showEmote(emote.icon); }
        this.root.querySelector("#emote-palette")?.classList.add("hidden");
        return;
      }
      if (button.dataset.action === "build") this.handlers.onBuild(button.dataset.kind as ResourceKind);
      if (button.dataset.action === "remove") this.handlers.onRemoveBrick();
      if (button.dataset.action === "replace") this.handlers.onReplaceBrick(button.dataset.kind as ResourceKind);
      if (button.dataset.action === "sell") this.handlers.onSell(button.dataset.kind as ResourceKind);
      if (button.dataset.action === "tool") this.handlers.onBuyTool();
      if (button.dataset.action === "deposit") this.handlers.onDeposit();
      if (button.dataset.action === "fam") this.handlers.onCreateFam();
      if (button.dataset.gender) {
        this.root.querySelectorAll(".gender-choice").forEach((item) => item.classList.toggle("active", item === button));
        this.handlers.onGender(button.dataset.gender as Gender);
      }
      if (button.id === "start-button") this.start();
      if (button.dataset.quick === "build") this.openPanel("build");
    });

    this.root.addEventListener("submit", (event) => {
      const form = (event.target as HTMLElement).closest<HTMLFormElement>("#chat-form, #chat-dock-form");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector<HTMLInputElement>("input");
      const message = input?.value.trim();
      if (!message) return;
      input!.value = "";
      this.handlers.onChat(message);
    });

    // Chat dock height: tap cycles 접힘 → 기본 → 넓게, drag resizes smoothly and snaps on release.
    const handle = this.root.querySelector<HTMLButtonElement>("#chat-dock-handle")!;
    let drag: { id: number; y: number; from: number; moved: boolean } | null = null;
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, from: this.chatSize, moved: false };
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      const dy = drag.y - event.clientY;
      if (Math.abs(dy) > 10) drag.moved = true;
      if (!drag.moved) return;
      const dock = this.root.querySelector<HTMLElement>("#chat-dock")!;
      const raw = Math.max(0, Math.min(132, (drag.from >= 1 ? 62 : 0) + dy));
      dock.style.setProperty("--chat-log-h", raw + "px");
    });
    const finishDrag = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const moved = drag.moved;
      drag = null;
      const dock = this.root.querySelector<HTMLElement>("#chat-dock")!;
      if (!moved) {
        this.setChatSize((this.chatSize + 1) % 3);
        return;
      }
      const raw = parseFloat(dock.style.getPropertyValue("--chat-log-h")) || 0;
      dock.style.removeProperty("--chat-log-h");
      this.setChatSize(raw < 28 ? 0 : raw < 100 ? 1 : 2);
    };
    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);
  }

  setChatSize(size: number): void {
    this.chatSize = Math.max(0, Math.min(2, size));
    const dock = this.root.querySelector<HTMLElement>("#chat-dock");
    if (!dock) return;
    dock.dataset.size = String(this.chatSize);
    this.setText("#chat-dock-size", CHAT_SIZES[this.chatSize]);
    const log = this.root.querySelector<HTMLElement>("#chat-dock-log");
    if (log) log.scrollTop = log.scrollHeight;
  }

  addChat(name: string, text: string, own = false): void {
    this.messages.push({ name, text, own });
    if (this.messages.length > 40) this.messages.shift();
    this.renderChat();
  }

  private renderChat(): void {
    const rows = this.messages.map((m) => {
      const line = document.createElement("div");
      line.className = "chat-line" + (m.own ? " own" : "");
      const who = document.createElement("strong");
      who.textContent = m.name;
      const body = document.createElement("span");
      body.textContent = m.text;
      line.append(who, body);
      return line;
    });
    for (const host of [this.root.querySelector<HTMLElement>("#chat-dock-log"), this.root.querySelector<HTMLElement>("#chat-lines")]) {
      if (!host) continue;
      host.replaceChildren(...rows.map((row) => row.cloneNode(true)));
      host.scrollTop = host.scrollHeight;
    }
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

  setSitState(mode: "none" | "near" | "seated"): void {
    const button = this.root.querySelector<HTMLElement>("#sit-button");
    if (!button) return;
    button.classList.toggle("hidden", mode === "none");
    button.classList.toggle("seated", mode === "seated");
    this.setText("#sit-label", mode === "seated" ? "일어나기" : "앉기");
    button.setAttribute("aria-label", mode === "seated" ? "일어나기" : "의자 앉기");
  }

  private nickname = "새싹01";
  private gender: Gender = "male";

  private start(): void {
    const input = this.root.querySelector<HTMLInputElement>("#nickname-input");
    const value = (input?.value ?? "").normalize("NFKC");
    const hasHangul = /[가-힣]/.test(value);
    const allowed = /^[가-힣A-Za-z0-9]+$/.test(value);
    if (!allowed || value.length === 0 || value.length > (hasHangul ? 6 : 10)) {
      this.toast("한글이 들어가면 6자, 영문·숫자만 쓰면 10자 이내로 입력해 주세요.");
      return;
    }
    this.nickname = value;
    this.handlers.onNickname(value);
    this.root.querySelector("#onboarding")?.classList.add("hidden");

  }

  openPanel(name: string): void {
    const panel = this.root.querySelector<HTMLElement>("#panel")!;
    const title = this.root.querySelector<HTMLElement>("#panel-title")!;
    const kicker = this.root.querySelector<HTMLElement>("#panel-kicker")!;
    const body = this.root.querySelector<HTMLElement>("#panel-body")!;
    this.root.querySelector("#emote-palette")?.classList.add("hidden");
    this.current=name;
    const sheet=name==="bag"||name==="bank";
    panel.classList.toggle("sheet",sheet); panel.classList.toggle("dual",name==="bank");
    const views: Record<string, { title: string; kicker: string; content: string }> = {
      bag:{kicker:"",title:"내 봇짐",content:name==="bag"?inventory(this.snapshot,false,this.selected):""},
      bank:{kicker:"",title:"은행",content:name==="bank"?inventory(this.snapshot,true,-1):""},
      shop:{kicker:"수원 광장",title:"상점",content:`<div class="shop-grid"><button data-action="tool" class="shop-item">${icon("tool")}곡괭이 1단계<b>10,000원</b></button><button data-action="fam" class="shop-item">${icon("bag")}팸 만들기<b>50,000원</b></button></div><h3>자원 판매 · 한 번에 1개</h3><div class="resource-sells">${this.snapshot.backpack.map(item=>`<button data-action="sell" data-kind="${item.kind}">${goods[item.kind][0]} × ${item.amount}<b>+${won(goods[item.kind][1])}</b></button>`).join("")||"산자락 암벽에서 자원을 채굴해 보세요."}</div>`},
      build:{kicker:"PLOT-001",title:"한 장씩 쌓는 건축",content:`<p class="panel-copy">내 부지 중심은 서쪽 64m · 북쪽 66m입니다. 부지 안에서 작업하세요.</p><div class="build-actions"><button data-action="remove">마지막 한 장 빼기</button>${bricks.map(k=>`<div>${goods[k][0]} × ${this.snapshot.backpack.filter(i=>i.kind===k).reduce((a,i)=>a+i.amount,0)}</div><div class="shop-grid"><button data-action="build" data-kind="${k}">놓기</button><button data-action="replace" data-kind="${k}">교체</button></div>`).join("")}</div>`},
      chat: { kicker: "LOCAL PREVIEW", title: "광장 채팅", content: `<div class="chat-tabs"><span class="selected">채널</span><span>팸</span><span>귓속말</span></div><div id="chat-lines" class="chat-lines"></div><form id="chat-form" class="chat-form"><input maxlength="120" placeholder="짧게 인사해 볼까요?"/><button class="primary-button">보내기</button></form><p class="tiny-note">서버 채팅·팸 채팅·귓속말과 금칙어/도배/차단은 Supabase 연결 후 서버 검증으로 활성화합니다.</p>` },
      report: { kicker: "SAFETY", title: "통합 신고 미리보기", content: `<p class="panel-copy">유저·채팅·팸 부지·상점을 신고할 수 있는 화면 구조입니다.</p><label class="form-label">신고 대상<input id="report-target" placeholder="대상 닉네임 또는 부지"/></label><label class="form-label">사유<select id="report-reason"><option>부적절한 표현</option><option>도배 또는 괴롭힘</option><option>팸 부지의 부적절한 글씨/무늬</option><option>기타</option></select></label><button id="report-submit" class="primary-button wide">신고 초안 만들기</button><p class="tiny-note">현재 서버에 전송되지 않습니다. 운영자 확인은 인증·RLS 설계 후 연결합니다.</p>` },
      ranking: { kicker: "SUWON · CHANNEL 1", title: "수원 채널 랭킹", content: `<div class="ranking-row"><span>1</span><strong>${this.nickname}</strong><small>Lv.1 · ${won(this.snapshot.money)}</small></div><div class="ranking-row"><span>2</span><strong>아직 비어 있어요</strong><small>팸 랭킹</small></div><p class="tiny-note">지역·채널 팸·개인 랭킹은 서버 데이터 연결 후 실제 값으로 표시됩니다.</p>` },
    };
    const view = views[name] ?? views.shop;
    title.textContent = view.title; kicker.textContent = view.kicker; if(sheet)title.insertAdjacentHTML("afterbegin",icon(name)+" ");
    body.innerHTML = view.content+(["shop","bank","ranking"].includes(name)?'<small class="currency">게임 내 가상 재화·현금 환전 불가</small>':"");
    if (name === "chat") this.renderChat();
    panel.classList.remove("hidden");
    const reportButton = body.querySelector<HTMLButtonElement>("#report-submit");
    reportButton?.addEventListener("click", () => {
      const target = body.querySelector<HTMLInputElement>("#report-target")?.value.trim() ?? "";
      if (!target) { this.toast("신고 대상을 입력해 주세요."); return; }
      this.toast("신고 초안을 만들었어요. 서버에는 전송하지 않았습니다.");
    });
  }

  closePanel(): void { this.current="";this.selected=-1; this.root.querySelector("#panel")?.classList.add("hidden"); }

  update(snapshot: GameSnapshot): void {
    this.setText("#level-value", String(snapshot.level));

    this.setText("#xp-value", `${snapshot.xp} XP`);
    this.snapshot=snapshot;
    this.setText("#pack-count",snapshot.backpack.length+" / 20");
    this.setText("#bank-count",snapshot.bank.length+" / "+snapshot.capacity);
    this.setText("#coin-value",snapshot.money.toLocaleString("ko-KR"));
    if(["shop","bag","bank","build"].includes(this.current)){
      const panel=this.root.querySelector("#panel")!,top=panel.scrollTop;
      this.openPanel(this.current);panel.scrollTop=top;
    }
    const fill = this.root.querySelector<HTMLElement>("#xp-fill");
    if (fill) fill.style.width = `${Math.min(100, (snapshot.xp % 20) * 5)}%`;

  }

  progress(ratio:number){
    this.root.querySelector<HTMLElement>(".track i")!.style.width=ratio*100+"%";
    this.setText("#loading",(ratio===1?"마을 준비 완료　":"마을 준비 중　")+Math.round(ratio*100)+"%");
    this.root.querySelector<HTMLButtonElement>("#start-button")!.disabled=ratio<1;
  }

  celebrate(nick:string,item:string){
    const banner=this.root.querySelector<HTMLElement>("#jackpot")!;
    banner.textContent="✦ 수원 1채널 · "+nick+"님이 "+item+" 획득! ✦";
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

  mining(active:boolean){
    const button=this.root.querySelector<HTMLButtonElement>("#mine-button")!;
    button.setAttribute("aria-pressed",String(active));
    button.setAttribute("aria-label",active?"자동 채굴 중단":"자동 채굴 시작");
    button.querySelector("small")!.textContent=active?"중단":"채굴";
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
