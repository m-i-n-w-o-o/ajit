import {arenas} from "./circuit";
import {confirmChoice} from "./input";
import {liveBus,remote,rpc} from "./online";
import {ChibiCharacter} from "./character";
import type {Person} from "./market";
import type {Scene} from "three";

type Presence={examLobby?:boolean;style?:number;sitting?:boolean;motor:boolean;passenger:string;person:Person;x:number;y:number;z:number;yaw:number};
export class Neighbours {
  private bus?:Pick<BroadcastChannel,'postMessage'>;
  private peers=new Map<string,{doll:ChibiCharacter;person:Person;last:number}>();
  push?:(x:number,z:number)=>void;
  shove(to:string,x:number,z:number){this.bus?.postMessage({to,action:"push",x,z})}
  run="";
  private requested="";
  private riding?:{run_id:string;driver:string};
  private confirmed=0;
  private confirming=false;
  private examLobby=false;
  private waiting=new Set<string>();
  passenger="";
  driver="";
  private riders=new Map<string,string>();
  private sent=-Infinity;
  constructor(region:string,scene:Scene,private me:string,private player:ChibiCharacter){
    const receive=(data:any)=>{
      if(data.to===this.me&&data.action==="board"&&(this.player.motor||this.examLobby)&&!this.passenger){
        const guest=this.peers.get(data.from);
        if(guest&&(this.player.motor||this.waiting.has(data.from))&&confirmChoice(guest.person.name+"님을 뒷자리에 태울까요?"))this.passenger=data.from;
      }
      if(data.to===this.me&&data.action==="exit"&&this.passenger===data.from)this.passenger="";
      if(data.to===this.me&&data.action==="push")this.push?.(data.x,data.z);
      if(data.hidden===true){
        this.peers.get(data.from)?.doll.root.removeFromParent();this.peers.delete(data.from);this.riders.delete(data.from);
        if(this.driver===data.from)this.exit();
        if(this.passenger===data.from)this.passenger="";
        return;
      }
      if(!data.person)return;
      const {person,x,y,z,yaw}=data;
      if(person.id===this.me||!person.id.startsWith("ajit.phase1.fam.")||![x,y,z,yaw].every(Number.isFinite))return;
      let other=this.peers.get(person.id);
      if(!other){
        const doll=new ChibiCharacter(person.gender,false);
        doll.root.userData.peer=person.id;scene.add(doll.root);
        other={doll,person,last:0};this.peers.set(person.id,other);
      }
      other.last=performance.now();other.person=person;
      other.doll.root.position.set(x,y,z);other.doll.root.rotation.set(Number.isFinite(data.pitch)?data.pitch:0,yaw,0);
      other.doll.planning=!!data.isBuilding;other.doll.wear(person.gear);
      const style=data.motor?data.style??1:undefined;
      if(other.doll.style!==style)other.doll.mount(style);
      other.doll.setSeated(!!data.sitting);
      if(data.examLobby)this.waiting.add(person.id);else this.waiting.delete(person.id);
      this.riders.set(person.id,data.motor||data.examLobby?data.passenger:"");
      if(data.passenger===this.me&&data.motor&&!this.player.motor&&(!remote.active||this.requested===person.id)){
        this.driver=person.id;
        if(remote.active&&typeof data.run==="string"&&data.run.length===36&&!this.confirming&&(this.riding?.run_id!==data.run||performance.now()-this.confirmed>450)){
          const ride={run_id:data.run,driver:person.id.slice("ajit.phase1.fam.".length)};
          this.riding=ride;this.confirmed=performance.now();this.confirming=true;
          void rpc("race_action",{op:"ride",...ride}).catch(()=>{this.confirmed=performance.now()}).finally(()=>this.confirming=false);
        }
      }
      else if(this.driver===person.id){this.riding=undefined;this.requested="";this.driver="";this.player.endRide()}
    };
    if(remote.active)this.bus=liveBus(receive);
    else if(typeof BroadcastChannel!=="undefined"){
      const bus=new BroadcastChannel("ajit.presence."+region);bus.onmessage=({data})=>receive(data);this.bus=bus;
    }
  }
  visibility(){
    this.sent=-Infinity;
    if(remote.admin&&remote.hidden){this.exit();this.bus?.postMessage({hidden:true,from:this.me})}
  }
  get driverDoll(){return this.peers.get(this.driver)?.doll}
  canBoard(id:string){return !!this.peers.has(id)&&(this.peers.get(id)?.doll.motor||this.examLobby&&this.waiting.has(id))&&!this.riders.get(id)}
  board(to:string){this.requested=to;this.bus?.postMessage({action:"board",to,from:this.me})}
  exit(){
    if(this.riding)void rpc("race_action",{op:"leave",...this.riding}).catch(()=>{});
    this.riding=undefined;this.requested="";
    if(this.driver)this.bus?.postMessage({action:"exit",to:this.driver,from:this.me});
    this.driver="";this.passenger="";this.player.endRide();
  }
  seat(){
    for(const [id,rider] of this.riders){
      const driver=this.peers.get(id)?.doll;
      if(driver?.motor&&rider)this.peers.get(rider)?.doll.sitBehind(driver);
    }
    if(this.player.motor)this.peers.get(this.passenger)?.doll.sitBehind(this.player);
    if(this.driverDoll)this.player.sitBehind(this.driverDoll);
  }
  get roots(){return Array.from(this.peers.values(),p=>p.doll.root)}
  get people(){return Array.from(this.peers.values(),p=>p.person)}
  update(now:number,dt:number,person:()=>Person,pose:{x:number;y:number;z:number;yaw:number},indoors:boolean){
    // A learner cannot mount a motorbike on the street. Reserve the rear
    // seat in the exam lobby and attach the passenger only after mounting.
    this.examLobby=!indoors&&!this.player.motor&&Math.hypot(pose.x-arenas[0].x,pose.z-arenas[0].z)<11;
    if(!this.player.motor&&(!this.examLobby||!this.waiting.has(this.passenger)))this.passenger="";
    if(!indoors&&!(remote.admin&&remote.hidden)&&now-this.sent>(this.player.motor?115:remote.active?185:500)){
      this.sent=now;this.bus?.postMessage({examLobby:this.examLobby,run:this.run,person:person(),motor:this.player.motor,style:this.player.style,sitting:this.player.getAction()==="sit",passenger:this.passenger,...pose});
    }
    for(const [id,p] of this.peers){
      if(now-p.last>4000){p.doll.root.removeFromParent();this.peers.delete(id);this.waiting.delete(id);this.riders.delete(id);if(this.passenger===id)this.passenger="";if(this.driver===id)this.exit()}
      else p.doll.update(dt,now,0,true);
    }
  }
}
