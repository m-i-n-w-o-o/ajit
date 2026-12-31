import {available,loginMessage} from "./online";
import {chooseRegion} from "./regions";
import {previewAuth,readState,saveState,nicknameError,savedRegion,type Progress,type Profile} from "./session";
import {auth,db,remote,rpc,loadProfile,register,forgot} from "./online";
import {Studio,starter} from "./studio";
import {providers,tones} from "./beta";
import {welcome} from "./neighbours";
import "./onboarding.css";
import "./beta.css";

const art=new URL("assets/loading-v4-coop.webp",document.baseURI).href;
const logos=['<b class="kakao">TALK</b>','<b class="google">G</b>','<b>N</b>', '<svg width="19" height="20" viewBox="0 0 20 22" fill="currentColor"><path d="M14 0q0 4-4 5 0-4 4-5M18 7c-3 2-3 6 1 8-2 6-5 7-7 6q-2-1-4 0C2 24-4 6 5 5q2-1 5 1 5-2 8 1"/></svg>'];
const labels=["카카오","Google","네이버","Apple"];
const groups={
 gender:["남자","여자"],skin:tones,hair:["밤갈색","먹색"],face:["기본","미소"],
 top:["꿀빛","솔잎"],pants:["데님","밤색"],shoes:["크림","산호"]
};
const names=["성별","피부","헤어","표정","상의","하의","신발"];
export class Onboarding{
  private root=document.createElement("section");
  private profile?:Profile;
  private id="";
  private progress=0;
  private studio?:Studio;
  private selection={gender:0,hair:0,skin:0,face:0,top:0,pants:0,shoes:0};
  private get<T extends HTMLElement=HTMLElement>(selector:string){return this.root.querySelector<T>(selector)!}
  constructor(private enterWorld:(profile:Profile)=>void){
    this.root.id="arrival";this.root.dataset.stage="loading";
    this.root.innerHTML=`
      <div class="splash"><img class="arrival-art" src="${art}" alt="">
        <div class="splash-title"><strong>아지트</strong><span>내가 짓는 우리 동네 아지트</span></div>
      </div>
      <section class="load-status"><span id="percent">0%</span><div role="progressbar"><i></i></div></section>
      <section class="beta-card login213">
        <h1>시작하기</h1>
        ${providers.map((k,i)=>'<button data-social="'+k+'">'+logos[i]+labels[i]+'로 시작하기</button>').join("")}
        <label class="agree"><input id="terms" type="checkbox">이용약관·개인정보 동의 (필수)</label>
        <details><summary>이메일로 로그인 / 가입 ▾</summary>
          <form id="mail213"><input type="email" placeholder="이메일" autocomplete="email" required>
          <input type="password" minlength="8" placeholder="비밀번호 (8자 이상)" autocomplete="current-password" required>
          <button>계속</button><button type="button" id="forgot">비밀번호 찾기</button></form>
        </details>
      </section>
      <button id="preview213" hidden>로컬 미리보기</button>
      <form class="studio213">
        <canvas aria-label="캐릭터 360도 회전"></canvas>
        <div class="beta-card identity">
        <h1>캐릭터 만들기</h1>
        <label for="nickname-input">닉네임</label>
        <div class="nick"><input id="nickname-input" placeholder="2~8자" autocomplete="off" maxlength="8"><button type="button" id="check213">중복확인</button></div>
        <small id="name-error" aria-live="polite"></small>
        ${Object.entries(groups).map(([k,opts],i)=>(i===2?'<small>피부색은 최초 1회 무료예요</small></div><div class="beta-card kit"><h1>기본 착용</h1>':'')+'<div class="choice213"><strong>'+names[i]+'</strong><div class="'+k+'">'+opts.map((v,j)=>'<button type="button" data-pick="'+k+'" data-index="'+j+'" aria-pressed="'+(j===0)+'" aria-label="'+v+'" style="--i:'+j+'">'+(i>0&&i<4?"":v)+'</button>').join("")+'</div></div>').join("")}
        <button id="start-button">아지트 시작하기</button></div>
      </form>
      <div id="arrival-error" role="alert"></div>`;
    document.querySelector("#game-shell")!.append(this.root);
    document.querySelector<HTMLElement>("#overlay")!.inert=true;
    window.addEventListener("ajit:login-error",()=>{
      if(this.root.dataset.stage==="login"){this.root.inert=false;this.error(loginMessage())}
    });
    const terms=this.get<HTMLInputElement>("#terms"),mail=this.get<HTMLInputElement>("#mail213 input"),pw=this.get<HTMLInputElement>("[type=password]");
    const agree=()=>{if(terms.checked)return true;this.error("이용약관·개인정보처리방침에 동의해 주세요.");return false};
    terms.onchange=()=>this.error("");
    const details=this.get<HTMLDetailsElement>("details");
    details.querySelector("summary")!.onclick=e=>{if(!details.open&&!agree())e.preventDefault()};
    const login=async(action:()=>Promise<string>)=>{
      if(!agree()||this.root.inert)return;
      this.root.inert=true;this.error("");
      try{this.id=await action();if(this.id)await this.resume()}
      catch(e){this.error(e)}finally{this.root.inert=false}
    };
    for(const b of this.root.querySelectorAll<HTMLButtonElement>("[data-social]")){
      b.onclick=()=>login(()=>auth.signIn(b.dataset.social as typeof providers[number]));
    }
    this.get("#preview213").onclick=()=>login(()=>previewAuth.signIn("email"));
    this.get("#forgot").onclick=async()=>{
      if(!agree()||!mail.reportValidity())return;
      try{this.error(await forgot(mail.value))}catch(e){this.error(e)}
    };
    this.get("#mail213").onsubmit=e=>{
      e.preventDefault();
      void login(async()=>{
        if(this.recover){
          const {error}=await db.auth.updateUser({password:pw.value});
          if(error)throw Error("비밀번호를 변경하지 못했어요.");
          window.top!.location.replace(location.pathname);return "";
        }
        return auth.signIn("email",mail.value.trim(),pw.value);
      });
    };
    const nick=this.get<HTMLInputElement>("#nickname-input"),status=this.get("#name-error");
    let generation=0,timer=0;
    const check=async()=>{
      const n=++generation,name=nick.value.trim().normalize("NFKC");
      let err=nicknameError(name,this.id,remote.admin);
      try{if(!err&&remote.active&&!(await rpc("name_available",{nick:name})))err="이미 사용 중인 닉네임이에요."}
      catch{err="중복확인을 다시 시도해 주세요."}
      if(generation!==n)return;
      status.textContent=err||"사용 가능한 닉네임이에요.";status.classList.toggle("valid",!err);
      return err?undefined:name;
    };
    nick.oninput=()=>{generation++;clearTimeout(timer);status.textContent="";timer=window.setTimeout(check,320)};
    this.get("#check213").onclick=()=>void check();
    for(const b of this.root.querySelectorAll<HTMLButtonElement>("[data-pick]")){
      b.onclick=()=>{
        const k=b.dataset.pick as keyof typeof this.selection;
        this.selection[k]=Number(b.dataset.index);
        this.studio?.wear(this.selection);
        for(const o of b.parentElement!.children)o.setAttribute("aria-pressed",String(o===b));
      };
    }
    this.get(".studio213").onsubmit=async e=>{
      e.preventDefault();clearTimeout(timer);
      const nickname=await check();if(!nickname)return;
      const {gender}=this.selection;
      const p:Profile={province:"경기도",city:"수원시",nickname,xp:0,money:0,gender:gender?"female":"male",wardrobe:starter(this.selection)};
      this.root.inert=true;
      try{await register(p);saveState(this.id,{profile:p});this.enter(p)}
      catch(e){status.classList.remove("valid");status.textContent=e instanceof Error?e.message:"저장 오류"}
      finally{this.root.inert=false}
    };
  }
  private recover=false;
  private error(e:unknown){this.get("#arrival-error").textContent=e instanceof Error?e.message:String(e)}
  loading(ratio:number){
    this.progress=Math.max(this.progress,Math.round(ratio*100));
    this.get("#percent").textContent=this.progress+"%";
    this.get('[role="progressbar"]').setAttribute("aria-valuenow",String(this.progress));
    this.get(".load-status i").style.width=this.progress+"%";
  }

