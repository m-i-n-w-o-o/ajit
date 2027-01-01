import {bikes,yardWall} from "./grounds";
import {barrier} from "./groundsMesh";
import {courseOverview} from "./courseOverview";
import {Vehicle} from "./vehicle";
import {raceTime,guideAssist,veteranBuff} from "./circuit";
import {confirmChoice} from "./input";
import {isAdmin} from "./wardrobe";
import {display,matrix} from "./board";
import {unavailable} from "./compatibility";
import {practical,practicalLength,examContact,guideTarget,practicalLine,coneStations,taskAt,exams,tasks,license,stunt,at,point,ribbon,guard,stripe,deck,surface,trestles,steer,examLength,runIn,lead,half,thickness,type V,type Frame,type Section} from "./tracks";
import {available,db,remote,rpc} from "./online";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import {courseVehicle,BIKES} from "./bikes";
import {advance,arenas,ENTRY_FEE,failed,fell,finish,journal,length,STUNT_PRIZE_MODE,tick,width,type Journal} from "./circuit";
import type {ChibiCharacter} from "./character";
import type {InputFrame} from "./input";

type Hooks={renderer:T.WebGLRenderer;veteran:()=>number|undefined;id:string;guest:()=>string|null;token:(t:string)=>void;name:()=>string;pay:(delta:number)=>boolean;license:()=>void;style:()=>number;duo:()=>boolean;
  enter:(style:number)=>void;exit:(x:number,z:number)=>void;tell:(message:string)=>void;allowed:()=>boolean};

