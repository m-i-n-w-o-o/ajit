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
  onDeposit: () => void;
  onCreateFam: () => void;
  onGender: (gender: Gender) => void;
  onNickname: (nickname: string) => void;
}

const RESOURCE_NAME: Record<ResourceKind, string> = {
  stone: "돌맹이",
  brick: "빨간벽돌",
  granite: "화강암",
  marble: "대리석",
};

export class GameUI {
  readonly root: HTMLElement;
  readonly joystick: HTMLElement;
  readonly knob: HTMLElement;
  private readonly handlers: UIHandlers;
  private toastTimer = 0;

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.root.innerHTML = this.template();
    this.joystick = this.root.querySelector("#joystick")!;
    this.knob = this.root.querySelector("#joystick-knob")!;
    this.bind();
  }

  private template(): string {
    const emotes = EMOTES.map((emote) => `<button class="emote-choice" data-emote="${emote.id}" aria-label="${emote.label}"><span>${emote.icon}</span><small>${emote.label}</small></button>`).join("");
    return `
      <header class="top-hud">
        <div class="brand-mark"><span class="brand-dot"></span><div><strong>아지트</strong><small>수원 · 제1채널</small></div></div>
        <div class="meter-group">
          <div class="level-pill"><span>Lv.</span><strong id="level-value">1</strong><div class="xp-track"><i id="xp-fill"></i></div></div>
          <div class="coin-pill"><span class="coin-icon">●</span><strong id="coin-value">0</strong><small>COIN</small></div>
          <button class="hud-icon-button" data-panel="ranking" aria-label="랭킹">🏅</button>
        </div>
      </header>

      <div class="world-tag"><span class="world-ping"></span><span id="world-message">들판을 둘러보세요</span></div>
      <div class="demo-ribbon">v3.2 3D 시제품 · 로컬 플레이</div>

      <div id="emote-bubble" class="emote-bubble" aria-live="polite"></div>
      <section class="side-menu" aria-label="게임 메뉴">
        <button data-panel="shop"><span>🧰</span><small>도구점</small></button>
        <button data-panel="bank"><span>🏦</span><small>은행</small></button>
        <button data-panel="chat"><span>💬</span><small>채팅</small></button>
        <button data-panel="report"><span>🚩</span><small>신고</small></button>
      </section>

      <section class="panel hidden" id="panel" aria-live="polite">
        <div class="panel-head"><div><small id="panel-kicker">아지트</small><h2 id="panel-title">도구·자원 상점</h2></div><button id="panel-close" class="close-button" aria-label="닫기">×</button></div>
        <div id="panel-body"></div>
      </section>

      <div class="interaction-hint hidden" id="interaction-hint">E · 상호작용</div>
      <div class="quick-hud">
        <div class="resource-card"><span>🎒</span><div><strong id="pack-count">0 / 20</strong><small>봇짐</small></div></div>
        <div class="resource-card"><span>🪨</span><div><strong id="bank-count">0 / 100</strong><small>은행 보관</small></div></div>
        <div class="resource-card"><span>✨</span><div><strong id="xp-value">0 XP</strong><small>경험치</small></div></div>
      </div>

      <div id="joystick" class="stick-base" aria-label="이동 조이스틱"><div class="stick-ring"><div id="joystick-knob" class="stick-knob"></div></div><small>이동</small></div>
      <div class="action-cluster">
        <button id="jump-button" class="action-button jump-action" aria-label="점프"><span>⬆</span><small>점프</small></button>
        <button id="mine-button" class="action-button mine-action" aria-label="호미질"><span>⛏</span><small>채굴</small></button>
        <button id="emote-button" class="action-button emote-action" aria-label="이모트"><span>🙂</span><small>이모트</small></button>
      </div>
      <div id="emote-palette" class="emote-palette hidden">${emotes}</div>

      <footer class="bottom-hud">
        <span>PC: WASD · 우클릭 드래그 · 휠 · Space</span>
        <span id="fps-indicator">60fps 목표</span>
      </footer>
      <div id="toast" class="toast" role="status"></div>
      <div id="onboarding" class="onboarding">
        <div class="welcome-card">
          <div class="welcome-spark">✦</div>
          <small>AJIT · SUWON FIELD</small>
          <h1>우리의 들판,<br>우리 손으로 만드는 도시</h1>
          <p>닉네임과 성별을 정하고 들판으로 들어가요.</p>
          <label for="nickname-input">닉네임</label>
          <input id="nickname-input" value="새싹01" maxlength="10" autocomplete="off" />
          <div class="gender-row"><button class="gender-choice active" data-gender="male">남</button><button class="gender-choice" data-gender="female">여</button></div>
          <button id="start-button" class="primary-button">들판으로 들어가기</button>
          <small class="local-note">현재는 저장·서버 연결 없는 로컬 시제품입니다.</small>
        </div>
      </div>
    `;
  }

  private bind(): void {
    this.root.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const button = target.closest<HTMLButtonElement>("button");
      if (!button) return;
      if (button.dataset.panel) { this.openPanel(button.dataset.panel); return; }
      if (button.id === "panel-close") { this.closePanel(); return; }
      if (button.id === "jump-button") { this.handlers.onJump(); return; }
      if (button.id === "mine-button") { this.handlers.onMine(); return; }
      if (button.id === "emote-button") { this.root.querySelector("#emote-palette")?.classList.toggle("hidden"); return; }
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
      const form = (event.target as HTMLElement).closest<HTMLFormElement>("#chat-form");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector<HTMLInputElement>("input");
      const list = this.root.querySelector("#chat-lines");
      const message = input?.value.trim();
      if (!message || !list) return;
      const item = document.createElement("div"); item.className = "chat-line";
      const name = document.createElement("strong"); name.textContent = this.nickname || "새싹01";
      const text = document.createElement("span"); text.textContent = message;
      item.append(name, text); list.append(item); input!.value = "";
      this.toast("로컬 미리보기 채팅에 표시했어요.");
    });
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
    this.toast(`${this.nickname}님, 들판에 온 걸 환영해요!`);
  }

  openPanel(name: string): void {
    const panel = this.root.querySelector<HTMLElement>("#panel")!;
    const title = this.root.querySelector<HTMLElement>("#panel-title")!;
    const kicker = this.root.querySelector<HTMLElement>("#panel-kicker")!;
    const body = this.root.querySelector<HTMLElement>("#panel-body")!;
    this.root.querySelector("#emote-palette")?.classList.add("hidden");
    const views: Record<string, { title: string; kicker: string; content: string }> = {
      shop: { kicker: "OPEN NPC FACILITY", title: "도구·자원 상점", content: `<p class="panel-copy">채굴 자원을 코인으로 바꾸고 레벨에 맞는 도구를 준비해요.</p><div class="shop-grid"><button data-action="tool" class="shop-item"><span>⛏️</span><strong>초급 곡괭이</strong><small>Lv.1 · 12코인</small></button><button data-action="fam" class="shop-item"><span>🏕️</span><strong>팸 만들기</strong><small>25코인</small></button></div><h3>자원 매입</h3><div class="resource-sells">${(["stone", "brick", "granite", "marble"] as ResourceKind[]).map((kind) => `<button data-action="sell" data-kind="${kind}">${RESOURCE_NAME[kind]} 판매 <b>+${kind === "stone" ? 2 : kind === "brick" ? 4 : kind === "granite" ? 10 : 24}코인</b></button>`).join("")}</div>` },
      bank: { kicker: "OPEN NPC FACILITY", title: "광장 은행", content: `<p class="panel-copy">은행은 10칸, 한 칸에 같은 자원 10개까지 보관해요.</p><div class="bank-count-large" id="bank-panel-count">0 / 100</div><button class="primary-button wide" data-action="deposit">봇짐 보관하기</button><p class="tiny-note">확장 구매는 다음 단계의 서버 검증 후 연결합니다.</p>` },
      build: { kicker: "YOUR PLOT · PLOT-001", title: "한 장씩 쌓는 건축", content: `<p class="panel-copy">내 부지에서만 벽돌 한 장을 놓고, 빼고, 다른 재질로 바꿀 수 있어요.</p><div class="build-actions"><button data-action="build" data-kind="brick">🧱 빨간벽돌 놓기</button><button data-action="build" data-kind="stone">🪨 돌 놓기</button><button data-action="remove">− 마지막 한 장 빼기</button><button data-action="replace" data-kind="marble">✦ 마지막 한 장을 대리석으로</button></div><div class="merge-note">인접 부지는 plot_group_id로 병합할 수 있도록 데이터 구조를 준비합니다.</div>` },
      chat: { kicker: "LOCAL PREVIEW", title: "광장 채팅", content: `<div class="chat-tabs"><span class="selected">채널</span><span>팸</span><span>귓속말</span></div><div id="chat-lines" class="chat-lines"><div class="chat-line"><strong>운영안내</strong><span>이곳은 로컬 미리보기 채팅입니다.</span></div></div><form id="chat-form" class="chat-form"><input maxlength="120" placeholder="짧게 인사해 볼까요?"/><button class="primary-button">보내기</button></form><p class="tiny-note">서버 채팅·팸 채팅·귓속말과 금칙어/도배/차단은 Supabase 연결 후 서버 검증으로 활성화합니다.</p>` },
      report: { kicker: "SAFETY", title: "통합 신고 미리보기", content: `<p class="panel-copy">유저·채팅·팸 부지·상점을 신고할 수 있는 화면 구조입니다.</p><label class="form-label">신고 대상<input id="report-target" placeholder="대상 닉네임 또는 부지"/></label><label class="form-label">사유<select id="report-reason"><option>부적절한 표현</option><option>도배 또는 괴롭힘</option><option>팸 부지의 부적절한 글씨/무늬</option><option>기타</option></select></label><button id="report-submit" class="primary-button wide">신고 초안 만들기</button><p class="tiny-note">현재 서버에 전송되지 않습니다. 운영자 확인은 인증·RLS 설계 후 연결합니다.</p>` },
      ranking: { kicker: "SUWON · CHANNEL 1", title: "들판 랭킹", content: `<div class="ranking-row"><span>1</span><strong>${this.nickname}</strong><small>Lv.1 · 0코인</small></div><div class="ranking-row"><span>2</span><strong>아직 비어 있어요</strong><small>팸 랭킹</small></div><p class="tiny-note">지역·채널 팸·개인 랭킹은 서버 데이터 연결 후 실제 값으로 표시됩니다.</p>` },
    };
    const view = views[name] ?? views.shop;
    title.textContent = view.title; kicker.textContent = view.kicker; body.innerHTML = view.content;
    panel.classList.remove("hidden");
    const reportButton = body.querySelector<HTMLButtonElement>("#report-submit");
    reportButton?.addEventListener("click", () => {
      const target = body.querySelector<HTMLInputElement>("#report-target")?.value.trim() ?? "";
      if (!target) { this.toast("신고 대상을 입력해 주세요."); return; }
      this.toast("신고 초안을 만들었어요. 서버에는 전송하지 않았습니다.");
    });
  }

  closePanel(): void { this.root.querySelector("#panel")?.classList.add("hidden"); }

  update(snapshot: GameSnapshot): void {
    this.setText("#level-value", String(snapshot.level));
    this.setText("#coin-value", String(snapshot.coins));
    this.setText("#xp-value", `${snapshot.xp} XP`);
    const packCount = snapshot.backpack.reduce((sum, stack) => sum + stack.amount, 0);
    const bankCount = snapshot.bank.reduce((sum, stack) => sum + stack.amount, 0);
    this.setText("#pack-count", `${packCount} / 20`);
    this.setText("#bank-count", `${bankCount} / 100`);
    const fill = this.root.querySelector<HTMLElement>("#xp-fill");
    if (fill) fill.style.width = `${Math.min(100, (snapshot.xp % 20) * 5)}%`;
    this.setText("#bank-panel-count", `${bankCount} / 100`);
  }

  setMessage(message: string): void { this.setText("#world-message", message); }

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
