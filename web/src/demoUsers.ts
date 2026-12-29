import * as T from "three";
import {ChibiCharacter} from "./character";
import type {Person} from "./market";
import {sets,samples,wardrobe} from "./wardrobe";
import type {AjitWorld} from "./world";

export const TEMP_DEMO_USERS=import.meta.env.VITE_AJIT_MODE!=="server";

// Local scenery only. No inventory, plot claims or persistent player records.
export class DemoUsers {
  private last=-Infinity;
  enabled=true;
  passenger="";
  get rider(){return this.actors.find(a=>a.person.id===this.passenger)?.doll}
  get people(){return this.enabled?this.actors.map(a=>a.person):[]}
  get roots(){return this.enabled?this.actors.filter(a=>a.doll.root.visible).map(a=>a.doll.root):[]}
  private actors=Array.from({length:10},(_,i)=>{
    const role=i<4?"miner":i<7?"shopper":"builder";
    const doll=new ChibiCharacter(i%2?"female":"male",false);
    doll.root.name="demo-"+role;
    const gear=wardrobe();
    gear.owned=sets[i].ids.filter(id=>role==="miner"||samples[id].slot!==2);
    gear.equipped.fill(false);
    for(const id of gear.owned){const slot=samples[id].slot;gear.selected[slot]=id;gear.equipped[slot]=true}
    const person:Person={id:"bot:"+i,name:["도담","보리","나래","누리","구름","하늘","단비","솔잎","봄비","모래"][i],level:4+i*2,gender:i%2?"female":"male",family:role==="builder"?"새싹 공방":"",gear};
    doll.root.userData.peer=person.id;
    void doll.ready.then(()=>doll.wear(gear));
    return {doll,role,person,beat:-1,anchor:new T.Vector3(),site:"",yaw:0};
  });
  private walls=Array.from({length:3},()=>new T.InstancedMesh(
    new T.BoxGeometry(.38,.17,.19),new T.MeshStandardMaterial({color:"#bc6445"}),18
  ));
  constructor(private world:AjitWorld){
    for(const {doll} of this.actors)world.scene.add(doll.root);
    for(const wall of this.walls){
      wall.visible=false;
      for(let n=0;n<18;n++)wall.setMatrixAt(n,new T.Matrix4().makeTranslation(
        (n%6-2.5+Math.floor(n/6)%2*.5)*.39,.09+Math.floor(n/6)*.18,0));
      world.scene.add(wall);
    }
  }
  shove(id:string,x:number,z:number){
    const a=this.actors.find(a=>a.person.id===id);if(!a)return;
    const p=a.doll.root.position,old=p.clone();
    this.world.slide(p,x,z);a.anchor.add(p.clone().sub(old));
  }
  update(now:number){
    if(!this.enabled){for(const a of this.actors)a.doll.root.visible=false;for(const w of this.walls)w.visible=false;return}
    if(now-this.last<65)return;
    const dt=Math.min(.1,(now-this.last)/1000);
    this.last=now;
    const lots=this.world.plots.filter(p=>!p.ownerId);
    this.actors.forEach((a,i)=>{
      const {role,doll}=a,root=doll.root;
      const wall=this.walls[i-7];
      if(a.person.id===this.passenger){if(wall)wall.visible=false;return}
      const cliff=this.world.miningNodes[Math.floor(i*this.world.miningNodes.length/4)];
      const clerk=this.world.staff[i-4]?.npc,lot=lots[i-7];
      const site=cliff?.name||clerk?.uuid||lot?.id;
      root.visible=!!site;
      if(wall)wall.visible=!!site;
      if(!site)return;
      if(site!==a.site){
        a.site=site;
        const point=cliff?.position??clerk?.position??lot;
        a.yaw=cliff?cliff.rotation.y+Math.PI:Math.PI;
        const x=point.x-(cliff?2*Math.sin(a.yaw):clerk?2:0);
        const z=point.z-(cliff?2*Math.cos(a.yaw):clerk?-2:-1);
        a.anchor.copy(this.world.safePosition(x,z,1));
        if(wall)wall.position.set(lot.x,a.anchor.y,lot.z);
      }
      const t=now/1000+i*.63,beat=Math.floor(t),phase=t%6;
      const walking=phase<2;
      const step=.65*Math.cos(Math.PI*Math.min(phase,2)/2);
      const x=a.anchor.x+step*Math.cos(a.yaw),z=a.anchor.z-step*Math.sin(a.yaw);
      const distance=walking?Math.min(.12,Math.hypot(root.position.x-x,root.position.z-z)):0;
      root.position.set(x,a.anchor.y,z);
      root.rotation.y=a.yaw+(walking?-1.3:.16*Math.sin(t*3));
      if(!walking&&beat!==a.beat){
        doll.trigger(role==="miner"?"mine":"deposit",now);
        a.beat=beat;
      }
      if(wall)wall.count=1+beat%18;
      doll.update(dt,now,distance,true);
    });
  }
}
