import type {Gender} from "./character";
import {picker, type Region} from "./regions";
import {previewAuth,providers,readState,saveState,nicknameError,type Profile,type AuthAdapter} from "./session";
import {createPreview,models} from "./preview";
import {loadModel} from "./assets";
import "./onboarding.css";

const selects='<select aria-label="시·도"></select><select aria-label="시·군·구"></select>';
const warning="다른 지역으로 옮기면 Lv.1부터 다시 시작해요";
const art=new URL("assets/loading-rich-v3.webp",document.baseURI).href;
const loginLabels=["카카오로 계속하기","네이버로 계속하기","Google로 계속하기","Apple로 계속하기","이메일로 계속하기"];
const logos=['<b class="talk"></b>','<b>N</b>','<b class="google-g">G</b>',
  '<svg width="19" height="20" viewBox="0 0 20 22" fill="currentColor"><path d="M14 0q0 4-4 5 0-4 4-5M18 7c-3 2-3 6 1 8-2 6-5 7-7 6q-2-1-4 0C2 24-4 6 5 5q2-1 5 1 5-2 8 1"/></svg>',''];

export class Onboarding{
  private root=document.createElement("section");
  private profile?:Profile;
  private id="";
  private gender:Gender="male";
  private preview?:Awaited<ReturnType<typeof createPreview>>;
  private progress=0;
  private started=performance.now();
  private readRegion!:()=>Region;
  private get<T extends HTMLElement=HTMLElement>(selector:string){return this.root.querySelector<T>(selector)!}

  constructor(private enterWorld:(profile:Profile)=>void,private auth:AuthAdapter=previewAuth){
    this.root.id="arrival";
    this.root.dataset.stage="loading";

    this.root.innerHTML=`
      <div class="splash">
        <img class="arrival-art" src="${art}" alt="">
        <div class="splash-title"><strong>아지트</strong>내가 짓는 우리 동네 아지트</div>
      </div>
      <div class="login-hero">
        <img src="${new URL("assets/login-v2.jpg",document.baseURI).href}" alt="아지트 · 내가 짓는 우리 동네 아지트">
      </div>
      <section class="load-status" aria-live="polite">
        <span id="percent">0%</span>
        <div role="progressbar" aria-label="로딩" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      </section>
      <section class="auth-card">
        <h1>간편하게 시작하기</h1>
        ${providers.map((id,i)=>`<button data-provider="${id}">${logos[i]}${loginLabels[i]}</button>`).join("")}
        <small>만 14세 이상 · 이용약관 · 개인정보처리방침</small>
      </section>
      <div class="creation">
        <div id="turntable" tabindex="0" aria-label="좌우로 드래그하거나 방향키로 캐릭터 회전"></div>
        <header><button id="back-login" aria-label="로그인으로 돌아가기"><svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button><h1>캐릭터 만들기</h1></header>
        <form class="creation-card">
          <strong>성별</strong><div class="switch-gender">
          <button type="button" data-gender="male" aria-pressed="true">남자</button>
          <button type="button" data-gender="female" aria-pressed="false">여자</button></div>
          <label for="nickname-input">닉네임</label><input id="nickname-input" placeholder="2~8자" autocomplete="off" maxlength="8" value="새싹이">
          <strong>지역 (채널)</strong><div class="region-fields">${selects}</div>
          <small>${warning}</small><div role="alert" id="name-error"></div>
          <button id="start-button" class="emerald">입장하기</button>
        </form>
      </div>
      <div id="arrival-error" role="alert"></div>`;
    document.querySelector("#game-shell")!.append(this.root);
    document.querySelector<HTMLElement>("#overlay")!.inert=true;

    this.root.querySelectorAll<HTMLButtonElement>("[data-provider]").forEach((button,i)=>{
      button.onclick=async()=>{
        const card=this.get(".auth-card");
        card.inert=true;
        try{this.id=await this.auth.signIn(providers[i]);await this.resume()}
        catch{this.error()}finally{card.inert=false}
      };
    });
    this.get("#back-login").onclick=async()=>{
      await this.auth.signOut();this.id="";this.root.dataset.stage="login";
    };
    this.root.querySelectorAll<HTMLButtonElement>("[data-gender]").forEach(button=>{
      button.onclick=()=>this.select(button.dataset.gender as Gender);
    });
    this.get("#nickname-input").oninput=()=>this.get("#name-error").textContent="";
    this.get("form").onsubmit=e=>{
      e.preventDefault();
      const nickname=this.get<HTMLInputElement>("#nickname-input").value.normalize("NFKC").trim();
      const error=nicknameError(nickname,this.id);
      this.get("#name-error").textContent=error;
      if(error)return;
      const profile={...this.readRegion(),gender:this.gender,nickname,xp:0};
      try{saveState(this.id,{profile});this.enter(profile)}catch{this.error()}
    };
    document.querySelector<HTMLElement>("#change-region")!.onclick=()=>this.move();
  }