const vec=(v:V)=>new T.Vector3(v.x,v.y,v.z);
const basis=(x:V,y:V,z:V)=>new T.Matrix4().makeBasis(vec(x),vec(y),vec(z));
function orient(o:T.Object3D,f:Frame){
  o.quaternion.setFromRotationMatrix(basis(f.r,f.n,f.t));
}
function build(scene:T.Scene,i:number){
  const {x,z}=arenas[i],group=new T.Group(),path=i?stunt:license;
  group.name=i?"88열차":"면허 시험장";
  group.position.set(x,i?thickness:.06,z);scene.add(group);
  if(!i)parkBike(group,0);
  const end=path.at(-1)!.s;
  const mat=(color:string)=>new T.MeshStandardMaterial({color,roughness:.8});
  const asphalt=mat("#535e68"),paint=mat(i?"#f39546":"#ffed99"),post=mat("#355552");
  const chalk=mat("#fffbee"),gold=mat("#ffd166");
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  function add(m:T.Material,g:T.BufferGeometry){
    const list=batches.get(m)??[];list.push(g);batches.set(m,list);
  }
  function strip(m:T.Material,profile:Section[],samples=path){
    const {vertices,indices}=ribbon(samples,profile);
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);g.computeVertexNormals();add(m,g);
  }
  if(i){strip(asphalt,deck);for(const side of [-1,1])strip(paint,guard(side))}
  function beam(a:V,b:V,size:number,m=post){
    const axis=vec(b).sub(a),len=axis.length();axis.normalize();
    const right=new T.Vector3().crossVectors(Math.abs(axis.y)>.98?new T.Vector3(0,0,1):new T.Vector3(0,1,0),axis).normalize();
    const top=axis.clone().cross(right);
    const g=new T.BoxGeometry(size,size,len);
    g.deleteAttribute("uv");g.applyMatrix4(basis(right,top,axis).setPosition(vec(a).lerp(b,.5)));
    const pos=g.getAttribute("position");
    for(let k=0;k<pos.count;k++)pos.setY(k,Math.max(-group.position.y,pos.getY(k)));
    add(m,g);
  }
  if(i)for(const b of trestles())beam(b.a,b.b,b.size);
  function label(f:Frame,text:string,height:number,span:number,h:number,side=0){
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext("2d")!;ctx.fillStyle="#243e39";ctx.fillRect(0,0,512,128);
    ctx.fillStyle="#fef5cc";ctx.font="bold 94px sans-serif";ctx.textAlign="center";ctx.fillText(text,256,98,470);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const panel=new T.Mesh(new T.PlaneGeometry(span,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
    panel.position.copy(point(f,side,height)).addScaledVector(vec(f.t),-.105);
    panel.quaternion.setFromRotationMatrix(basis(vec(f.r).negate(),f.n,vec(f.t).negate()));
    group.add(panel);
  }
  function line(s:number,checked:boolean){
    const n=checked?10:1,d=checked?.2:.35;
    for(let j=0;j<(checked?2:1);j++){
      const lo=Math.min(s,end-(checked?2:1)*d)+j*d;
      for(let k=0;k<n;k++){
        strip((j+k)%2?post:chalk,[[-half+k*width/n,.016],[-half+(k+1)*width/n,.016]],[at(path,lo),at(path,lo+d)]);
      }
    }
  }
  function gate(s:number,text:string){
    const f=at(path,s),h=i?4.5:3.15;
    for(const side of [-1,1])beam(point(f,side*1.3,-group.position.y),point(f,side*1.3,h),.17);
    beam(point(f,-1.48,h),point(f,1.48,h),.2);
    label(f,text,h,2.72,.68);
  }
  if(i){
  gate(1.2,"START");gate(end,"FINISH");
  line(i?0:end*.01,!!i);line(end,true);
  function arrow(s:number){
    // Trace the paint along the surface, including the vertical ramp profile.
    const shape=[[-.55,-.16],[0,-.16],[0,-.43],[.55,0],[0,.43],[0,.16],[-.55,.16]];
    const g=new T.BufferGeometry().setFromPoints(shape.map(([d,x])=>vec(point(at(path,s+d),x,.012))));
    g.setIndex([0,1,5,0,5,6,2,3,4]);g.computeVertexNormals();add(i?gold:chalk,g);
  }
  if(i){
    for(const s of [2.3,4.95,7.6,10.25,runIn+2.5,runIn+5.4])arrow(s);
    for(const [s,text] of [[runIn,"↑ 가속"],[lead,"LOOP →"]] as const){
      const f=at(path,s);
      beam(point(f,1.92,-f.p.y-group.position.y),point(f,1.92,1.15),.09);
      label(f,text,1.14,1.7,.48,1.92);
    }
    for(const side of [-1,1])beam(point(at(path,runIn-.12),side*.64,.03),point(at(path,runIn+.4),0,.03),.06,gold);
  }else for(let s=2;s<end-1;s+=s<8?3:5.9)arrow(s);
  }
  const frame=mat("#26333e"),back=mat("#384754");
  function casing(x:number,y:number,z:number,w:number,h:number,d:number,m=frame){
    const box=new T.BoxGeometry(w,h,d).translate(x,y,z);
    box.deleteAttribute("uv");add(m,box);
  }
  const center=display.centerX[i];
  for(const dx of display.postOffsets){
    const x=center+dx;
    beam({x,y:-group.position.y,z:display.postZ},{x,y:display.postTop,z:display.postZ},.18,frame);
    casing(x,1.46,0,.38,.23,.25);
  }
  const {width:w,height:h,frame:r,frameDepth:d,y}=display;
  casing(center,y,0,w,h,display.caseDepth,back);
  for(const sign of [-1,1]){
    casing(center,y+sign*(h+r)/2,0,w+2*r,r,d);
    casing(center+sign*(w+r)/2,y,0,r,h,d);
  }
  const c=document.createElement("canvas");c.width=1536;c.height=800;
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const board=new T.Mesh(new T.PlaneGeometry(display.width,display.height),new T.MeshBasicMaterial({map:texture,side:T.FrontSide,toneMapped:false}));
  board.rotation.y=display.yaw;board.position.set(center,y,display.z);
  const rear=new T.Mesh(new T.PlaneGeometry(w,h),board.material);
  rear.position.set(center,y,display.rearZ);group.add(board,rear);
  for(const [material,parts] of batches){
    group.add(new T.Mesh(mergeGeometries(parts),material));
    for(const g of parts)g.dispose();
  }
  let prev="";
  return {board,rear,paint:(b:Journal)=>{
    const lines=[arenas[i].name,i?"주간 기록 · "+STUNT_PRIZE_MODE:"최근 합격자",...b.records.slice(0,3).map((v,n)=>(i?n+1+"위 ":"")+v.name+"  "+(v.ms/1000).toFixed(2)+"초"),b.message||"탭하여 접수 · 1,000원"];
    if(lines.join()===prev)return;prev=lines.join();
    while(lines.length<6)lines.splice(-1,0,"");
    matrix(c,lines);texture.needsUpdate=true;
  }};
}
// Full-size exam yard, outside the village footprint. No scaled-down gates,
// cars or buildings need to be moved to fit the four measured tasks.
function parkBike(parent:T.Group,index=1){
  const bike=new Vehicle(1).root;
  bike.name="시험용 오토바이";bike.position.set(bikes[index].x-parent.position.x*(1-index),.06,bikes[index].z-parent.position.z*(1-index));bike.rotation.y=-1.1;
  parent.add(bike);
}
function buildYard(scene:T.Scene,model=false){
  const yard=new T.Group();
  yard.name="2종 소형 면허시험장";yard.position.set(-350,.06,0);yard.visible=false;scene.add(yard);
  const batches=new Map<string,T.BufferGeometry[]>();
  function add(color:string,g:T.BufferGeometry){
    g.deleteAttribute("uv");const group=batches.get(color)??[];group.push(g);batches.set(color,group);
  }
  function box(c:string,w:number,h:number,d:number,x:number,y:number,z:number){
    add(c,new T.BoxGeometry(w,h,d).translate(x,y,z));
  }
  const frames=practical;
  const bounds=new T.Box3().setFromPoints(frames.map(f=>vec(f.p)));
  const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
  const road="#505860",white="#fbf7e7",yellow="#ffce43",green="#225249",orange="#ff662c";
  box("#957154",size.x+13,1.6,size.z+13,center.x,-.99,center.z);
  box("#a6bd71",size.x+13,.16,size.z+13,center.x,-.09,center.z);
  if(!model){
    parkBike(yard);barrier(yard,yardWall,true);
    box("#366157",2.1,2.4,1.9,-4,1.2,-.9);
    box("#c2e3dd",2.2,.9,2,-4,1.65,-.9);
    for(let i=0;i<7;i++)box(i%2?white:orange,.38,.14,.11,-2.9+i*.38,1,-.85);
  }
  for(let j=0;j<6;j++){
    const z=bounds.min.z-8-j*1.4;
    box("#947655",42,j+.8,1.4,center.x,j/2+.28,z);
    box("#e6c694",42,.18,1.4,center.x,j+.78,z);
    for(let i=-2;i<=2;i++)box("#624936",7,.24,.5,center.x+i*8,j+1,z);
  }
  for(let j=0;j<(model?0:18);j++){
    const hill=new T.SphereGeometry(8,10,7).scale(1,1.45+.62*Math.sin(j),1);
    add(j%2?"#759957":"#658855",hill.translate(center.x-44+j*5,3,bounds.min.z-17));
  }
  if(!model)for(const sign of [-1,1]){
    const x=center.x+sign*(size.x/2+5.5),z=center.z+sign*(size.z/2+5.5);
    box(white,.09,.02,size.z+11,x,0,center.z);box(white,size.x+11,.02,.09,center.x,0,z);
    for(const h of [.46,.92]){
      box("#c6cac6",.08,.08,size.z+12,x+sign*.5,h,center.z);
      box("#c6cac6",size.x+12,.08,.08,center.x,h,z+sign*.5);
    }
    for(let k=0;k<12;k++){
      const x=center.x+sign*(size.x/2+4),z=bounds.min.z+k*5.2;
      box("#86592d",.37,2,.37,x,.8,z);
      for(let n=0;n<3;n++)add(n?"#538341":"#356341",new T.ConeGeometry(1.55-n*.25,3,9).translate(x,2+n,z));
    }
    for(let j=bounds.min.z-6;j<=bounds.max.z+6;j+=3)box(green,.12,1,.12,x+sign*.5,.5,j);
    for(let j=bounds.min.x-6;j<=bounds.max.x+6;j+=3)box(green,.12,1,.12,j,.5,z+sign*.5);
  }
  function strip(color:string,path:Frame[],profile:Section[]){
    const {vertices,indices}=ribbon(path,profile);
    const g=new T.BufferGeometry();g.setIndex(indices);
    g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();add(color,g);
  }
  function sign(text:string,f:Frame,side:number,gate=false){
    const c=document.createElement("canvas");c.width=640;c.height=150;
    const ctx=c.getContext("2d")!;ctx.fillStyle=green;ctx.fillRect(0,0,640,150);
    ctx.fillStyle=white;ctx.font="bold 92px sans-serif";ctx.textAlign="center";ctx.fillText(text,320,107,595);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const o=new T.Mesh(new T.PlaneGeometry(gate?3.65:2.65,gate?.85:.64),new T.MeshBasicMaterial({map,toneMapped:false}));
    const h=gate?3.35:1.45;
    for(const a of gate?[-1.75,1.75]:[side]){
      const p=point(f,a);box(green,.11,h,.11,p.x,h/2,p.z);
    }
    o.position.copy(point(f,side,h)).addScaledVector(vec(f.t),-.08);
    o.quaternion.setFromRotationMatrix(basis(vec(f.r).negate(),f.n,vec(f.t).negate()));yard.add(o);
  }
  for(const task of tasks){
    const {start,end,id,span}=task,w=model?Math.max(span*.8,2.2):span/2;
    const section=[at(frames,start),...frames.filter(f=>f.s>start&&f.s<end),at(frames,end)];
    strip(road,section,[[-Math.max(w+.2,1.3),-.005],[Math.max(w+.2,1.3),-.005]]);
    if(id===3){
      strip("#d7d2c1",section,[[-w,-.065],[-w,0],[w,0],[w,-.065]]);
      for(const edge of [-w,w])strip(yellow,section,[[edge-.06,.012],[edge+.06,.012]]);
    }
    else{
      strip("#444d55",section,[[-w,0],[w,0]]);
      if(model)strip(yellow,section,[[-.065,.01],[.065,.01]]);
      if(model||id===2||id===5){
        for(let s=start;s<end;s+=1.5){
          const a=at(frames,s),b=at(frames,Math.min(end,s+1.5));
          for(const side of [-1,1])strip((s-start)%3?white:"#c65641",[a,b],[[side*w,.015],[side*(w+(model?.46:.19)),.015]].sort((a,b)=>a[0]-b[0]) as Section[]);
        }
      }
      for(const side of [-1,1]){
        const line=side*(w-practicalLine/2);
        strip(id===5?white:yellow,section,[[line-practicalLine/2,.009],[line+practicalLine/2,.009]]);
      }
    }
    if(id>=1&&id<=6)sign(exams[id],section[0],id===4?-3:2.35);
    if(id===3)continue;
    for(let s=start+1.35;s<end-.5;s+=id===4?2.25:3.6){
      const lane=(d:number)=>id===4?.64*Math.sin((d-start)*Math.PI/5.5-Math.PI/2):0;
      const paint=[[-.38,-.09],[0,-.09],[0,-.23],[.39,0],[0,.23],[0,.09],[-.38,.09]];
      const g=new T.BufferGeometry().setFromPoints(paint.map(([d,a])=>vec(point(at(frames,s+d),lane(s+d)+a,.014))));
      g.setIndex([0,1,5,0,5,6,2,3,4]);g.computeVertexNormals();add(model?yellow:white,g);
    }
  }
  if(!model)sign("시험용 오토바이",at(frames,1.8),-3);
  sign("2종 소형 면허시험장",at(frames,4),0,true);
  sign("계단식 관중석",{...frames[0],p:{x:center.x,y:0,z:bounds.min.z-7}},0,true);
  for(const s of coneStations){
    const p=at(frames,s).p;
    box(orange,.4,.05,.4,p.x,.03,p.z);
    add(orange,new T.CylinderGeometry(.032,.185,.71,16).translate(p.x,.4,p.z));
    add(white,new T.CylinderGeometry(.083,.107,.105,16).translate(p.x,.466,p.z));
  }
  for(const s of [1,practicalLength-.5]){
    const f=at(frames,s);
    sign(s===1?"출발선":"도착",f,0,true);
    for(let row=0;row<2;row++)for(let n=0;n<10;n++){
      const start=s+row*.24,x=-1.5+.3*n;
      strip((row+n)%2?white:"#bb4435",[at(frames,start),at(frames,start+.24)],[[x,.023],[x+.3,.023]]);
    }
  }
  for(const [color,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color,roughness:.9}));
    yard.add(mesh);for(const g of parts)g.dispose();
  }
  if(model){
    yard.scale.set(.315,.36,.45);yard.position.set(-100.34,.12,79.8);
    yard.visible=true;yard.name="exam-asphalt-curb-checker";
  }
  return yard;
}

