import {bridgeAim,bridgeSupported,bridgeMatrix,bridgeBox,roadWarning} from "./bridge";
import {brickIcon} from "./clay";
import {sound} from "./sound";
import * as T from "three";
import {bricks,goods,type Kind} from "./economy";
import {above,lintel,TURN,supported,address,eachTile,MAX_LAYERS,DX,DY,snapCell,FINE_X,FINE_Z,footprint,LAYER,floorY,legacyCells,snapped,center} from "./grid";
import {TEMP_DEV_CONTROLS,finishes,type Family} from "./family";
import type {AjitWorld} from "./world";

type Inventory={
  count:(kind:Kind)=>number;
  consume:(take:Kind)=>boolean;
  notify:(text:string)=>void;
};

const dimensions=[FINE_X,MAX_LAYERS,FINE_Z];
const size=new T.Vector3(DX/4,DY,DX/4);
const aim=new T.Vector2();
const bounds=new T.Box3(new T.Vector3(),new T.Vector3(...dimensions));
// Ray traversal follows the same quarter-brick cuts as the visible courses.
function traceGrid(ray:T.Ray,tiles:Map<number,number>,rotate:boolean){
  const p=ray.origin.clone();
  if(!bounds.containsPoint(p)&&!ray.intersectBox(bounds,p))return;
  const d=ray.direction.toArray(),step=d.map(Math.sign);
  const cell=p.addScaledVector(ray.direction,1e-6).toArray().map(Math.floor);
  const delta=d.map(v=>Math.abs(1/v));
  const next=cell.map((v,i)=>d[i]?(v+Number(d[i]>0)-ray.origin.getComponent(i))/d[i]:Infinity);
  let previous=-1,entry=-1;
  while(cell.every((v,i)=>v>=0&&v<dimensions[i])){
    const [x,y,z]=cell;
    const hit=tiles.get(address(x,y,z));
    if(hit!==undefined){
      return {hit,target:entry===1&&step[1]<0?above(hit,rotate):previous};
    }
    previous=snapCell(x,y,z);
    if(previous>=0&&rotate)previous+=TURN;
    entry=next.indexOf(Math.min(...next));
    if(entry===1&&y===0&&step[1]<0)return {hit:-1,target:previous};
    cell[entry]+=step[entry];
    next[entry]+=delta[entry];
  }
}

