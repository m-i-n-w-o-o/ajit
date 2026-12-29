import * as T from "three";
import type {Person} from "./market";
const help=[
 ["게임 조작 방법","왼쪽 조이스틱으로 이동해요. 화면을 드래그해 둘러보고 두 손가락으로 확대하세요."],
 ["광물 위치·채굴 방법","마을 외곽의 암벽을 탭하면 가까이 달려가 채굴해요. 이동하면 멈춰요."],
 ["집 짓기·건축 모드","팸 부지에 다가가 건축 모드에 들어가세요. 팸장의 허락이 필요해요. 중앙에 조준한 뒤 재료를 골라 탭하세요."],
 ["행운상자 조합 방법","☰ → 도감 → 행운상자에서 단계별 재료를 모아 교환하고 열어 보세요."],
 ["거래·상점·경매","이웃 가까이에서 캐릭터를 탭하세요. 거래는 둘 다 승인해야 끝나요. 상점은 광장에, 경매장은 ☰에 있어요."],
 ["팸·채널·친구","☰의 팸에서 관리하고, 서버에서 지역을 바꿔요. 친구는 캐릭터를 눌러 추가할 수 있어요."]
];
export function tutorial(){
  const d=document.createElement("dialog");d.id="guide";
  document.body.append(d);d.onclose=()=>d.remove();
  const draw=(page:number)=>{
    d.innerHTML="<strong>[AI 안내원]</strong><p>"+(page===-2?"안내가 필요하신가요?":page<0?"어떤 내용이 궁금하세요?":help[page][1])+"</p>";
    const labels=page===-2?["예","아니오"]:page===-1?[...help.map(v=>v[0]),"닫기"]:["다른 안내","닫기"];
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
