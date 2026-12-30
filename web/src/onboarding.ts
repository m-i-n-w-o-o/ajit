import {icon} from "./inventory";
import type {Gender} from "./character";
import {chooseRegion, type Region} from "./regions";
import {previewAuth,providers,readState,saveState,nicknameError,savedRegion,type Progress,type Profile,type AuthAdapter} from "./session";
import {createPreview,models} from "./preview";
import {loadModel} from "./assets";
import "./onboarding.css";

const warning="새 지역은 Lv.1부터, 방문한 지역은 이어서 시작해요";
const art=new URL("assets/loading-v4-coop.webp",document.baseURI).href;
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
  private region!:Region;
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
        <nav class="folders"><button data-auth="login" aria-pressed="true">${icon("smile")}로그인</button><button data-auth="join" aria-pressed="false">${icon("group")}회원가입</button></nav>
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
          <strong>지역 (채널)</strong><button type="button" id="region-choice" aria-haspopup="dialog"></button>
          <small>${warning}</small><div role="alert" id="name-error"></div>
          <button id="start-button" class="emerald">입장하기</button>
        </form>
      </div>
      <div id="arrival-error" role="alert"></div>`;
    document.querySelector("#game-shell")!.append(this.root);
    document.querySelector<HTMLElement>("#overlay")!.inert=true;

    let joining=false;
    const tabs=this.root.querySelectorAll<HTMLButtonElement>("[data-auth]");
    for(const tab of tabs)tab.onclick=()=>{
      joining=tab.dataset.auth==="join";
      for(const b of tabs)b.setAttribute("aria-pressed",String(b===tab));
      this.get(".auth-card h1").textContent=joining?"내 캐릭터 만들기":"간편하게 시작하기";
    };
    this.root.querySelectorAll<HTMLButtonElement>("[data-provider]").forEach((button,i)=>{
      button.onclick=async()=>{
        const card=this.get(".auth-card");
        card.inert=true;
        try{this.id=await this.auth.signIn(providers[i]);await this.resume(joining)}
        catch{this.error()}finally{card.inert=false}
      };
    });
    this.get("#back-login").onclick=async()=>{
      await this.auth.signOut();this.id="";this.root.dataset.stage="login";
    };
    this.root.querySelectorAll<HTMLButtonElement>("[data-gender]").forEach(button=>{
      button.onclick=()=>this.select(button.dataset.gender as Gender);
    });
    this.get("#region-choice").onclick=()=>chooseRegion(this.region,r=>this.setRegion(r));
    const viewport=window.visualViewport;
    const fit=()=>{
      const height=viewport?.height??window.innerHeight;
      this.root.style.setProperty("--visible",height+"px");
      this.root.style.top=(viewport?.offsetTop??0)+"px";
      if(document.activeElement===this.get("#nickname-input")){
        this.get("form").scrollTop=0;
        this.root.scrollTop=0;
      }
    };
    this.get("#nickname-input").onfocus=()=>requestAnimationFrame(fit);
    viewport?.addEventListener("resize",fit);
    viewport?.addEventListener("scroll",fit);
    window.addEventListener("resize",fit);
    this.stopViewport=()=>{
      viewport?.removeEventListener("resize",fit);
      viewport?.removeEventListener("scroll",fit);
      window.removeEventListener("resize",fit);
    };
    fit();
    this.get("#nickname-input").oninput=()=>this.get("#name-error").textContent="";
    this.get("form").onsubmit=e=>{
      e.preventDefault();
      const nickname=this.get<HTMLInputElement>("#nickname-input").value.normalize("NFKC").trim();
      const error=nicknameError(nickname,this.id);
      this.get("#name-error").textContent=error;
      if(error)return;
      const profile={...this.region,gender:this.gender,nickname,xp:0};
      try{saveState(this.id,{profile});this.enter(profile)}catch{this.error()}
    };
  }

  private stopViewport:()=>void;

  private setRegion(region:Region){
    this.region=region;
    this.get("#region-choice").textContent=region.province+"  ·  "+region.city;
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

  private async resume(joining=false){
    if(!this.id){this.root.dataset.stage="login";return}
    const {profile,pending}=readState(this.id);
    if(profile){this.enter(profile);return}
    // Only the local adapter can skip registration. Keep explicit channel resets.
    if(this.auth===previewAuth&&!pending&&!joining){
      const guest:Profile={province:"경기도",city:"수원시",nickname:"새싹"+(providers.indexOf(this.id as typeof providers[number])+1),gender:"male",xp:0};
      saveState(this.id,{profile:guest});
      this.enter(guest);return;
    }
    if(!this.preview)this.preview=await createPreview(this.get("#turntable"));
    this.select("male");
    this.get<HTMLInputElement>("#nickname-input").value="새싹이";
    this.get("#name-error").textContent="";
    this.setRegion(pending??{province:"경기도",city:"수원시"});
    this.root.dataset.stage="create";
  }

  private enter(profile:Profile){
    this.stopViewport();
    this.profile=profile;
    this.preview?.dispose();this.preview=undefined;
    this.root.replaceChildren();this.root.remove();
    document.querySelector<HTMLElement>("#overlay")!.inert=false;
    this.enterWorld(profile);
  }

  saveProgress(progress:Progress){
    if(!this.profile)return;
    const active=readState(this.id).profile;
    if(active&&(active.province!==this.profile.province||active.city!==this.profile.city))return;
    Object.assign(this.profile,progress);
    saveState(this.id,{profile:this.profile});
  }

  signOut(){return this.auth.signOut()}

  changeRegion(){
    const current=this.profile;
    if(!current)return;
    chooseRegion(current,next=>{
      if(next.province===current.province&&next.city===current.city)return;
      const previous=savedRegion(this.id,next);
      const dialog=document.createElement("dialog");
      dialog.className="channel-dialog";
      dialog.innerHTML=`<h2>지역 변경</h2><p>${next.province} ${next.city}로 옮길까요? 현재 진행도는 보관됩니다. ${previous?"Lv."+(1+Math.floor(previous.xp/20))+"부터 이어서 시작해요.":"새 지역은 Lv.1부터 시작해요."}</p>
        <div class="confirm-row"><button>취소</button><button class="emerald">이동하기</button></div>`;
      document.body.append(dialog);
      const [cancel,apply]=dialog.querySelectorAll("button");
      cancel.onclick=()=>dialog.close();
      dialog.onclose=()=>dialog.remove();
      apply.onclick=()=>{
        window.dispatchEvent(new Event("ajit:flush"));
        const profile=savedRegion(this.id,next)??{...next,nickname:current.nickname,gender:current.gender,xp:0};
        saveState(this.id,{profile});
        this.profile=undefined; // pagehide must not overwrite the pending transfer
        location.reload();
      };
      dialog.showModal();
    });
  }
}