  async ready(world:Promise<void>){
    try{
      const [id]=await Promise.all([auth.current(),world,new Promise(r=>setTimeout(r,1350))]);
      this.id=id??"";this.loading(1);
      await new Promise(r=>setTimeout(r,250));
      this.get("#preview213").hidden=remote.ready;
      this.recover=new URLSearchParams(location.search).has("recover")&&!!(await db.auth.getSession()).data.session;
      if(this.recover){
        this.get<HTMLDetailsElement>("details").open=true;
        this.get<HTMLInputElement>("#mail213 input").disabled=true;
        this.get("#mail213 button").textContent="새 비밀번호 저장";
        this.root.dataset.stage="login";return;
      }
      await this.resume();
    }catch(e){this.root.dataset.stage="login";this.error(e)}
  }
  private async resume(){
    if(!this.id){this.root.dataset.stage="login";this.error(loginMessage());return}
    const profile=await loadProfile(this.id);
    if(profile){saveState(this.id,{profile});this.enter(profile);return}
    this.get("#preview213").hidden=true;
    if(!available("register")){
      this.error("");
      const card=this.get(".login213");
      card.classList.add("registration-wait");
      card.innerHTML=`
        <h1>로그인 완료</h1>
        <p role="status">서버 업데이트 확인이 필요해 새 캐릭터 생성이 잠시 중단됐어요. 잠시 후 다시 확인해 주세요.</p>
        <button id="retry-registration">다시 확인</button>
        <button id="switch-account">다른 계정으로 로그인</button>`;
      this.get("#retry-registration").onclick=()=>location.reload();
      this.get("#switch-account").onclick=()=>void this.signOut().catch(e=>this.error(e));
      this.root.dataset.stage="login";
      return;
    }
    this.studio=new Studio(this.get<HTMLCanvasElement>(".studio213 canvas"));
    try{await this.studio.ready}
    catch(e){this.studio.dispose();this.studio=undefined;throw e}
    this.root.dataset.stage="create";
    this.studio.wear(this.selection);
  }
  private enter(profile:Profile){
    this.studio?.dispose();this.studio=undefined;this.profile=profile;this.root.remove();
    document.querySelector<HTMLElement>("#overlay")!.inert=false;
    this.enterWorld(profile);welcome(this.id);
  }
  saveProgress(progress:Progress){
    if(!this.profile)return;
    const active=readState(this.id).profile;
    if(active&&(active.province!==this.profile.province||active.city!==this.profile.city))return;
    Object.assign(this.profile,progress);
    saveState(this.id,{profile:this.profile});
  }

  async signOut(){window.dispatchEvent(new Event("ajit:flush"));await auth.signOut();window.top!.location.replace(location.pathname)}

  changeRegion(){
    if(remote.active)return alert("현재 수원 권선 채널이 열려 있어요.");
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
