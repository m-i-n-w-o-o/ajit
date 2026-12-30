import {license,stunt,at,point,ribbon,guard,stripe,deck,surface,trestles,steer,examLength,runIn,lead,half,thickness,type V,type Frame,type Section} from "./tracks";
import {db,remote,rpc} from "./online";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import {BIKES} from "./bikes";
import {advance,arenas,ENTRY_FEE,failed,fell,finish,journal,length,STUNT_PRIZE_MODE,tick,width,type Journal} from "./circuit";
import type {ChibiCharacter} from "./character";
import type {InputFrame} from "./input";

type Hooks={id:string;name:()=>string;pay:(delta:number)=>boolean;license:()=>void;style:()=>number;duo:()=>boolean;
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
  if(!i)strip(post,[[-half-.07,-.018],[half+.07,-.018]]);
  strip(asphalt,i?deck:surface);
  for(const side of [-1,1])strip(paint,i?guard(side):stripe(side));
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
  gate(i?1.2:end*.01,"START");gate(end,"FINISH");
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
  for(const s of [-1,1])beam({x:-5+2*s,y:-group.position.y,z:0},{x:-5+2*s,y:4,z:0},.15);
  const c=document.createElement("canvas");c.width=768;c.height=400;
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(6.4,3.33),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));
  board.position.set(-5,3.3,0);group.add(board);
  for(const [material,parts] of batches){
    group.add(new T.Mesh(mergeGeometries(parts),material));
    for(const g of parts)g.dispose();
  }
  let prev="";
  return {board,paint:(b:Journal)=>{
    const lines=[arenas[i].name,i?"주간 기록 · "+STUNT_PRIZE_MODE:"최근 합격자",...b.records.slice(0,3).map((v,n)=>(i?n+1+"위 ":"")+v.name+"  "+(v.ms/1000).toFixed(2)+"초"),b.message||"탭하여 접수 · 1,000원"];
    if(lines.join()===prev)return;prev=lines.join();
    const ctx=c.getContext("2d")!;ctx.fillStyle="#243e39";ctx.fillRect(0,0,c.width,c.height);
    lines.forEach((v,n)=>{ctx.fillStyle=n?"#fef5cc":"#b9edc5";ctx.font="bold "+(n?41:50)+"px sans-serif";ctx.fillText(v,32,62+61*n,710)});texture.needsUpdate=true;
  }};
}
export class Circuit{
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
    this.boards=arenas.map((_,i)=>build(scene,i));
    this.hint.id="race-hint";this.hint.hidden=true;document.body.append(this.hint);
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
    const i=this.boards.findIndex(v=>ray.intersectObject(v.board).length);
    if(i<0)return false;this.show(i);return true;
  }
  show(i:number){
    if(this.running)return;
    if(remote.active)void this.scores();
    const b=this.read(i),d=document.createElement("dialog");d.className="gm-plan";
    d.innerHTML="<h3></h3><p></p><pre></pre><button>닫기</button> <button>1,000원 · 접수 / 예약</button>";
    d.querySelector("h3")!.textContent=arenas[i].name;
    d.querySelector("p")!.textContent=i?"앞으로 가속 · 좌우 균형 유지 · 최단 시간 순 · 일요일 20시 10만원 "+STUNT_PRIZE_MODE:"START에서 가속해 화살표를 따라 FINISH를 통과하세요. 경계선 3회 접촉 또는 60초 경과 시 탈락합니다.";
    d.querySelector("pre")!.textContent="대기열  "+(b.queue.map(p=>p.name).join(" → ")||"없음")+"\n"+(i?"주간 순위":"최근 합격자")+"\n"+b.records.map((r,n)=>(i?n+1+"위 ":"")+r.name+" · "+(r.ms/1000).toFixed(2)+"초 "+new Date(r.at).toLocaleString("ko-KR")).join("\n");
    const [close,start]=d.querySelectorAll("button");close.onclick=()=>d.close();
    start.onclick=()=>{d.close();this.join(i)};
    document.body.append(d);d.onclose=()=>d.remove();d.showModal();
  }
  private pending=false;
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
  private async join(i:number){
    if(this.running||!this.h.allowed())return;
    const b=this.read(i),now=Date.now(),id=this.h.id;
    tick(b,now,!!i);
    if(i&&!this.h.style())return this.h.tell("오토바이를 장착하세요.");
    if(remote.active){
      if(this.pending||b.active)return;
      this.pending=true;
      try{
        await rpc("race_action",{op:"start",bike:i?["","i:54","i:393","i:394","i:395"][this.h.style()]:null});
        window.dispatchEvent(new Event("ajit:sync"));
      }catch(e){return this.h.tell((e as Error).message)}
      finally{this.pending=false}
      b.queue=[{id,name:this.h.name()}];
    }
    if(!b.queue.some(q=>q.id===id)){
      if(!this.h.pay(-ENTRY_FEE))return this.h.tell("접수비 1,000원이 필요해요.");
      b.queue.push({id,name:this.h.name()});tick(b,now,!!i);
    }
    if(b.active||b.queue[0].id!==id){this.store(i,b);return this.h.tell("예약 완료 · 순서가 되면 알려 드려요.")}
    b.queue.shift();b.active=id;b.turn=0;b.expires=now+65000;this.store(i,b);
    this.active=i;this.started=now;this.style=i?this.h.style():1;
    this.duo=this.h.duo();this.t=this.speed=this.x=this.hits=this.recover=0;this.touching=false;
    this.h.enter(this.style);this.hint.hidden=false;
    this.hint.textContent="60초 · 기권";orient(this.player.root,(i?stunt:license)[0]);
    this.hint.onclick=()=>this.end(false,"기권");
  }
  poll(p:T.Vector3){
    const now=Date.now();if(this.running||now-this.last<350)return;
    this.last=now;this.hint.hidden=true;
    for(const [i,a] of arenas.entries()){
      const b=this.read(i),prev=JSON.stringify(b);tick(b,now,!!i);
      if(!remote.active&&b.prize[this.h.id]){const prize=b.prize[this.h.id];delete b.prize[this.h.id];this.h.pay(prize);this.h.tell("주간 상금 "+prize.toLocaleString()+"원")}
      if(prev!==JSON.stringify(b))this.store(i,b);else this.boards[i].paint(b);
      const turn=b.turn&&b.queue[0]?.id===this.h.id;
      if(turn||this.hint.hidden&&Math.hypot(p.x-a.x,p.z-a.z)<11){
        this.hint.hidden=false;this.hint.textContent=turn?a.name+" · 입장 "+Math.ceil((b.turn-now)/1000)+"초":a.name+" · 접수";
        this.hint.onclick=()=>turn?this.join(i):this.show(i);
      }
    }
  }
  private end(win:boolean,reason:string){
    const i=this.active;if(i<0)return;
    const b=this.read(i),at=Date.now();
    if(b.active===this.h.id){
      b.active="";tick(b,at,!!i);
      if(remote.active){
        void rpc("race_action",{op:win?"finish":"cancel",duo:this.duo&&this.h.duo()}).then(()=>{
          if(win&&!i)this.h.license();
          window.dispatchEvent(new Event("ajit:sync"));return this.scores();
        }).catch(e=>this.h.tell(e.message));
      }else if(win){
        const prize=finish(b,{id:this.h.id,name:this.h.name(),ms:at-this.started,at},i?BIKES[this.style-1]:undefined,Number(this.duo&&this.h.duo()));
        if(prize){this.h.pay(prize);reason=b.message}
        if(!i)this.h.license();
      }
      this.store(i,b);
    }
    this.stars.visible=false;this.active=-1;this.hint.hidden=true;
    this.player.root.quaternion.identity();this.h.exit(arenas[i].x,93);this.h.tell(reason);
  }
  update(p:T.Vector3,input:InputFrame,dt:number){
    const i=this.active,now=Date.now(),ms=now-this.started;
    const gas=-input.moveZ,bike=BIKES[this.style-1];
    this.duo&&=this.h.duo();
    this.hint.textContent=this.recover?"추락 · 회복 중":(i?Math.floor(100*this.t/length)+"%":this.hits+"/3회")+" · "+Math.ceil((60000-ms)/1000)+"초 · 기권";
    if(failed(this.hits,ms)){this.end(false,"시간 초과");return 0}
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
      const v=T.MathUtils.clamp(this.speed+dt*(gas?gas*5:-this.speed*6),-2.5,6);
      const next=steer(this.x,this.touching,v,input.moveX,dt);
      this.t=Math.max(0,this.t+next.ds);this.x=next.x;this.speed=next.speed;this.touching=next.contact;
      if(next.hit){
        this.hits++;this.hint.textContent=this.hits+"/3회 · 경계선 접촉";
        this.hint.animate([{transform:"translateX(-5px)",background:"#c66445"},{transform:"translateX(5px)"},{transform:"translateX(0)"}],300);
      }
    }
    const f=at(i?stunt:license,this.t);
    p.copy(point(f,this.x)).add(this.boards[i].board.parent!.position);
    orient(this.player.root,f);
    if(i&&fell(this.x)){this.recover=now+1800+p.y*100;this.player.mount(undefined);return 0}
    if(this.hits>=3)this.end(false,"경계선 3회 · 탈락");
    else if(this.t>=(i?length:examLength))this.end(true,i?"88열차 완주!":"오토바이 면허 합격!");
    return Math.abs(this.speed)*dt;
  }
  camera(c:T.PerspectiveCamera,p:T.Vector3){
    const f=at(this.active?stunt:license,this.t);
    const eye=this.active?new T.Vector3(14,5,5):new T.Vector3(0,7,0).addScaledVector(vec(f.t),-4);
    c.position.copy(p).add(eye);
    const z=eye.normalize(),x=new T.Vector3(z.z,0,-z.x).normalize();
    c.quaternion.setFromRotationMatrix(basis(x,z.clone().cross(x),z));c.updateMatrixWorld();
  }
}
