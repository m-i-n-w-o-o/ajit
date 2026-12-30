import * as T from "three";
import type {Person} from "./market";
const guide=new URL("assets/guide/",document.baseURI);
export async function tutorial(){
  const help:{title:string;summary:string;image:string;loop:number}[]=await fetch(new URL("guide-v1.json",guide)).then(r=>r.json());
  const d=document.createElement("dialog");d.id="guide";
  document.body.append(d);d.onclose=()=>d.remove();
  const draw=(page:number)=>{
    d.innerHTML="<strong>[AI 안내원]</strong><p>"+(page===-2?"안내가 필요하신가요?":page<0?"어떤 내용이 궁금하세요?":help[page].summary)+"</p>";
    if(page>=0){
      const img=document.createElement("img");
      img.alt=help[page].title;img.src=new URL(help[page].image,guide).href;
      d.append(img);
    }
    const labels=page===-2?["예","아니오"]:page===-1?[...help.map(v=>v.title),"닫기"]:["다른 안내","닫기"];
    labels.forEach((name,i)=>{
      const b=document.createElement("button");d.append(b);b.textContent=name;
      b.onclick=()=>i===labels.length-1?d.close():draw(page===-1?i:-1);
    });
  };
  draw(-2);d.showModal();
}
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
  lines.forEach((l,i)=>{ctx.fillStyle=["#fffbea","#c8ffd5","#ffdf99"][i];ctx.strokeText(l!,256,52+i*68,490);ctx.fillText(l!,256,52+i*68,490)});
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
  sprite.name="nameplate";sprite.position.y=2.36+.16*lines.length;sprite.scale.set(2.6,.34*lines.length,1);root.add(sprite);
}
