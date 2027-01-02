import * as T from "three";
import {ChibiCharacter,type Gender} from "./character";
import {samples,wardrobe,type Wardrobe} from "./wardrobe";
import {gearPrice} from "./itemDistribution";
import {won} from "./economy";

export function stage(){
  const scene=new T.Scene();
  const light=new T.DirectionalLight(0xfff6ed,2.1);
  light.position.set(3,6,5);
  const rim=new T.DirectionalLight(0xfff3db,1.25);rim.position.set(-3,2,-4);scene.add(rim);
  scene.add(light,new T.HemisphereLight(0xffffff,0xe2e4db,1.9));
  return scene;
}

// Isolated rig and materials. Only the confirmation handler can change the player.
export class FittingRoom {
  private doll:ChibiCharacter;
  private renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  private scene=stage();
  private camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  private dialog=document.createElement("dialog");
  private cache=new Map<number,string>();
  private visible=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      this.visible.unobserve(target);
      target.setAttribute("data-ready","");
    }
    this.paint();
  },{rootMargin:"64px"});
  private drawing=false;
  private host?:HTMLElement;
  constructor(gender:Gender){
    this.doll=new ChibiCharacter(gender);
    this.scene.add(this.doll.root);
    this.dialog.id="fitting";
    document.body.append(this.dialog);
    this.dialog.onclose=()=>{this.dialog.replaceChildren();this.thumbnails()};
  }

  // Render the visible item meshes from the same wardrobe used in the world.
  private thumbnail(id:number){
    const item=samples[id],outfit=wardrobe();
    outfit.equipped.fill(false);
    outfit.selected[item.slot]=id;outfit.equipped[item.slot]=true;
    this.doll.root.rotation.y=0;
    this.doll.mount(item.slot===6?item.style:undefined);
    this.doll.wear(outfit);
    this.doll.update(0,0,0,true);
    this.doll.root.updateMatrixWorld(true);
    const scene=stage(),group=new T.Group();
    this.doll.root.traverseVisible(o=>{
      if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh)return;
      const copy=new T.Mesh(o.geometry,o.material);
      copy.applyMatrix4(o.matrixWorld);
      group.add(copy);
    });
    scene.add(group);
    group.rotation.y=(item.slot===6?1.23:item.slot===4||item.slot===5?Math.PI:0)-.47;
    group.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(group,true);
    const size=box.getSize(new T.Vector3());
    group.position.sub(box.getCenter(new T.Vector3()));
    const r=Math.max(size.x,size.y+size.z*.27)*.65;
    const camera=new T.OrthographicCamera(-r,r,r,-r,.01,10);
    camera.position.set(0,1.2,5);camera.lookAt(0,0,0);
    this.renderer.setSize(168,168,false);
    this.renderer.render(scene,camera);
    return this.renderer.domElement.toDataURL();
  }

  async thumbnails(host=this.host){
    if(!host)return;
    this.host=host;
    await this.doll.ready;
    if(this.host!==host)return;
    this.visible.disconnect();
    host.querySelectorAll("img[data-thumb]:not([src])").forEach(el=>this.visible.observe(el));
  }
  private paint(){
    const host=this.host;
    if(!host)return;
    if(this.drawing||this.dialog.open)return;
    this.drawing=true;
    const next=()=>{
      this.drawing=false;
      if(host!==this.host)return this.paint();
      if(this.dialog.open||host.closest(".hidden")||host.matches("dialog:not([open])"))return;
      let generated=0;
      for(const image of host.querySelectorAll<HTMLImageElement>("img[data-ready]:not([src])")){
        const id=Number(image.dataset.thumb);
        if(samples[id]?.slot===11){image.src=import.meta.env.BASE_URL+"thumbs/i-"+(id>=423?377+(id-423)%2:id)+".webp";continue}
        if(!this.cache.has(id)){
          if(generated++>=3){this.drawing=true;requestAnimationFrame(next);return}
          this.cache.set(id,this.thumbnail(id));
        }
        image.src=this.cache.get(id)!;
      }
    };
    next();
  }

  async show(id:number,state:Wardrobe,money:number,accept?:(price:number|undefined)=>void,free=false,ready=true){
    await this.doll.ready;
    const item=samples[id],next=wardrobe(state),owned=next.owned.includes(id);
    const price=free?0:gearPrice(id);
    const pending=!!accept&&!owned&&(!ready||price===undefined);
    const active=next.equipped[item.slot]&&next.selected[item.slot]===id;
    next.selected[item.slot]=id;next.equipped[item.slot]=true;
    this.doll.mount(item.slot===6?item.style:undefined);
    this.doll.wear(next);
    this.doll.root.rotation.y=item.slot===6?1.23:item.slot===4||item.slot===5?Math.PI:0;
    this.doll.update(0,0,0,true);
    const d=this.dialog;
    d.innerHTML=`<div class="model" aria-label="좌우로 드래그해 회전"></div><section>
      <button class="dismiss" aria-label="닫기">×</button><small class="folder-title">미리 착용 · 좌우로 회전</small>
      <h2>${item.name}</h2><p>${item.option}</p><strong>${price===undefined?"온라인 미지원":won(price)}</strong>
      ${!accept?"<p>경매장 착용 미리보기</p>":owned?"<p>보유 중</p>":pending?"<p>서버 가격 확인 준비 중</p>":`<h3>구매하시겠습니까?</h3><p>${free?"운영자 · 결제 없음 · 잔액 그대로 ":"구매 후 잔액 "}${won(free?money:money-price!)}</p>`}
      <footer><button>${accept?"취소":"닫기"}</button>${accept?`<button class="accept" ${pending?"disabled":""}>${pending?"준비 중":owned?(active?"해제":"장착"):"구매"}</button>`:""}</footer></section>`;
    d.querySelectorAll("button:not(.accept)").forEach(b=>b.addEventListener("click",()=>d.close()));
    if(accept&&!pending)d.querySelector(".accept")!.addEventListener("click",()=>{d.close();accept(price)},{once:true});
    const view=d.querySelector<HTMLElement>(".model")!,canvas=this.renderer.domElement;
    view.append(canvas);d.showModal();
    const render=()=>{
      const w=view.clientWidth,h=view.clientHeight;
      const half=Math.max(item.slot===6?1.6:1.46,(next.equipped[5]?1.82:1.05)*h/w);
      Object.assign(this.camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half});
      this.camera.position.set(0,1.33,5);this.camera.lookAt(0,1.06,0);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w*1.5,h*1.5,false);
      this.renderer.render(this.scene,this.camera);
    };
    const resize=new ResizeObserver(render);
    resize.observe(view);d.addEventListener("close",()=>resize.disconnect(),{once:true});
    let last=0;
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e.clientX};
    canvas.onpointermove=e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return;
      this.doll.root.rotation.y+=(e.clientX-last)*2*Math.PI/view.clientWidth;last=e.clientX;render();
    };
    render();
  }
}

export function confirmPurchase(name:string,price:number,money:number,accept:()=>void){
  const d=document.createElement("dialog");
  d.className="purchase";
  d.innerHTML=`<div class="folder-title">구매 확인</div><h2>구매하시겠습니까?</h2><p>${name} · ${won(price)}</p>
    <p>구매 후 잔액　${won(money-price)}</p><footer><button>취소</button><button class="accept" ${price>money?"disabled":""}>구매</button></footer>`;
  document.body.append(d);
  d.onclose=()=>d.remove();
  d.querySelector("button")!.onclick=()=>d.close();
  d.querySelector(".accept")!.addEventListener("click",()=>{d.close();accept()},{once:true});
  d.showModal();
}
