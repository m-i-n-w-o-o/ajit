import {brickIcon} from "./clay";
import {sound} from "./sound";
import * as T from "three";
import {bricks,goods,type Kind} from "./economy";
import {MAX_LAYERS,DX,DY,DZ,WIDTH,DEPTH,LAYER,floorY,legacyCells,snapped,center} from "./grid";
import {TEMP_DEV_CONTROLS,finishes,type Family} from "./family";
import type {AjitWorld} from "./world";

type Inventory={
  count:(kind:Kind)=>number;
  exchange:(take:Kind|undefined,give:Kind|undefined)=>boolean;
  notify:(text:string)=>void;
};

const dimensions=[WIDTH,MAX_LAYERS,DEPTH];
const size=new T.Vector3(DX,DY,DZ);
const aim=new T.Vector2();
const bounds=new T.Box3(new T.Vector3(),new T.Vector3(...dimensions));
const at=([x,y,z]:number[])=>y*LAYER+z*WIDTH+x;

// Walk the centre ray through the plot grid. Only crossed cells are queried,
// independent of the number of instances or holes in a clay brick.
function traceGrid(ray:T.Ray,index:Map<number,number>){
  const p=ray.origin.clone();
  if(!bounds.containsPoint(p)&&!ray.intersectBox(bounds,p))return;
  const d=ray.direction.toArray(),step=d.map(Math.sign);
  const cell=p.addScaledVector(ray.direction,1e-6).toArray().map(Math.floor);
  const delta=d.map(v=>Math.abs(1/v));
  const next=cell.map((v,i)=>d[i]?(v+Number(d[i]>0)-ray.origin.getComponent(i))/d[i]:Infinity);
  let previous=-1;
  while(cell.every((v,i)=>v>=0&&v<dimensions[i])){
    const id=at(cell);
    if(index.has(id))return {hit:id,target:previous};
    const axis=next.indexOf(Math.min(...next));
    if(axis===1&&cell[1]===0&&step[1]<0)return {hit:-1,target:id};
    previous=id;
    cell[axis]+=step[axis];
    next[axis]+=delta[axis];
  }
}

