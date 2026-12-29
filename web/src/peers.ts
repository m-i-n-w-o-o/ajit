import {ChibiCharacter} from "./character";
import type {Person} from "./market";
import type {Scene} from "three";

type Presence={person:Person;x:number;y:number;z:number;yaw:number};
export class Neighbours {
  private bus?:BroadcastChannel;
  private peers=new Map<string,{doll:ChibiCharacter;person:Person;last:number}>();
  private sent=-Infinity;
  constructor(region:string,scene:Scene,me:string){
    if(typeof BroadcastChannel==="undefined")return;
    this.bus=new BroadcastChannel("ajit.presence."+region);
    this.bus.onmessage=({data}:{data:Presence})=>{
      const {person,x,y,z,yaw}=data;
      if(person.id===me||!person.id.startsWith("ajit.phase1.fam.")||![x,y,z,yaw].every(Number.isFinite))return;
      let other=this.peers.get(person.id);
      if(!other){
        const doll=new ChibiCharacter(person.gender,false);
        doll.root.userData.peer=person.id;scene.add(doll.root);
        other={doll,person,last:0};this.peers.set(person.id,other);
      }
      other.last=performance.now();other.person=person;
      other.doll.root.position.set(x,y,z);other.doll.root.rotation.y=yaw;
      other.doll.wear(person.gear);
    };
  }
  get roots(){return Array.from(this.peers.values(),p=>p.doll.root)}
  get people(){return Array.from(this.peers.values(),p=>p.person)}
  update(now:number,dt:number,person:()=>Person,pose:{x:number;y:number;z:number;yaw:number},indoors:boolean){
    if(!indoors&&now-this.sent>500){
      this.sent=now;this.bus?.postMessage({person:person(),...pose});
    }
    for(const [id,p] of this.peers){
      if(now-p.last>4000){p.doll.root.removeFromParent();this.peers.delete(id)}
      else p.doll.update(dt,now,0,true);
    }
  }
}