export class Construction {
  private ray=new T.Raycaster();
  private bar=document.createElement("section");
  private marker=document.createElement("div");
  private ghost=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0xff6b6b,toneMapped:false,transparent:true,opacity:.48,depthWrite:false
  }));
  private tiles=new Map<number,number>();
  private index=new Map<number,number>();
  private target=-1;
  private hit=-1;
  private kind=bricks[0];
  private linking=false;
  private rotated=false;
  private armed=false;
  private mode:"place"|"replace"|"remove"="place";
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
    this.bar.innerHTML=tools+'<header><output></output><button data-op="turn">회전 90°</button><button data-op="place">쌓기</button><button data-op="replace">교체</button><button data-op="remove">삭제</button></header><div>'+
      bricks.map((k,i)=>`<button data-kind="${i}">${brickIcon(goods[k][2],i===0)}<span></span></button>`).join("")+'</div>';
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
      if(op==="turn"&&this.mode==="place"){
        this.rotated=!this.rotated;
        if(this.lastView){
          this.marker.hidden=true;
          this.update(this.lastView.camera,this.lastView.player,true);
        }
        return;
      }
      if(op==="remove"||op==="replace"||op==="place"){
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
    this.index.clear();this.tiles.clear();
    (s.cells??legacyCells(s.wall.length)).forEach((id,i)=>{
      this.index.set(id,i);
      eachTile(id,key=>this.tiles.set(key,id));
    });
    this.linking=false;this.target=this.hit=-1;this.refresh();
  }
  private hide(){
    this.mode="place";this.status="";
    this.target=this.hit=-1;
    this.armed=this.ghost.visible=false;
    this.world.house.showRoof(true);
    this.marker.hidden=true;
    this.bar.classList.remove("open");
  }
  private lastView?:{camera:T.PerspectiveCamera;player:T.Vector3};
  update(camera:T.PerspectiveCamera,player:T.Vector3,building:boolean){
    const plot=this.family.plot;
    if(!building||!plot||!this.family.canBuild){
      if(!this.marker.hidden)this.hide();
      return;
    }
    const first=this.marker.hidden;
    this.marker.hidden=false;
    this.ray.setFromCamera(aim,camera);
    const ray=this.ray.ray;
    const link=this.family.bridge;
    const span=link&&bridgeAim(ray,link);
    if(span&&link){
      const {target,hit}=span;
      if(this.linking&&!first&&target===this.target&&hit===this.hit)return;
      this.linking=true;this.target=target;this.hit=hit;
      this.status=target<0?"최고 높이에 도달했어요":bridgeBox(target,0,0).level<32?roadWarning:
        !this.family.roofsReady?"양쪽 건물의 1층을 먼저 완성하세요":
        !bridgeSupported(target,link.tiles,true)?"지붕 가장자리부터 이어서 쌓으세요":"";
      this.refresh();return;
    }
    if(this.linking){this.linking=false;this.target=this.hit=-1;this.status=""}
    ray.origin.sub(new T.Vector3(plot.x,floorY,plot.z)).divide(size).add(new T.Vector3(FINE_X/2,0,FINE_Z/2));
    ray.direction.divide(size).normalize();
    this.lastView={camera,player};
    const result=traceGrid(ray,this.tiles,this.rotated);
    let target=result?.target??-1;
    const hit=result?.hit??-1;
    let status="";
    if(target>=0){
      let overlap=false;
      eachTile(target,key=>{if(this.tiles.has(key))overlap=true});
      if(overlap){target=-1;status="이미 벽돌이 있는 칸이에요"}
    }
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
    const replacing=this.mode!=="place";
    const turn=this.bar.querySelector<HTMLButtonElement>("[data-op=turn]")!;
    turn.disabled=replacing||this.linking;turn.setAttribute("aria-pressed",String(this.rotated));
    const preview=replacing?this.hit:this.target;
    this.ghost.visible=visible&&preview>=0;
    if(!visible||!plot)return;
    if(this.ghost.visible){
      this.ghost.geometry=this.world.brickMeshes.get(this.kind)!.geometry;
      const link=this.family.bridge;
      if(this.linking&&link)this.ghost.matrix.copy(bridgeMatrix(bridgeBox(preview,link.x,link.z)));
      else this.ghost.matrix.makeTranslation(plot.x,0,plot.z).multiply(snapped(preview));
      if(replacing)this.ghost.matrix.scale(new T.Vector3(1.04,1.04,1.04));
      this.ghost.matrixWorldNeedsUpdate=true;
    }
    this.bar.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b,n)=>{
      const k=bricks[n];
      b.querySelector("span")!.textContent=["점토","황토","청색","대리석","유리","크리스탈"][n]+" "+this.inventory.count(k);
      b.setAttribute("aria-pressed",String(this.armed&&this.kind===k));
    });
    for(const op of ["place","replace","remove"])this.bar.querySelector("[data-op="+op+"]")!.setAttribute("aria-pressed",String(op===this.mode));
    if(TEMP_DEV_CONTROLS){
      const fill=this.bar.querySelector<HTMLButtonElement>("[data-op=fill]")!;
      const floors=this.family.floors;fill.disabled=floors>=5;fill.textContent=floors===5?"5층 완공":"[임시] "+(floors+1)+"층 완공";
      this.bar.querySelectorAll<HTMLButtonElement>("[data-finish]").forEach(b=>
        b.setAttribute("aria-pressed",String(this.family.state.finish===Number(b.dataset.finish))));
    }
    this.bar.querySelector("output")!.textContent=this.prompt();
  }
  private prompt(){
    if(this.mode==="remove")return this.hit<0?"삭제할 벽돌을 조준하세요":"탭하여 삭제 · 복구 불가";
    if(this.mode!=="place"){
      if(this.hit<0)return "교체할 벽돌을 조준하세요";
      return this.armed?"기존 벽돌 소멸 · 탭하여 교체":"교체할 재료를 선택하세요";
    }
    if(this.status)return this.status;
    if(this.target<0)return "바닥이나 벽돌을 조준하세요";
    if(this.linking)return this.armed?"연결부 · 탭하여 쌓기":"벽돌을 선택하세요";
    if(!supported(this.target,this.tiles))return "바로 아래에 벽돌이 필요해요";
    return this.armed?(1+footprint(this.target).y)+"단 · 탭하여 쌓기":"벽돌을 선택하세요";
  }
  tap(){
    if((this.armed||this.mode==="remove")&&this.bar.classList.contains("open"))this.commit(this.mode);
  }
  private commit(op:"place"|"replace"|"remove"){
    const s=this.family.state;
    const id=op==="place"?this.target:this.hit,i=this.index.get(id);
    if(!this.family.ownsPlot()||s.plot!==this.plot||!this.bar.classList.contains("open"))return;
    if(this.linking){
      const link=this.family.bridge;
      if(!link||id<0||!this.family.canBuild||!this.family.bridgeOwned())return this.inventory.notify("합병 상태와 건축 위치를 확인하세요");
      const tiles=link.tiles,exists=Object.hasOwn(tiles,id);
      if((op==="place")===exists||!bridgeSupported(id,tiles,this.family.roofsReady))
        return this.inventory.notify(this.status||"지지되는 연결부를 조준하세요");
      if(op==="remove"){
        const copy={...tiles};delete copy[id];
        if(Object.keys(copy).some(v=>!bridgeSupported(+v,copy,true)))return this.inventory.notify("연결된 벽돌부터 삭제하세요");
        delete tiles[id];
      }else{
        const next=bricks.indexOf(this.kind);
        if(tiles[id]===next)return this.inventory.notify("다른 재료를 선택하세요");
        if(!this.inventory.consume(this.kind))return this.inventory.notify("가방의 재료를 확인하세요");
        tiles[id]=next;sound.effect(this.kind);
      }
      this.family.save();return;
    }
    if(op==="place"){
      if(footprint(id).y>=32*(this.family.floors+1))return this.inventory.notify("아래층 외벽 32단을 먼저 완성하세요");
      if(!this.ghost.visible||!supported(id,this.tiles)||i!==undefined||this.status)
        return this.inventory.notify(this.status||"쌓을 수 없는 칸이에요");
    }else if(i===undefined)return this.inventory.notify(this.prompt());
    if(op==="remove"&&i!==undefined){
      const link=this.family.bridge;
      if(link&&Object.keys(link.tiles).length&&footprint(id).y<32)return this.inventory.notify("연결부를 먼저 철거하세요");
      const above=new Set<number>();
      eachTile(id,key=>{
        const upper=this.tiles.get(key+FINE_X*FINE_Z);
        if(upper!==undefined)above.add(upper);
      });
      if(footprint(id).y===16)for(const k of this.index.keys())if(lintel(k))above.add(k);
      if([...above].some(k=>!supported(k,this.tiles,id)))return this.inventory.notify("위쪽 벽돌부터 삭제하세요");
      s.cells??=legacyCells(s.wall.length);s.cells.splice(i,1);
      s.wall=s.wall.slice(0,i)+s.wall.slice(i+1);this.family.save();return;
    }
    const old=i===undefined?undefined:bricks[Number(s.wall[i])];
    if(old===this.kind)return this.inventory.notify("다른 재료를 선택하세요");
    if(!this.inventory.consume(this.kind))
      return this.inventory.notify("가방의 재료를 확인하세요");
    s.legacyCount??=s.wall.length;
    s.cells??=legacyCells(s.wall.length);
    const next=String(bricks.indexOf(this.kind));
    if(i===undefined){s.cells.push(id);s.wall+=next}
    else{
      s.wall=s.wall.slice(0,i)+next+s.wall.slice(i+1);
    }
    this.family.save();
    sound.effect(this.kind);
    if(old)this.inventory.notify("교체했어요 · 기존 벽돌 소멸");
  }
}
