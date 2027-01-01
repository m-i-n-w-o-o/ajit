import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

// Local +Z is the front. The workshop thumbnails use these same assemblies.
export function hipModel(id:number){
  const g=new T.Group(),cream=0xffebcb,oak=0xc08a56,wood=0x95552e,red=0xed743c,
    ink=0x28282c,trim=0x454548,steel=0xb3b2aa,green=0x90a364;
  const paints=new Map<number,T.MeshStandardMaterial>();
  function add(c:number,geo:T.BufferGeometry,x:number,y:number,z:number){
    if(!paints.has(c))paints.set(c,new T.MeshStandardMaterial({color:c,roughness:c===steel?.36:.76,metalness:c===steel?.48:0}));
    const m=new T.Mesh(geo,paints.get(c)!);m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;g.add(m);return m;
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.035)=>
    add(c,new RoundedBoxGeometry(w,h,d,2,r),x,y,z);
  const disc=(c:number,x:number,y:number,z:number,r:number,h:number,b=r)=>
    add(c,new T.CylinderGeometry(r,b,h,32),x,y,z);
  function soft(c:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const m=add(c,new T.SphereGeometry(1,24,16),x,y,z);m.scale.set(w,h,d);return m;
  }
  function arch(c:number,r:number,z:number,d:number){
    const s=new T.Shape();s.moveTo(-r,.12);s.lineTo(-r,1.45);s.absarc(0,1.45,r,Math.PI,0,true);s.lineTo(r,.12);
    add(c,new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.02,bevelSize:.02,bevelSegments:3}),0,0,z);
  }
  function books(x:number,y:number){
    [green,red,cream,wood,0x617891].forEach((c,i)=>box(c,x+i*.12,y+.18,0,.112,.36+i%2*.08,.36,.01).rotation.z=i===4?-.17:0);
  }
  const both=[-1,1];
  if(id===24||id===33){
    const dark=id===33,c=dark?ink:cream;
    for(const s of both){
      for(const t of both)disc(wood,s*.9,.12,t*.41,.08,.24,.06);
      box(c,s*.48,.55,0,.99,.44,1.14,.19);
      box(c,s*.48,1,-.43,1.06,1.13,.49,dark?.2:.35).rotation.x=-.16;
      box(c,s*1.06,.78,0,.37,.94,1.22,.18);
      if(dark)for(const t of both)soft(trim,s*.48+t*.22,1.17,-.19,.047,.047,.031);
    }
    box(c,0,.33,0,2.17,.27,1.13,.12);
    if(dark)box(red,-.64,1,.04,.55,.54,.23,.09).rotation.set(-.27,0,-.3);
  }else if(id===25||id===37){
    const metal=id===37,c=metal?steel:cream;
    disc(c,0,.06,0,.4,.12);
    if(metal){
      disc(c,.31,.85,0,.033,1.6);
      add(c,new T.TorusGeometry(.33,.033,10,32,Math.PI),-.02,1.65,0);
    }else disc(c,0,.44,0,.12,.76,.31);
    const x=metal?-.35:0,y=metal?1.33:.77;
    if(metal)disc(c,x,1.54,0,.035,.26);
    add(metal?steel:0xff983c,new T.SphereGeometry(.52,32,14,0,Math.PI*2,0,Math.PI/2),x,y,0);
    disc(0xffdc94,x,y,0,.52,.036);
  }else if(id===26||id===35){
    const dj=id===35,c=dj?ink:wood;
    for(const s of both){
      box(c,s*.83,.56,0,.12,dj?1.12:.76,.82);
      if(!dj)for(const t of both)disc(wood,s*.7,.12,t*.32,.06,.24,.043);
    }
    box(c,0,1,0,1.78,.17,.87);
    if(!dj){
      box(c,0,.24,0,1.75,.13,.8);box(c,0,.61,0,.1,.76,.82);books(-.69,.34);
    }
    for(const s of dj?both:[0]){
      const x=s*.51;
      box(dj?trim:oak,x,1.16,0,dj?.76:1.32,.16,.76);
      disc(ink,x,1.27,0,.32,.07);disc(red,x,1.31,0,.092,.01);
      box(steel,x+.24,1.34,-.06,.034,.03,.39).rotation.y=-.4;
    }
    if(dj)for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++)disc(j===1?red:steel,i*.081,1.17,j*.11,.028,.15);
  }else if(id===27||id===36){
    const wave=id===27;
    for(let i=0;i<8;i++)for(let j=0;j<6;j++){
      const geo=new T.BoxGeometry(.35,.035,.35,5,1,5),a=geo.attributes.position;
      for(let k=0;k<a.count;k++){
        const x=a.getX(k)+(i-3.5)*.35,z=a.getZ(k)+(j-2.5)*.35;
        a.setX(k,x+(wave?.06*Math.sin(z*8):0));a.setZ(k,z+(wave?.06*Math.sin(x*8):0));
      }
      add((i+j)%2?cream:wave?green:ink,geo,0,.019,0);
    }
  }else if(id===28||id===31){
    if(id===28){
      arch(oak,.54,0,.09);arch(0xc6d7db,.46,.1,.02);
      for(const s of both)box(oak,s*.4,.7,-.22,.07,1.48,.07).rotation.x=.38;
    }else{
      arch(cream,.73,-.29,.08);
      add(cream,new T.TorusGeometry(.69,.062,8,32,Math.PI),0,1.45,.24);
      for(const s of both)box(cream,s*.69,.75,0,.12,1.5,.56);
      for(let i=0;i<4;i++)box(cream,0,.1+i*.45,0,1.38,.09,.58);
      books(-.55,.17);books(-.14,.62);soft(oak,-.22,1.28,0,.19,.19,.19);
      disc(red,0,1.6,0,.12,.22,.16);
    }
  }else if(id===29||id===38){
    const c=id===29?oak:steel;
    for(const s of both)for(const t of both)box(c,s*.58,.39,t*.42,.10,.78,.10).rotation.z=id===29?s*.17:0;
    if(id===29)disc(oak,0,.69,0,.8,.09);else box(steel,0,.25,0,1.42,.09,1.04);
    const glass=id===29?disc(0xdceae6,0,.79,0,.91,.08):box(0xdceae6,0,.79,0,1.51,.08,1.14);
    glass.material.transparent=true;glass.material.opacity=.65;
    disc(cream,.33,.97,0,.15,.27,.12);disc(wood,.33,1.11,0,.125,.01);
    add(cream,new T.TorusGeometry(.077,.023,10,20),.48,.99,0);
    box(red,-.26,.86,.11,.49,.06,.56).rotation.y=.2;
  }else if(id===30){
    soft(0xe37f55,0,.41,0,.82,.41,.77);
    soft(0xe37f55,0,.82,-.32,.72,.66,.47).rotation.x=-.36;
    soft(0xf49b75,0,.68,.18,.59,.15,.49);
  }else if(id===32){
    soft(cream,0,.35,0,.32,.36,.32);disc(oak,0,.66,0,.17,.13);
    for(let i=-2;i<=2;i++){
      const a=i*.32;
      disc(wood,.5*Math.sin(a),.65+.5*Math.cos(a),0,.019,1).rotation.z=-a;
      for(let j=1;j<=4;j++)soft(j%2?green:0x63773d,(.45+.14*j)*Math.sin(a)+(j%2-.5)*.16,.65+(.45+.14*j)*Math.cos(a),.05*i,.069,.17,.09).rotation.z=-a+(j%2-.5)*1.3;
    }
  }else if(id===34){
    box(ink,0,.72,0,1.93,1.44,.74,.08);box(trim,0,1.49,0,.85,.14,.12);
    for(const s of both)for(const [y,r] of [[.52,.412],[1.16,.14]]){
      for(const [c,z,k] of [[steel,.39,1],[ink,.42,.93],[trim,.45,.76],[ink,.48,.41]])
        disc(c,s*.48,y,z,k*r,.055).rotation.x=Math.PI/2;
    }
    for(let i=-2;i<=2;i++)disc(i===2?red:steel,i*.103,1.15,.4,.038,.09).rotation.x=Math.PI/2;
  }else if(id===40){
    for(const s of both)box(oak,s*.4,1,0,.085,2.14,.08).rotation.z=s*.19;
    box(ink,0,1.18,.1,1.29,1.62,.12);box(red,0,1.18,.17,1.1,1.43,.03);
    const canvas=document.createElement("canvas");canvas.width=256;canvas.height=320;
    const ctx=canvas.getContext("2d")!;ctx.translate(18,121);ctx.rotate(-.16);
    ctx.font="italic 900 112px sans-serif";ctx.fillText("AJ",0,0);ctx.fillText("IT!",0,107);
    ctx.fillRect(-8,131,196,13);
    const print=add(0xffffff,new T.PlaneGeometry(1,1.28),0,1.18,.191);
    print.material.map=new T.CanvasTexture(canvas);print.material.transparent=true;
  }else if(id===39||id===41){
    const caps=id===41;
    for(const s of both)box(ink,s*.88,.82,0,.1,1.64,.72);
    for(let j=0;j<4;j++)box(ink,0,.07+j*.5,0,1.8,.095,.73);
    for(let j=0;j<3;j++)for(const s of both){
      const x=s*.42,y=.135+j*.5,c=[red,trim,cream,0x50728d][j+(s===1?1:0)];
      if(caps){
        soft(c,x,y+.11,0,.25,.19,.23);soft(c,x,y+.046,.22,.23,.04,.21);
        box(cream,x,y+.17,.215,.09,.06,.01);
      }else for(const t of both){
        box(cream,x+.16*t,y+.04,0,.265,.08,.58);
        box(c,x+.16*t,y+.15,0,.26,.17,.54,.077);
        box(c,x+.16*t,y+.24,-.13,.26,.19,.25);
        for(const z of [.03,.11])box(cream,x+.16*t,y+.24,z,.19,.02,.027);
      }
    }
  }
  return g;
}