export class Construction {
  private ray=new T.Raycaster();
  private bar=document.createElement("section");
  private marker=document.createElement("div");
  private ghost=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0xff6b6b,toneMapped:false,transparent:true,opacity:.48,depthWrite:false
  }));
  private index=new Map<number,number>();
  private target=-1;
  private hit=-1;
  private kind=bricks[0];
  private armed=false;
  private mode:"place"|"replace"="place";
  private plot="";
  private status="";
  constructor(private world:AjitWorld,private family:Family,scene:T.Scene,private inventory:Inventory){
    this.ghost.name="brick-preview";
    this.ghost.visible=false;
    this.ghost.matrixAutoUpdate=false;
    this.ghost.renderOrder=9;
    scene.add(this.ghost);
    this.marker.id="reticle";this.marker.hidden=true;
    this.bar.id="brick-tray";
    const tools=TEMP_DEV_CONTROLS?`<aside>
      <button data-op="clear">[임시] 가상 건물 삭제</button>
      ${finishes.map(([name,color],i)=>`<button data-finish="${i}" aria-label="${name}" title="${name}" style="background:${color}"></button>`).join("")}
      <button data-op="fill">[임시] 1층 완공 테스트</button></aside>`:"";
    this.bar.innerHTML=tools+'<header><output></output><button data-op="place">쌓기</button><button data-op="replace">교체</button><button data-op="remove">회수</button></header><div>'+
      bricks.map((k,i)=>`<button data-kind="${i}">${brickIcon(goods[k][2],i<3)}<span></span></button>`).join("")+'</div>';
    document.querySelector("#overlay")!.append(this.marker,this.bar);
    this.bar.onclick=e=>{
      const button=(e.target as Element).closest("button");
      if(!button)return;
      if(this.marker.hidden)return;
      const {op,kind,finish}=button.dataset;
      if(TEMP_DEV_CONTROLS){
        if(op==="clear"||op==="fill")return this.family.testBuilding(op);
        if(finish!==undefined)return this.family.testBuilding("paint",this.family.state.finish===+finish?undefined:+finish);
      }
      if(op==="remove")return this.commit(op);
      if(op==="replace"||op==="place"){
        this.mode=op;this.refresh();return;
      }
      if(kind===undefined)return;
      this.kind=bricks[Number(kind)];this.armed=true;
      this.refresh();
    };
    this.reload();
  }
  reload(){
    const s=this.family.state;
    if(this.plot!==s.plot){this.plot=s.plot;this.hide()}
    this.index=new Map((s.cells??legacyCells(s.wall.length)).map((id,i)=>[id,i]));
    this.refresh();
  }
  private hide(){
    this.mode="place";this.status="";
    this.target=this.hit=-1;
    this.armed=this.ghost.visible=false;
    this.world.house.showRoof(true);
    this.marker.hidden=true;
    this.bar.classList.remove("open");
  }
  private supported(id:number){
    return id>=0&&id<LAYER*MAX_LAYERS&&(id<LAYER||this.index.has(id-LAYER));
  }
  update(camera:T.PerspectiveCamera,player:T.Vector3,building:boolean){
    const plot=this.family.plot;
    if(!building||!plot||plot.ownerId!==this.family.key){
      if(!this.marker.hidden)this.hide();
      return;
    }
    const first=this.marker.hidden;
    this.marker.hidden=false;
    this.ray.setFromCamera(aim,camera);
    const ray=this.ray.ray;
    ray.origin.sub(new T.Vector3(plot.x,floorY,plot.z)).divide(size).add(new T.Vector3(WIDTH/2,0,DEPTH/2));
    ray.direction.divide(size).normalize();
    const result=traceGrid(ray,this.index);
    let target=result?.target??-1;
    const hit=result?.hit??-1;
    let status="";
    if(target>=0){
      const p=center(target);
      if(Math.hypot(p.x+plot.x-player.x,p.z+plot.z-player.z)<.44&&p.y+DY/2>player.y&&p.y-DY/2<player.y+2.1){
        target=-1;status="캐릭터에서 떨어진 칸을 조준하세요";
      }
    }else if(hit>=0)status="부지 경계 또는 최고 높이에 도달했어요";
    if(!first&&this.target===target&&this.hit===hit&&this.status===status)return;
    this.target=target;this.hit=hit;this.status=status;
    this.refresh();
  }
  private refresh(){
    const plot=this.family.plot;
    const visible=!!plot&&!this.marker.hidden;
    this.bar.classList.toggle("open",visible);
    this.world.house.showRoof(!visible);
    const replacing=this.mode==="replace";
    const preview=replacing?this.hit:this.target;
    this.ghost.visible=visible&&preview>=0;
    if(!visible||!plot)return;
    if(this.ghost.visible){
      this.ghost.geometry=this.world.brickMeshes.get(this.kind)!.geometry;
      this.ghost.matrix.makeTranslation(plot.x,0,plot.z).multiply(snapped(preview));
      if(replacing)this.ghost.matrix.scale(new T.Vector3(1.04,1.04,1.04));
      this.ghost.matrixWorldNeedsUpdate=true;
    }
    this.bar.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b,n)=>{
      const k=bricks[n];
      b.querySelector("span")!.textContent=["점토","황토","청색","대리석","유리","크리스탈"][n]+" "+this.inventory.count(k);
      b.setAttribute("aria-pressed",String(this.armed&&this.kind===k));
    });
    for(const op of ["place","replace"])this.bar.querySelector("[data-op="+op+"]")!.setAttribute("aria-pressed",String(op===this.mode));
    this.bar.querySelector<HTMLButtonElement>("[data-op=remove]")!.disabled=this.hit<0||this.index.has(this.hit+LAYER);
    if(TEMP_DEV_CONTROLS){
      this.bar.querySelector<HTMLButtonElement>("[data-op=fill]")!.disabled=this.family.complete;
      this.bar.querySelectorAll<HTMLButtonElement>("[data-finish]").forEach(b=>
        b.setAttribute("aria-pressed",String(this.family.state.finish===Number(b.dataset.finish))));
    }
    this.bar.querySelector("output")!.textContent=this.prompt();
  }
  private prompt(){
    if(this.mode==="replace"){
      if(this.hit<0)return "교체할 벽돌을 조준하세요";
      return this.armed?"교체 가능 · 탭하여 교체":"교체할 재료를 선택하세요";
    }
    if(this.status)return this.status;
    if(this.target<0)return "바닥이나 벽돌을 조준하세요";
    if(!this.supported(this.target))return "바로 아래에 벽돌이 필요해요";
    return this.armed?(1+Math.floor(this.target/LAYER))+"단 · 탭하여 쌓기":"벽돌을 선택하세요";
  }
  tap(){
    if(this.armed&&this.bar.classList.contains("open"))this.commit(this.mode);
  }
  private commit(op:"remove"|"place"|"replace"){
    const s=this.family.state,remove=op==="remove";
    const id=op==="place"?this.target:this.hit,i=this.index.get(id);
    if(!this.family.ownsPlot()||s.plot!==this.plot||!this.bar.classList.contains("open"))return;
    if(op==="place"){
      if(!this.ghost.visible||!this.supported(id)||i!==undefined||this.status)
        return this.inventory.notify(this.status||"쌓을 수 없는 칸이에요");
    }else if(i===undefined||remove&&this.index.has(id+LAYER))return this.inventory.notify(this.prompt());
    const old=i===undefined?undefined:bricks[Number(s.wall[i])];
    if(!remove&&old===this.kind)return this.inventory.notify("다른 재료를 선택하세요");
    if(!this.inventory.exchange(remove?undefined:this.kind,old))
      return this.inventory.notify("가방의 재료와 빈칸을 확인하세요");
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
    if(old)this.inventory.notify(remove?"회수했어요":"교체했어요");
  }
}
