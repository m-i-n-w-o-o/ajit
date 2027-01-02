import {answer} from "../../supabase/functions/_shared/answers.ts";
import {available,db,remote} from "./online";
const account=()=>localStorage.getItem("ajit.phase1.session")??"";
export function panel(title:string,text:string){
  const d=document.createElement("dialog");d.className="beta-dialog";
  const h=document.createElement("h2"),p=document.createElement("p"),foot=document.createElement("footer");
  h.textContent=title;p.textContent=text;d.append(h,p,foot);
  document.body.append(d);d.onclose=()=>d.remove();d.showModal();
  function button(label:string,action=()=>d.close()){
    const b=document.createElement("button");b.textContent=label;b.onclick=action;foot.append(b);return b;
  }
  return {d,p,button,foot};
}
export function welcome(id:string){
  const hide="ajit.beta."+id,guide="ajit.guide."+id;
  function intro(){
    if(localStorage.getItem(guide))return;
    const {button,d}=panel("마을 도우미","@아지트 로 물어보거나 마을 로봇 도우미를 눌러 보세요!");
    const ex=document.createElement("p");ex.textContent="예) @아지트 면허시험장 · @아지트 상점";d.querySelector("p")!.after(ex);
    button("닫기");localStorage.setItem(guide,"1");
  }
  if(localStorage.getItem(hide))return intro();
  const {button,d}=panel("베타 테스트 안내","온라인 베타 테스트 중이에요. 정식 출시 전에 데이터가 초기화될 수 있어요.\n버그 제보를 환영합니다!");
  d.onclose=()=>{d.remove();intro()};
  button("다시 보지 않기",()=>{localStorage.setItem(hide,"1");d.close()});button("확인");
}
export function tutorial(question=""){
  const key="ajit.greet."+account(),first=!question&&!localStorage.getItem(key);
  const {d,p,button,foot}=panel("[AI 안내원]",first?"채팅창에 '@아지트'라고 입력해도 언제든 물어볼 수 있어요!":"어떤 내용이 궁금하세요?");
  if(first)localStorage.setItem(key,"1");
  const input=document.createElement("input"),form=document.createElement("form"),img=document.createElement("img");
  input.maxLength=120;input.placeholder="마을에 대해 질문하기";img.hidden=true;img.alt="";
  const ask=document.createElement("button");ask.textContent="질문";form.append(input,ask);foot.before(img,form);
  async function show(raw:string){
    const q=raw.trim().slice(0,120);
    let a=answer(q);
    if(remote.active&&available("guide")&&!a.image&&a.text.startsWith("면허시험장")){
      ask.disabled=true;
      try{
        const {data}=await db.functions.invoke("user-ai",{body:{question:q},signal:AbortSignal.timeout(4500)});
        if(data?.text)a=data;
      }catch{/* offline guide */}finally{ask.disabled=false}
    }
    p.textContent=a.text;img.hidden=!a.image;
    if(a.image)img.src=new URL("assets/guide/"+a.image+".svg",document.baseURI).href;
    input.value="";
  }
  form.onsubmit=e=>{e.preventDefault();void show(input.value)};
  for(const name of ["면허시험장","상점","채굴","거래"])button(name,()=>void show(name));
  button("닫기");
  if(question)void show(question);
}
import * as T from "three";
import type {Person} from "./market";
export function tag(root:T.Object3D,p:Person|undefined,show:boolean[]){
  const lines=p?[p.name,p.family,p.store].filter((v,i)=>v&&show[i]):["[AI 안내원]"];
  const key=JSON.stringify(lines);
  if(root.userData.tag===key)return;
  root.userData.tag=key;
  const old=root.getObjectByName("nameplate") as T.Sprite;
  if(old){old.material.map?.dispose();old.material.dispose();old.removeFromParent()}
  if(!lines.length)return;
  const c=document.createElement("canvas");c.width=512;c.height=68*lines.length;
  const ctx=c.getContext("2d")!;
  ctx.textAlign="center";ctx.font="bold 49px sans-serif";ctx.lineWidth=10;ctx.strokeStyle="#322619";
  lines.forEach((l,i)=>{ctx.fillStyle=p?["#fffbea","#c8ffd5","#ffdf99"][i]:"#afffe0";ctx.strokeText(l!,256,52+i*68,490);ctx.fillText(l!,256,52+i*68,490)});
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  sprite.name="nameplate";sprite.position.y=p?2.36+.16*lines.length:1.72;sprite.scale.set(2.6,.34*lines.length,1);root.add(sprite);
}
