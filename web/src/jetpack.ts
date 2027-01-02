import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

// Metre-scale mechanical skeleton. Parent each plate to its rotating joint.
export function jetpack(){
  const root=new T.Group(),body=new T.Group();
  root.add(body);
  const alloy=(color:number,metalness=.48,roughness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const ti=alloy(0xe1dbce),slate=alloy(0x697276),joint=alloy(0x292e32),orange=alloy(0xf17c34,.24);
  const visor=alloy(0x0c202b,.35,.18),led=new T.MeshBasicMaterial({color:0xabf5ff});
  const blue=new T.MeshBasicMaterial({color:0x4acaff,transparent:true,opacity:.8});
  const fire=new T.MeshBasicMaterial({color:0xffb05e});
  const box=new RoundedBoxGeometry(1,1,1,3,.19),orb=new T.SphereGeometry(.5,24,14),tube=new T.CylinderGeometry(.5,.5,1,20);
  function part(p:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,g:T.BufferGeometry=box){
    const v=new T.Mesh(g,m);v.position.set(x,y,z);v.scale.set(w,h,d);v.castShadow=true;p.add(v);return v;
  }
  function pivot(p:T.Object3D,x:number,y:number,z:number){
    const v=new T.Group();v.position.set(x,y,z);p.add(v);return v;
  }
  part(body,joint,0,.23,0,.46,.63,.34);
  part(body,slate,0,.05,0,.53,.23,.38);
  part(body,ti,0,.42,0,.65,.37,.45);
  part(body,slate,0,.26,.13,.42,.14,.23);
  part(body,orange,0,.46,.23,.16,.026,.015);
  part(body,joint,0,.66,0,.25,.14,.27,tube);
  const head=pivot(body,0,.94,.02);
  part(head,ti,0,0,0,.72,.65,.64,orb);
  part(head,slate,0,-.045,.138,.65,.48,.45);
  part(head,visor,0,-.025,.18,.61,.43,.43);
  const limbs=[-1,1].map(s=>{
    part(head,led,s*.125,-.016,.392,.094,.135,.044,orb);
    part(head,joint,s*.347,0,0,.29,.098,.29,tube).rotation.z=Math.PI/2;
    part(head,ti,s*.39,0,0,.245,.06,.245,tube).rotation.z=Math.PI/2;
    part(head,slate,s*.382,.18,-.08,.025,.3,.035);
    const arm=pivot(body,s*.41,.49,0);
    part(arm,joint,0,-.135,0,.154,.4,.148,tube);
    part(arm,ti,0,0,0,.26,.25,.31);
    part(arm,orange,0,-.077,0,.26,.032,.312);
    part(arm,joint,0,-.284,0,.204,.20,.2,orb);
    const elbow=pivot(arm,0,-.29,0);
    part(elbow,ti,0,-.16,0,.221,.263,.24);
    part(elbow,orange,0,-.25,0,.226,.03,.244);
    part(elbow,joint,0,-.365,.02,.17,.18,.19);
    for(let j=0;j<3;j++)part(elbow,slate,(j-1)*.053,-.42,.09,.045,.11,.07);
    const pick=pivot(elbow,0,-.41,.04);
    pick.visible=false;
    if(s<0){
      part(pick,orange,0,0,.22,.05,.05,.83);
      part(pick,slate,0,0,.57,.095,.48,.1);
      part(pick,ti,0,.21,.56,.107,.083,.12);
    }
    const leg=pivot(body,s*.157,0,0);
    part(leg,joint,0,-.183,0,.196,.37,.2,tube);
    part(leg,ti,0,-.17,0,.251,.26,.278);
    const knee=pivot(leg,0,-.36,0);
    part(knee,joint,0,0,0,.23,.24,.24,orb);
    part(knee,slate,0,0,.096,.175,.16,.11);
    part(knee,ti,0,-.19,0,.237,.272,.254);
    part(knee,orange,0,-.28,0,.24,.03,.26);
    part(knee,joint,0,-.372,.05,.25,.153,.39);
    part(knee,ti,0,-.39,.14,.265,.12,.27);
    part(knee,slate,0,-.46,.06,.27,.06,.425);
    const fin=pivot(body,s*.225,.465,-.32);fin.rotation.z=-s*1.11;
    part(fin,slate,0,.269,0,.174,.57,.096);
    part(fin,ti,0,.31,-.015,.14,.49,.11);
    part(fin,orange,0,.48,0,.146,.04,.122);
    for(const [y,r,h,m] of [[.34,.233,.5,ti],[.54,.244,.08,slate],[.225,.24,.043,orange],[.1,.207,.14,joint],[.038,.226,.05,slate]] as const)
      part(body,m,s*.194,y,-.314,r,h,r,tube);
    const jet=pivot(body,s*.194,.01,-.314);
    part(jet,blue,0,-.25,0,.19,.53,.19,new T.ConeGeometry(.5,1,16)).rotation.x=Math.PI;
    part(jet,fire,0,-.14,0,.133,.34,.133,new T.ConeGeometry(.5,1,16)).rotation.x=Math.PI;
    const smoke=Array.from({length:5},()=>part(jet,new T.MeshBasicMaterial({color:0xc9e7eb,transparent:true,depthWrite:false}),0,0,0,.1,.1,.1,orb));
    return {arm,elbow,pick,leg,knee,jet,smoke,s};
  });
  let phase=0;
  const originals=new Map<T.Material,number>();
  root.traverse(o=>{if(o instanceof T.Mesh)originals.set(o.material,o.material.opacity)});
  return {root,opacity(hidden:boolean){
    for(const [m,alpha] of originals){
      m.transparent=hidden||alpha<1;m.opacity=hidden?alpha*.36:alpha;m.needsUpdate=true;
    }
  },step(t:number,distance:number,action:string,ride:boolean,age:number,phaseAttack=-1,combo=0){
    phase+=distance*3.4;
    const fly=action==="fly",sit=ride||action==="sit",walk=action==="walk"||action==="run";
    body.position.y=sit?(ride?.91:.49):.85;
    body.rotation.x=fly?.47:ride?.14:0;
    head.rotation.x=-body.rotation.x*.8;head.rotation.y=.075*Math.sin(t*1.7);
    for(const {arm,elbow,pick,leg,knee,jet,smoke,s} of limbs){
      const swing=walk?s*Math.sin(phase)*.59:0;
      leg.rotation.x=sit?-1.48:fly?.26+s*.12:action==="jump"?-.53:swing;
      knee.rotation.x=sit?1.45:fly?.35:action==="jump"?.95:Math.max(0,-s*Math.cos(phase))*(walk?.62:0);
      arm.rotation.x=ride?-1.2:action==="mine"&&s<0?-1.57-1.45*Math.sin(age*8):fly?.3:-swing;
      arm.rotation.z=s*(fly?.5:action==="emote"?1.6+.5*Math.sin(t*7):.1);
      elbow.rotation.x=ride?-.31:walk?-.46:-.16;
      arm.rotation.y=0;
      pick.visible=s<0&&phaseAttack>=0;
      if(pick.visible){
        const t=phaseAttack*Math.PI;
        arm.rotation.x=-(1.5+(combo===1?0:combo===2?-1.4:1.4)*Math.cos(t))*Math.sin(t);
        arm.rotation.y=Math.sin(2*t)*(combo===1?1.6:.5);
      }
      jet.visible=fly;jet.scale.y=1+.14*Math.sin(42*t+s);
      smoke.forEach((v,i)=>{
        const a=(t*1.8+i/5)%1;v.position.set(.046*Math.sin(i+t),-.38-a*.84,-a*.08);
        v.scale.setScalar(.08+a*.16);(v.material as T.MeshBasicMaterial).opacity=.42*(1-a);
      });
    }
  }};
}