export class Circuit{
  private yard:T.Group;
  private practice=false;
  get stuntRide(){return this.active===1}
  get yardOrigin(){return this.yard.position}
  readonly yardSolids=[...yardWall,bikes[1],{x:-4,z:-.9,w:1.05,d:.95}];
  get examControls(){
    if(!this.official)return;
    const since=this.h.duo()?this.h.veteran():undefined;
    const assist=since?guideAssist((Date.now()-since)/86400000):0;
    return {bike:BIKES[this.style-1],speed:this.speed,boost:veteranBuff(since),guide:{target:guideTarget(this.t,this.x),assist}};
  }
  private showHint(on:boolean){
    this.hint.classList.toggle("race-hint-on",on);
    this.hint.setAttribute("aria-hidden",String(!on));
    this.hint.tabIndex=on?0:-1;
  }
  private get official(){return this.active===0}
  private get route(){return this.active?stunt:practical}

  boards:ReturnType<typeof build>[];
  private hint=document.createElement("button");
  private stars=new T.Group();
  private last=0;
  private active=-1;
  private started=0;
  private t=0;private x=0;private touching=false;private speed=0;private hits=0;
  private recover=0;private duo=false;private style=1;
  private scope:string;
  get stunned(){return this.stars.visible}
  get index(){return this.active}
  get running(){return this.active!==-1}
  constructor(scene:T.Scene,region:string,private h:Hooks,private player:ChibiCharacter){
    this.scope="ajit.circuit."+region+".";
    if(remote.active){this.scope+=remote.id+".";void this.scores()}
    this.yard=buildYard(scene);buildYard(scene,true);
    this.boards=arenas.map((_,i)=>build(scene,i));
    this.hint.id="race-hint";this.showHint(false);document.body.append(this.hint);
    scene.add(this.stars);this.stars.visible=false;
    for(let j=0;j<5;j++){
      const shape=new T.Shape();
      for(let n=0;n<10;n++){const r=n%2?.064:.155,a=n*Math.PI/5;shape[n?"lineTo":"moveTo"](Math.sin(a)*r,Math.cos(a)*r)}
      const star=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:0xffc232,side:T.DoubleSide}));
      star.position.set(.62*Math.sin(j*1.257),0,.62*Math.cos(j*1.257));this.stars.add(star);
    }
    this.poll(new T.Vector3());
  }
  private read(i:number):Journal{return JSON.parse(localStorage.getItem(this.scope+i)??"null")??journal(Date.now())}
  private store(i:number,b:Journal){localStorage.setItem(this.scope+i,JSON.stringify(b));this.boards[i].paint(b)}
  hit(ray:T.Raycaster){
    const i=this.boards.findIndex(v=>ray.intersectObjects([v.board,v.rear],false).length);
    if(i<0)return false;this.show(i);return true;
  }
  show(i:number){
    if(this.running)return;
    if(remote.active)void this.scores();
    const b=this.read(i),d=document.createElement("dialog");d.className="gm-plan";
    d.innerHTML="<h3></h3><p></p><pre></pre><button>닫기</button> <button>1,000원 · 접수 / 예약</button>";
    d.querySelector("h3")!.textContent=arenas[i].name;
    d.querySelector("p")!.textContent=i?"앞으로 가속 · 좌우 균형 유지 · 최단 시간 순 · 일요일 20시 10만원 "+STUNT_PRIZE_MODE:"2종 소형 면허시험장 · 340m / 75초 · "+exams.slice(1).join(" → ")+" · 콘 10개를 번갈아 피하세요. 도착선에서 가속을 놓으세요. 선·콘 접촉 3회 탈락.";
    d.querySelector("pre")!.textContent="대기열  "+(b.queue.map(p=>p.name).join(" → ")||"없음")+"\n"+(i?"주간 순위":"최근 합격자")+"\n"+b.records.map((r,n)=>(i?n+1+"위 ":"")+r.name+" · "+(r.ms/1000).toFixed(2)+"초 "+new Date(r.at).toLocaleString("ko-KR")).join("\n");
    const [close,start]=d.querySelectorAll("button");close.onclick=()=>d.close();
    if(!i){
      const practice=document.createElement("button");
      practice.textContent="마을 연습 · 무료 (면허 미발급)";
      practice.onclick=()=>{d.close();void this.join(0,true)};d.append(practice);
      start.textContent="시험 보기 · "+(this.h.style()?"내 오토바이":"시험용 오토바이")+" · 1,000원";
      const help=document.createElement("button");
      help.textContent="동승 도움 요청";
      help.onclick=()=>{
        d.close();
        const room=document.querySelector<HTMLSelectElement>("#chat-room")!;
        room.selectedIndex=0;room.dispatchEvent(new Event("change"));
        const form=document.querySelector<HTMLFormElement>("#chat-dock-form")!;
        form.querySelector<HTMLInputElement>("#chat-dock-input")!.value="면허시험장에서 베테랑 동승 도움 부탁드려요!";
        form.requestSubmit();
      };
      const view=document.createElement("button");view.textContent="시험장 보기";
      view.onclick=()=>courseOverview(this.yard,this.h.renderer);
      d.append(help,view);
    }
    if(isAdmin()&&(!remote.active||available("raceFree")))start.textContent="운영자 무료 접수";
    if(remote.active&&!available("race")){start.disabled=true;start.textContent="접수 · 서버 업데이트 대기"}
    start.onclick=()=>{d.close();void this.join(i)};
    document.body.append(d);d.onclose=()=>d.remove();d.showModal();
  }
  private pending=false;
  private runId="";
  private stage=0;
  private proof=Promise.resolve();
  private fault="";
  private record(){
    if(!remote.active||this.practice||!this.runId)return;
    const reached=Math.floor(this.t*4/(this.active?length:practicalLength));
    const run_id=this.runId;
    while(this.stage<Math.min(4,reached)){
      const stage=++this.stage;
      this.proof=this.proof.then(async()=>{
        if(!this.fault)await rpc("race_action",{op:"checkpoint",stage,run_id});
      }).catch(e=>{this.fault=e.message});
    }
  }
  private async settle(win:boolean){
    this.pending=true;
    const run_id=this.runId;
    this.h.token("");
    try{
      await this.proof;
      const result=win&&!this.fault?{op:"finish",hits:this.hits}:{op:"cancel"};
      const row=await rpc("race_action",{...result,run_id});
      if(this.fault)this.h.tell(this.fault);
      else if(win){
        window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
        this.h.tell(row.message);await this.scores();
      }
    }catch(e){this.h.tell((e as Error).message)}
    finally{this.pending=false;this.runId=""}
  }
  private async scores(){
    for(const i of [0,1]){
      const query=i?db.from("stunt_scores").select("*").order("elapsed_ms"):db.from("license_passes").select("*").order("passed_at",{ascending:false});
      if(i)query.gte("created_at",new Date(journal(Date.now()).deadline-604800000).toISOString());
      const {data}=await query.limit(100);
      if(!data)continue;
      const b=this.read(i),seen=new Set<string>();
      b.records=data.filter(v=>!i||(!seen.has(v.user_id)&&seen.add(v.user_id))).slice(0,10)
        .map(v=>({id:v.user_id,name:v.nickname,at:Date.parse(v.created_at??v.passed_at),ms:v.elapsed_ms}));
      this.store(i,b);
    }
  }
  private async join(i:number,practice=false){
    if(this.running||this.pending||!this.h.allowed())return;
    const b=this.read(i),now=Date.now(),id=this.h.id;
    tick(b,now,!!i);
    const vehicle=courseVehicle(!!i,this.h.style(),!remote.active);
    if(!vehicle.loan&&!vehicle.sku)return this.h.tell("오토바이를 장착하세요.");
    if(!practice){
      if(remote.active&&!available("race"))return this.h.tell(unavailable);
      if(remote.active){
        if(b.active)return;
        this.pending=true;
        try{
          const args={guest_id:i?this.h.guest():null,bike:i?vehicle.sku:null};
          if(isAdmin()&&!available("raceFree")&&!confirmChoice("현재 서버는 운영자 무료 접수를 지원하지 않아요. 1,000원을 내고 참가할까요?"))return;
          const session=isAdmin()&&available("raceFree")?await rpc("admin_race",args):await rpc("race_action",{op:"start",...args});
          this.runId=session.token;this.stage=0;this.fault="";this.proof=Promise.resolve();
          if(i)this.h.token(this.runId);
          window.dispatchEvent(new Event("ajit:sync"));
        }catch(e){return this.h.tell((e as Error).message)}
        finally{this.pending=false}
        b.queue=[{id,name:this.h.name()}];
      }
      if(!b.queue.some(q=>q.id===id)){
        if(!isAdmin()&&!this.h.pay(-ENTRY_FEE))return this.h.tell("접수비 1,000원이 필요해요.");
        b.queue.push({id,name:this.h.name()});tick(b,now,!!i);
      }
      if(b.active||b.queue[0].id!==id){this.store(i,b);return this.h.tell("예약 완료 · 순서가 되면 알려 드려요.")}
      b.queue.shift();b.active=id;b.turn=0;b.expires=now+raceTime(!!i)+5000;this.store(i,b);
    }
    this.practice=practice;this.active=i;this.yard.visible=this.official;this.started=Date.now();this.style=vehicle.style;
    this.duo=!!i&&this.h.duo();this.t=this.speed=this.x=this.hits=this.recover=0;this.touching=false;
    this.h.enter(this.style);this.showHint(true);this.player.root.visible=!i;
    this.hint.textContent=raceTime(!!i)/1000+"초 · 기권";
    if(i)orient(this.player.root,this.route[0]);
    else{
      // Quaternion -> XYZ Euler at a half-turn reports yaw 0 with X/Z flips.
      // driveBike consumes the actual heading in rotation.y.
      const t=practical[0].t;
      this.player.root.rotation.set(0,Math.atan2(t.x,t.z),0);
    }
    this.hint.onclick=()=>this.end(false,"기권");
  }
  poll(p:T.Vector3){
    const now=Date.now();if(this.running||now-this.last<350)return;
    this.last=now;let shown=false;
    for(const [i,a] of arenas.entries()){
      const b=this.read(i),prev=JSON.stringify(b);tick(b,now,!!i);
      if(!remote.active&&b.prize[this.h.id]){const prize=b.prize[this.h.id];delete b.prize[this.h.id];this.h.pay(prize);this.h.tell("주간 상금 "+prize.toLocaleString()+"원")}
      if(prev!==JSON.stringify(b))this.store(i,b);else this.boards[i].paint(b);
      const turn=b.turn&&b.queue[0]?.id===this.h.id;
      if(turn||!shown&&Math.hypot(p.x-a.x,p.z-a.z)<11){
        shown=true;this.hint.textContent=turn?a.name+" · 입장 "+Math.ceil((b.turn-now)/1000)+"초":a.name+" · 접수";
        this.hint.onclick=()=>turn?this.join(i):this.show(i);
      }
    }
    this.showHint(shown);
  }
  private end(win:boolean,reason:string){
    const i=this.active;if(i<0)return;
    const b=this.read(i),at=Date.now();
    if(!this.practice&&b.active===this.h.id){
      b.active="";tick(b,at,!!i);
      if(remote.active){
        void this.settle(win);
        if(win)reason="완주 확인 중";
      }else if(win){
        const prize=finish(b,{id:this.h.id,name:this.h.name(),ms:at-this.started,at},i?BIKES[this.style-1]:undefined,Number(this.duo&&this.h.duo()));
        if(prize){this.h.pay(prize);reason=b.message}
        if(!i)this.h.license();
      }
      this.store(i,b);
    }
    this.yard.visible=false;this.stars.visible=false;this.active=-1;this.player.root.visible=true;this.style=1;this.showHint(false);
    this.player.root.quaternion.identity();this.h.exit(arenas[i].x,93);this.h.tell(reason);
  }
  update(p:T.Vector3,input:InputFrame,dt:number,examSpeed=0){
    const i=this.active,now=Date.now(),ms=now-this.started;
    const gas=-input.moveZ,bike=BIKES[this.style-1];
    this.duo&&=this.h.duo();
    this.hint.textContent=this.recover?"추락 · 회복 중":(i?Math.floor(100*this.t/length)+"%":(this.official?exams[taskAt(this.t).id]+" · ":"")+this.hits+"/3회")+" · "+Math.ceil((raceTime(!!i)-ms)/1000)+"초 · 기권";
    if(failed(this.hits,ms,!!i)){this.end(false,"시간 초과");return 0}
    if(this.recover){
      p.y=Math.max(.04,p.y-10*dt);p.x-=Math.sign(this.x)*dt;
      this.player.root.quaternion.identity();
      if(p.y<=.04){this.stars.visible=true;this.stars.position.copy(p).y+=2.4;this.stars.rotation.y=now*.007;
        if(now>=this.recover)this.end(false,"추락 · 다음에 다시 도전하세요")}
      return 0;
    }
    if(i){
      this.speed=advance(this.t,this.speed,bike,gas,dt);this.t=Math.max(0,this.t+this.speed*dt);
      if(!this.t)this.speed=Math.max(0,this.speed);
      this.x+=input.moveX*dt*4;
    }else{
      const {boost,guide}=this.examControls!;
      if(guide.assist)this.hint.textContent+=" · 동승 +"+Math.round(boost*100)+"% · 가이드";
      const next=examContact(this.t,p.x-this.yard.position.x,p.z-this.yard.position.z,this.touching);
      this.t=next.s;this.x=next.x;this.speed=examSpeed*(next.hit?.5:1);this.touching=next.contact;
      if(next.hit){
        this.hits++;
        this.h.tell(next.obstacle?"콘 접촉 또는 진로 미전환":"검지선 접촉");
        this.hint.animate([{background:"#c66445"},{background:""}],300);
      }
    }
    this.record();
    const f=at(this.route,this.t);
    p.copy(point(f,this.x)).add(this.official?this.yard.position:this.boards[i].board.parent!.position);
    if(i)orient(this.player.root,f);
    if(i&&fell(this.x)){this.recover=now+1800+p.y*100;this.player.mount(undefined);return 0}
    if(this.hits>=3)this.end(false,"경계선 3회 · 탈락");
    else if(this.official&&this.t>=practicalLength&&this.speed>.15)this.hint.textContent="가속을 놓아 급정거하세요 · "+Math.ceil((75000-ms)/1000)+"초";
    else if(this.t>=(i?length:this.official?practicalLength:examLength))this.end(true,i?"88열차 완주!":this.practice?"연습 완주!":"오토바이 면허 합격!");
    return Math.abs(this.speed)*dt;
  }
  camera(c:T.PerspectiveCamera,p:T.Vector3){
    const f=at(this.route,this.t);
    c.position.copy(p).addScaledVector(vec(f.n),1.25).addScaledVector(vec(f.t),.1);
    c.up.copy(vec(f.n));c.lookAt(c.position.clone().add(vec(f.t)));c.updateMatrixWorld();
  }
}