  private error(){
    this.get("#arrival-error").textContent="캐릭터 또는 저장 공간을 확인할 수 없어요. 새로고침해 주세요.";
  }
  private select(gender:Gender){
    this.gender=gender;
    this.root.querySelectorAll<HTMLButtonElement>("[data-gender]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.gender===gender)));
    this.preview?.select(gender);
  }

  loading(ratio:number){
    this.progress=Math.max(this.progress,Math.round(ratio*100));
    this.get("#percent").textContent=this.progress+"%";
    this.get('[role="progressbar"]').setAttribute("aria-valuenow",String(this.progress));
    this.get(".load-status i").style.width=this.progress+"%";
  }

  async ready(world:Promise<void>){
    try{
      this.id=(await this.auth.current())||"";
      const artwork=this.get<HTMLImageElement>(".arrival-art");
      await Promise.all([world,artwork.decode(),this.get<HTMLImageElement>(".login-hero img").decode(),...Object.values(models).map(loadModel)]);
      await new Promise(r=>setTimeout(r,Math.max(0,1550-performance.now()+this.started)));
      this.loading(1);
      await new Promise(r=>setTimeout(r,370));
      await this.resume();
    }catch{this.error()}
  }

  private async resume(){
    if(!this.id){this.root.dataset.stage="login";return}
    const {profile,pending}=readState(this.id);
    if(profile){this.enter(profile);return}
    if(!this.preview)this.preview=await createPreview(this.get("#turntable"));
    this.select("male");
    this.get<HTMLInputElement>("#nickname-input").value="새싹이";
    this.get("#name-error").textContent="";
    this.get(".region-fields").innerHTML=selects;
    this.readRegion=picker(this.get(".region-fields"),pending??{province:"경기도",city:"수원시"});
    this.root.dataset.stage="create";
  }

  private enter(profile:Profile){
    this.profile=profile;
    this.preview?.dispose();this.preview=undefined;
    this.root.replaceChildren();this.root.remove();
    document.querySelector<HTMLElement>("#overlay")!.inert=false;
    this.enterWorld(profile);
  }

  saveXP(xp:number){
    if(!this.profile)return;
    this.profile.xp=xp;
    saveState(this.id,{profile:this.profile});
  }

  private move(){
    if(!this.profile)return;
    const current=this.profile;
    const dialog=document.createElement("dialog");
    dialog.className="channel-dialog";
    dialog.innerHTML=`<h2>지역(채널) 변경</h2><div class="region-fields">${selects}</div>
      <p>${warning}</p><div class="confirm-row"><button>취소</button><button class="emerald" disabled>지역 변경</button></div>`;
    document.body.append(dialog);
    const selected=picker(dialog,current);
    const [cancel,apply]=dialog.querySelectorAll("button");
    cancel.onclick=()=>dialog.close();
    dialog.onclose=()=>dialog.remove();
    dialog.onchange=()=>{
      const next=selected();
      apply.disabled=next.province===current.province&&next.city===current.city;
    };
    apply.onclick=()=>{
      const next=selected();
      dialog.querySelector(".region-fields")!.remove();
      dialog.querySelector("p")!.textContent=next.province+" "+next.city+"로 옮길까요? 기존 캐릭터와 진행도가 초기화되고 Lv.1부터 다시 시작합니다.";
      apply.textContent="초기화하고 이동";
      apply.onclick=()=>{
        // Replace this identity's profile only. Reload clears in-memory inventory, world and chat.
        saveState(this.id,{pending:next});
        location.reload();
      };
    };
    dialog.showModal();
  }
}
