import {db,remote,rpc} from "./online";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import {BIKES} from "./bikes";
import {advance,arenas,course,ENTRY_FEE,failed,fell,finish,journal,length,loop,STUNT_PRIZE_MODE,tick,width,type Journal} from "./circuit";
import type {ChibiCharacter} from "./character";
import type {InputFrame} from "./input";

type Hooks={id:string;name:()=>string;pay:(delta:number)=>boolean;license:()=>void;style:()=>number;duo:()=>boolean;
  enter:(style:number)=>void;exit:(x:number,z:number)=>void;tell:(message:string)=>void;allowed:()=>boolean};

function build(scene:T.Scene,i:number){
  const {x,z}=arenas[i],group=new T.Group();group.position.set(x,.06,z);scene.add(group);
  const path=i?Array.from({length:161},(_,j)=>{const p=loop(length*j/160);return new T.Vector3(0,p.y,p.z)}):course.map(([x,d])=>new T.Vector3(x,0,-d));
  const mat=(color:string)=>new T.MeshStandardMaterial({color,roughness:.8,side:T.DoubleSide});
  const asphalt=mat("#535e68"),paint=mat(i?"#f39546":"#ffed99"),post=mat("#355552");
  function bar(w:number,h:number,d:number,m:T.Material,p:T.Vector3){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.copy(p);group.add(o);return o
  }
  // Shared mitres keep the test lane continuous at each bend.
  if(!i){
    const edges=path.map((p,n)=>{
      const normal=(k:number)=>path[k+1].clone().sub(path[k]).normalize().cross(new T.Vector3(0,1,0));
      const a=normal(Math.max(0,n-1)),b=normal(Math.min(n,path.length-2));
      const side=a.clone().add(b).multiplyScalar(.92/(1+a.dot(b)));
      return [p.clone().sub(side),p.clone().add(side)];
    });
    for(let n=1;n<edges.length;n++){
      const points=[...edges[n-1],...edges[n]];
      const road=new T.BufferGeometry().setFromPoints(points);
      road.setIndex([0,1,2,1,3,2]);road.computeVertexNormals();
      group.add(new T.Mesh(road,asphalt));
      for(const j of [0,1]){
        const a=points[j],b=points[j+2],mid=a.clone().lerp(b,.5);mid.y=.035;
        const line=bar(.10,.07,a.distanceTo(b),paint,mid);line.lookAt(b.x,mid.y,b.z);
      }
    }
  }
  for(let n=1;i&&n<path.length;n++){
    const a=path[n-1],b=path[n],mid=a.clone().lerp(b,.5),v=b.clone().sub(a),size=v.length();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),v.normalize());
    if(i)q.setFromAxisAngle(new T.Vector3(1,0,0),loop(length*(n-.5)/160).pitch);
    const half=i?width/2:.92;
    const place=(dx:number,dy:number)=>new T.Vector3(dx,dy,0).applyQuaternion(q).add(mid);
    bar(half*2,.12,size+.003,asphalt,place(0,-.06)).quaternion.copy(q);
    for(const s of [-1,1])bar(.1,.08,size+.004,paint,place(s*half,.03)).quaternion.copy(q);
  }
  for(const s of [-1,1])bar(.15,4,.15,post,new T.Vector3(-5+2*s,2,0));
  const c=document.createElement("canvas");c.width=768;c.height=400;
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(6.4,3.33),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));
  board.position.set(-5,3.3,0);group.add(board);
  if(i)for(const s of [-1,1]){
    const rail=new T.Mesh(new T.TorusGeometry(5.16,.12,6,64),paint);
    rail.rotation.y=Math.PI/2;rail.position.set(s*1.02,5,-14);group.add(rail);
    bar(.18,5,.18,post,new T.Vector3(s*1.02,2.5,-14));
  }
  // Batch the two rails and road so segment count doesn't determine draw calls.
  for(const material of [asphalt,paint,post]){
    const parts=group.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&o.material===material);
    const merged=mergeGeometries(parts.map(o=>{o.updateMatrix();return o.geometry.applyMatrix4(o.matrix)}));
    for(const o of parts){group.remove(o);o.geometry.dispose()}
    group.add(new T.Mesh(merged,material));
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
  private t=0;private x=0;private yaw=0;private speed=0;private hits=0;private mark=1;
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
    d.querySelector("p")!.textContent=i?"앞으로 가속 · 좌우 균형 유지 · 최단 시간 순 · 일요일 20시 10만원 "+STUNT_PRIZE_MODE:"60초 안에 노란 선을 따라 운전하세요. 경계선 3회 접촉 시 탈락합니다.";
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
    this.duo=this.h.duo();this.t=this.speed=this.x=this.hits=this.yaw=this.recover=0;this.mark=1;
    this.h.enter(this.style);this.hint.hidden=false;
    this.hint.textContent="60초 · 기권";this.player.root.rotation.set(0,Math.PI,0);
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
    this.player.root.rotation.set(0,0,0);this.h.exit(arenas[i].x,93);this.h.tell(reason);
  }
  update(p:T.Vector3,input:InputFrame,dt:number){
    const i=this.active,now=Date.now(),ms=now-this.started,a=arenas[i];
    const gas=-input.moveZ,bike=BIKES[this.style-1];
    this.duo&&=this.h.duo();
    this.hint.textContent=this.recover?"추락 · 회복 중":(i?Math.floor(100*this.t/length)+"%":this.hits+"/3회")+" · "+Math.ceil((60000-ms)/1000)+"초 · 기권";
    if(failed(this.hits,ms)){this.end(false,"시간 초과");return 0}
    if(this.recover){
      p.y=Math.max(.04,p.y-10*dt);p.x+=Math.sign(this.x)*dt;
      this.player.root.rotation.set(0,Math.PI,0);
      if(p.y<=.04){this.stars.visible=true;this.stars.position.copy(p).y+=2.4;this.stars.rotation.y=now*.007;
        if(now>=this.recover)this.end(false,"추락 · 다음에 다시 도전하세요")}
      return 0;
    }
    if(i){
      this.speed=advance(this.t,this.speed,bike,gas,dt);this.t=Math.max(0,this.t+this.speed*dt);
      if(!this.t)this.speed=Math.max(0,this.speed);
      this.x+=input.moveX*dt*4;
      const pose=loop(this.t);
      p.set(a.x+this.x,.06+pose.y,a.z+pose.z);
      this.player.root.rotation.set(pose.pitch,Math.PI,0,"XYZ");
      if(fell(this.x)){this.recover=now+1800+p.y*100;this.player.mount(undefined);return 0}
      if(this.t>=length)this.end(true,"88열차 완주!");
    }else{
      this.speed=T.MathUtils.clamp(this.speed+dt*(gas?gas*5:-this.speed*6),-2.5,6);
      this.yaw+=input.moveX*dt*2.7;
      p.x+=Math.sin(this.yaw)*this.speed*dt;p.z-=Math.cos(this.yaw)*this.speed*dt;
      this.player.root.rotation.y=Math.PI-this.yaw;
      const [x,z]=course[this.mark],prev=course[this.mark-1];
      const target=new T.Vector3(a.x+x,.06,a.z-z),from=new T.Vector3(a.x+prev[0],.06,a.z-prev[1]);
      const closest=new T.Line3(from,target).closestPointToPoint(p,true,new T.Vector3());
      if(p.distanceTo(closest)>.65){
        p.copy(closest);this.speed=0;this.yaw=Math.atan2(x-prev[0],z-prev[1]);
        if(++this.hits>=3)this.end(false,"경계선 3회 · 탈락");return 0;
      }
      if(p.distanceTo(target)<.54&&++this.mark===course.length)this.end(true,"오토바이 면허 합격!");
    }
    return Math.abs(this.speed)*dt;
  }
  camera(c:T.PerspectiveCamera,p:T.Vector3){
    c.position.copy(p).add(this.active?new T.Vector3(10,4,4):new T.Vector3(0,7,4));
    c.lookAt(p);c.updateMatrixWorld();
  }
}
