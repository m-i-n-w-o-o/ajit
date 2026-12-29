import {brickIcon} from "./clay";
import {sound} from "./sound";
import * as T from "three";
import {bricks,goods,type Kind} from "./economy";
import {cell,MAX_LAYERS,appendBrick,DX,DY,DZ,WIDTH,DEPTH,LAYER,floorY,legacyCells,snapped} from "./grid";
import type {Family} from "./family";
import type {AjitWorld} from "./world";

type Inventory={
  count:(kind:Kind)=>number;
  exchange:(take:Kind|undefined,give:Kind|undefined)=>boolean;
};

// An orthographic plan uses the same geometry, cell centres and materials as the world.
// The current course clips higher courses so a buried brick can be selected explicitly.
export class Construction {
  readonly scene=new T.Scene();
  readonly camera=new T.OrthographicCamera(-2,2,2,-2,.1,100);
  readonly root=document.createElement("section");
  readonly ghost=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    toneMapped:false,transparent:true,opacity:.56,depthTest:false,depthWrite:false
  }));
  private grid=new T.Group();
  private batches=new Map<Kind,T.InstancedMesh>();
  private index=new Map<number,number>();
  private target=cell(.095,.05,0);
  private kind=bricks[0];
  private focus=new T.Vector3();
  private span=1.05;
  private level=0;
  private armed=false;
  private plot="";
  private dirty=true;
  private get family(){return this.getFamily()}
  get active(){return !this.root.hidden}

  constructor(world:AjitWorld,private getFamily:()=>Family,private inventory:Inventory){
    this.root.id="construction";
    this.root.hidden=true;
    this.root.innerHTML=`<div class="plan"></div>
      <header><button data-op="done">완료</button><b></b><button data-op="out">−</button><button data-op="in">＋</button></header>
      <aside><button data-op="up">▲</button><strong></strong><button data-op="down">▼</button></aside>
      <footer><output></output><div>${bricks.map((k,i)=>`<button data-kind="${i}" >${brickIcon(goods[k][2],i<3)}<span></span></button>`).join("")}
      <button data-op="remove">회수</button><button data-op="apply"></button></div></footer>`;
    document.body.append(this.root);
    this.scene.background=new T.Color("#dae8df");
    const sun=new T.DirectionalLight(0xffffee,2);
    sun.position.set(3,6,4);
    this.scene.add(sun,new T.HemisphereLight(0xffffff,0xabbfba,1.7));
    const floor=new T.Mesh(new T.PlaneGeometry(WIDTH*DX,DEPTH*DZ),new T.MeshStandardMaterial({color:0xceb799}));
    floor.rotation.x=-Math.PI/2;floor.position.y=floorY-.002;
    this.scene.add(floor);
    const lines=new T.GridHelper(WIDTH*DX,WIDTH,0x637870,0x637870);
    lines.scale.z=.5;lines.position.z=DEPTH*DZ/4;
    lines.material.transparent=true;lines.material.opacity=.34;
    const other=lines.clone();other.position.z*=-1;
    this.grid.add(lines,other);
    this.ghost.geometry.dispose();this.ghost.matrixAutoUpdate=false;this.ghost.renderOrder=10;
    this.scene.add(this.ghost,this.grid);
    for(const [kind,m] of world.brickMeshes){
      const batch=new T.InstancedMesh(m.geometry,m.material,m.instanceMatrix.count);
      batch.count=0;batch.frustumCulled=false;
      this.batches.set(kind,batch);this.scene.add(batch);
    }
    this.root.onclick=e=>{
      const b=(e.target as Element).closest("button");
      if(!b)return;
      if(b.dataset.kind!==undefined){
        this.kind=bricks[Number(b.dataset.kind)];
        this.armed=true;
      }
      const op=b.dataset.op;
      if(op==="done")return this.close();
      if(op==="in"||op==="out")this.span=T.MathUtils.clamp(this.span*(op==="in"?.65:1.54),.5,9);
      if(op==="up"||op==="down"){
        if(op==="up"&&this.level>=MAX_LAYERS-1)return this.message("최고 높이 5층에 도달했어요");
        this.level=T.MathUtils.clamp(this.level+(op==="up"?1:-1),0,MAX_LAYERS-1);
        this.target=this.target%LAYER+this.level*LAYER;
        this.dirty=true;
      }
      if(op==="apply"||op==="remove")return this.commit(op==="remove");
      this.refresh();
    };
    const area=this.root.querySelector<HTMLElement>(".plan")!;
    let down:PointerEvent|undefined,drag=false;
    const point=(e:PointerEvent)=>{
      const ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),this.camera);
      return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-this.grid.position.y),new T.Vector3())!;
    };
    const aim=(e:PointerEvent)=>{
      const p=point(e),id=cell(p.x,p.z,this.level);
      if(id<0){this.message("부지 안쪽을 선택하세요");this.ghost.visible=false;return false}
      this.root.classList.add("aiming");
      this.target=id;this.refresh();return true;
    };
    area.onpointerdown=e=>{if(e.isPrimary){area.setPointerCapture(e.pointerId);drag=false;down=e}};
    area.onpointercancel=()=>down=undefined;
    area.onpointermove=e=>{
      if(!down&&e.pointerType==="mouse"){aim(e);return}
      if(!down||!e.isPrimary)return;
      if(!drag&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<5)return;
      drag=true;
      const d=point(down).sub(point(e));
      this.focus.x=T.MathUtils.clamp(this.focus.x+d.x,-6.84,6.84);
      this.focus.z=T.MathUtils.clamp(this.focus.z+d.z,-6.84,6.84);
      down=e;this.view();
    };
    area.onpointerup=e=>{
      if(!down||!e.isPrimary)return;
      down=undefined;
      if(drag)return;
      if(aim(e)&&this.armed&&!this.index.has(this.target))this.commit(false);
    };
  }

  open(){
    this.plot=this.family.state.plot;
    this.root.hidden=false;this.armed=false;this.root.classList.remove("aiming");
    this.level=0;this.focus.set(0,0,0);this.target=cell(.095,.05,0);
    this.reload();
  }
  close(){this.root.hidden=true}
  reload(){
    if(!this.active)return;
    const s=this.family.state;
    if(!this.plot||s.plot!==this.plot)return this.close();
    const cells=s.cells??legacyCells(s.wall.length);
    this.index=new Map(cells.map((id,i)=>[id,i]));
    this.dirty=true;this.refresh();
  }
  private view(){
    const h=this.span,w=h*innerWidth/innerHeight;
    Object.assign(this.camera,{left:-w,right:w,top:h,bottom:-h});
    this.camera.updateProjectionMatrix();
    this.focus.y=this.grid.position.y=floorY+this.level*DY+.001;
    this.camera.position.copy(this.focus).add(new T.Vector3(0,16,6));
    this.camera.lookAt(this.focus);this.camera.updateMatrixWorld();
  }
  render(renderer:T.WebGLRenderer){
    this.view();
    if(this.dirty){
      for(const m of this.batches.values())m.count=0;
      const s=this.family.state;
      for(const [id,i] of this.index){
        if(id>=(this.level+1)*LAYER)continue;
        const batch=this.batches.get(bricks[Number(s.wall[i])])!;
        appendBrick(batch,snapped(id));
      }
      for(const batch of this.batches.values())batch.instanceMatrix.needsUpdate=true;
      this.dirty=false;
    }
    renderer.render(this.scene,this.camera);
  }
  private message(text:string){this.root.querySelector("output")!.textContent=text}
  private get supported(){return this.target<LAYER||this.index.has(this.target-LAYER)}
  private refresh(){
    this.view();
    const i=this.index.get(this.target),ok=this.supported||i!==undefined;
    this.ghost.geometry=this.batches.get(this.kind)!.geometry;
    this.ghost.visible=true;
    this.ghost.material.color.set(ok?"#008d69":"#ff263d");
    this.ghost.matrix.copy(snapped(this.target));this.ghost.matrixWorldNeedsUpdate=true;
    this.root.querySelector("b")!.textContent=this.family.plot!.number+"번 · "+this.family.progress;
    this.root.querySelector("strong")!.textContent=this.level+"단";
    this.root.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b,n)=>{
      const k=bricks[n];b.querySelector("span")!.textContent=["3공 점토","황토","청색","대리석","유리","크리스탈"][n]+" "+this.inventory.count(k);
      b.setAttribute("aria-pressed",String(this.kind===k));
    });
    const apply=this.root.querySelector<HTMLButtonElement>('[data-op="apply"]')!;
    apply.textContent=i===undefined?"배치":"교체";apply.disabled=!ok;
    this.root.querySelector<HTMLButtonElement>('[data-op="remove"]')!.disabled=i===undefined||this.index.has(this.target+LAYER);
    this.message(!ok?"바로 아래에 벽돌이 필요해요":i===undefined?(this.armed?"칸을 탭해 바로 쌓기":"벽돌을 고른 뒤 칸을 탭하세요"):goods[bricks[Number(this.family.state.wall[i])]][0]+" 선택 · 교체 시 기존 벽돌 회수");
  }
  private commit(remove:boolean){
    const s=this.family.state,id=this.target,i=this.index.get(id);
    if(!this.active||!this.ghost.visible||s.plot!==this.plot)return;
    if(id<0||id>=LAYER*MAX_LAYERS||i===undefined&&(remove||!this.supported))return this.message("배치할 수 없는 칸이에요");
    if(remove&&this.index.has(id+LAYER))return this.message("위쪽 벽돌부터 회수하세요");
    const old=i===undefined?undefined:bricks[Number(s.wall[i])];
    if(!remove&&old===this.kind)return this.message("다른 재료를 선택하세요");
    if(!this.inventory.exchange(remove?undefined:this.kind,old))return this.message("가방의 재료와 빈칸을 확인하세요");
    s.legacyCount??=s.wall.length;
    s.cells??=legacyCells(s.wall.length);
    const next=String(bricks.indexOf(this.kind));
    if(i===undefined){s.cells.push(id);s.wall+=next}
    else{
      s.wall=s.wall.slice(0,i)+(remove?"":next)+s.wall.slice(i+1);
      if(remove){s.cells.splice(i,1);s.legacyCount=0}
    }
    this.family.save();
    if(!remove)sound.effect(this.kind);
    this.message(remove?"회수했어요":old?"교체했어요":"배치했어요");
  }
}
