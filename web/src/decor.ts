import {hipModel} from "./hip.ts";
import {oakShell,casement,architecture} from "./joinery.ts";
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {STOREY} from "./grid.ts";

import {palette,pieces,paired} from "./furniture.ts";
export {furnitureNames as names,price} from "./itemNames.ts";
import {furnitureNames as names} from "./itemNames.ts";
export type Placement={id:number;x:number;z:number;turn:number;step:number;suite?:boolean};
export type Layout={theme?:string;items:Placement[];hole?:number};
export const stair=(id:number)=>id===10||id===11;
export const edge=(x:number,z:number)=>Math.max(Math.abs(x),Math.abs(z))===5;
export const key=(x:number,z:number)=>(z+5)*11+x+5;
export const cellAt=(n:number)=>({x:n%11-5,z:Math.floor(n/11)-5});
export const blank=():Layout=>({items:[]});
export {steps as STEPS} from "./stairwell.ts";
import {steps as STEPS} from "./stairwell.ts";
export function valid(item:Placement){
  const {x,z,id,step}=item;
  return Number.isInteger(x)&&Number.isInteger(z)&&Math.max(Math.abs(x),Math.abs(z))<=5&&
    !!names[id]&&(id>=12||edge(x,z))&&(!stair(id)||Number.isInteger(step)&&step>=1&&step<=STEPS);
}
const cache=new Map<number,T.Group>();
const wood="#b77c4c",oak="#d29b61",ivory="#fff1ce",olive="#87945c",iron="#4a433b",brass="#986438",glass="#bdd4d5";
export function model(id:number,suite=false){
  const pair=suite&&paired.has(id),key=pair?-id:id;
  const cached=cache.get(key);if(cached)return cached.clone();
  const g=new T.Group();g.name=names[id];
  const add=(color:string,shape:T.BufferGeometry,x:number,y:number,z:number)=>{
    const m=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.78}));
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;
  };
  const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,r=.025)=>add(c,new RoundedBoxGeometry(w,h,d,2,r),x,y,z);
  const cyl=(c:string,x:number,y:number,z:number,r:number,h:number,b=r)=>add(c,new T.CylinderGeometry(r,b,h,32),x,y,z);
  const legs=(x:number,z:number,h:number)=>{for(const a of [-x,x])for(const b of [-z,z])cyl(wood,a,h/2,b,.058,h,.045)};
  const knob=(x:number,y:number,z:number)=>box(brass,x,y,z,.04,.16,.065);
  if(id>=42||pair){
    const {e,k,model:base}=pieces.get(id)!;
    const colors=palette[e],body=model(base);
    const bounds=new T.Box3().setFromObject(body),size=bounds.getSize(new T.Vector3());
    body.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      o.material=o.material.clone();
      const tone=o.material.color.getHSL({h:0,s:0,l:0});
      const index=tone.l>.54?1:tone.h>.18&&tone.h<.5?2:0;
      if(k!==13||index!==2)o.material.color.set(colors[index]);
      o.material.metalness=e===6?.58:e===9?.18:.04;
      o.material.roughness=e===6?.42:.72;
    });
    body.scale.set(e===3?1.07:1,e===3?.87:e===5?1.08:1,e===1?.93:1);
    g.add(body);
    if(pair){
      const accent=model(id);
      accent.scale.setScalar(.23);
      accent.position.set(0,k===0?.91:size.y,-size.z*.22);
      g.add(accent);
    }
    if([0,1,2,3,6,7,8,10,11,12].includes(k)){
      const y=k===0?.29:k===1?.18:size.y*.83;
      const band=box(colors[0],0,y,0,size.x+.025,.046,size.z+.025);
      if(e>=8){
        const light=e===9?"#ffad45":"#53baff";
        for(const m of [band,box(light,0,.066,0,size.x*.91,.036,size.z*.91)]){
          m.material.emissive.set(light);m.material.emissiveIntensity=1.6;
        }
        const halo=new T.Mesh(new T.PlaneGeometry(size.x*1.65,size.z*1.7),new T.ShaderMaterial({
          uniforms:{tint:{value:new T.Color(light)}},transparent:true,depthWrite:false,
          vertexShader:"varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:"varying vec2 v; uniform vec3 tint; void main(){gl_FragColor=vec4(tint,.64*(1.-smoothstep(.22,.5,length(v-.5))));}"
        }));
        halo.rotation.x=-Math.PI/2;halo.position.y=.022;g.add(halo);
      }
    }
  }else if(id>=24)g.add(hipModel(id));
  else if(id<8){
    const frame=["#875334",ivory,olive,"#474e52","#945a37",ivory,olive,"#684029"][id],door=id>=4;
    const h=door?2.95:1.52,w=door?1.95:1.45;
    const arch=id===2||id===6,top=arch?h-w/2:h;
    box(frame,0,top/2,0,w,top,.16);
    if(arch)add(frame,new T.CircleGeometry(w/2,32,0,Math.PI),0,top,.08);
    if(id===4){
      for(let i=-3;i<=3;i++)box(wood,i*.24,h/2,.09,.228,h-.18,.045);
    }else{
      const low=door?1.18:.13;
      box(glass,0,(top+low)/2,.102,w-.26,top-low-(arch?0:.12),.055);
      if(arch)add(glass,new T.CircleGeometry(w/2-.13,32,0,Math.PI),0,top,.127);
      if(!door||id===7)box(frame,0,(h+low)/2,.153,.07,h-low,.062);
      if(id===0||id===2)box(frame,0,h*.51,.145,w-.18,.07,.066);
      if(id===7){
        for(const x of [-.44,.44])box(frame,x,1.98,.15,.05,1.6,.05);
        for(const y of [1.72,2.26])box(frame,0,y,.15,1.84,.06,.05);
      }
      if(door)for(const x of [-.42,.42])box(frame,x,.62,.116,.7,.86,.09);
    }
    box(frame,0,.045,.05,w+.16,.1,.32);
    if(!arch)box(frame,0,h,.045,w+.12,.13,.26);
    if(door)knob(id===7?.08:.69,1.2,.21);
  }else if(id<10){
    const c=id===8?iron:ivory;
    box(c,0,.38,0,.23,.43,.1);box(c,0,.48,.18,.065,.066,.36);
    const light=cyl("#fff5b3",0,.22,.34,.13,.28,.095);
    light.material.emissive.set("#ffc15c");light.material.emissiveIntensity=.65;
    cyl(c,0,.401,.34,.068,.18,.235);
    if(id===8){
      cyl(c,0,.07,.34,.155,.045);
      for(const x of [-.11,.11])for(const z of [.23,.45])box(c,x,.22,z,.022,.3,.022);
    }
  }else if(stair(id)){
    const tone=id===10?oak:ivory;
    box(tone,0,-.08,0,1.438,.16,1.438);
    box(id===10?wood:"#d2c5b3",0,-.22,0,1.38,.14,1.38);
  }else if(id===12){
    legs(.64,1,.46);box(oak,0,.35,0,1.47,.22,2.23);box(wood,0,.8,-1.06,1.51,.87,.14,.07);
    box(ivory,0,.62,0,1.44,.4,2.1,.12);box(olive,0,.93,-.7,1,.26,.57,.12);
    for(let i=0;i<5;i++)for(let j=0;j<5;j++)box("#f4ddb8",i*.283-.566,.79,-.28+j*.29,.282,.22,.292,.045);
    box(wood,0,.57,1.09,1.5,.61,.1);
  }else if(id===13||id===20){
    box(ivory,0,1.06,0,1.22,2.1,.93,.12);
    for(const s of [-1,1]){
      if(id===13){box(ivory,0,s>0?1.72:.71,.49,1.18,s>0?.75:1.23,.17,.085);box(iron,-.34,1.34+s*.17,.6,.33,.055,.05)}
      else{box("#f6e2c2",s*.288,1,.49,.55,1.86,.1);knob(s*.083,1,.58)}
    }
  }else if(id===14){
    box(wood,0,.51,0,2,1,.87);box(oak,0,1.04,0,2.12,.13,.97);
    for(const x of [-.74,-.25,.25,.74]){
      box(oak,x,.42,.45,.46,.7,.055);knob(x,.61,.5);
    }
    for(const x of [-.49,.49])box(oak,x,.86,.46,.96,.16,.055);
    box(ivory,.38,1.12,0,.97,.05,.68);box("#908c80",.38,1.15,0,.83,.02,.57);
    add(iron,new T.TorusGeometry(.18,.033,8,20,Math.PI),.4,1.23,-.24);
    cyl(iron,.58,1.16,-.24,.038,.2);
  }else if(id===15){
    legs(.9,.36,.27);box(olive,0,.36,0,2.35,.39,1.16,.14);
    for(const s of [-1,1]){
      box(olive,s*.48,.89,-.37,.98,1,.43,.16).rotation.x=-.14;
      box("#97a367",s*.48,.6,.19,.96,.32,.83,.12);box(olive,s*1.08,.64,0,.32,.7,1.16,.14);
    }
  }else if(id===16||id===17){
    const w=id===16?2:.81,h=id===16?.87:.5;legs(w/2-.12,w*.31,h);
    box(oak,0,h,0,w,.146,w*.81,.064);
    if(id===17){for(const x of [-.28,.28])cyl(wood,x,.93,-.24,.045,.84);box(oak,0,1.24,-.25,.82,.36,.15,.09)}
  }else if(id===18){
    for(const x of [-.65,.65])box(ivory,x,1.12,0,.095,2.24,.62);
    for(let row=0;row<=3;row++){
      const y=.16+row*.68;box("#ead2ad",0,y,0,1.4,.096,.63);
      if(row<3)for(let i=0;i<7;i++){
        const h=.36+.07*((i+row)%4);
        box([olive,"#c67b53",ivory,"#679293"][(row+i)%4],-.49+i*.16,y+h/2+.05,0,.14,h,.39);
      }
    }
  }else if(id===19){
    legs(1,.28,.2);box(wood,0,.45,0,2.36,.58,.74);box(oak,0,.77,0,2.52,.12,.84);
    for(const x of [-.82,.82])box(oak,x,.45,.39,.65,.51,.05);
    box(iron,0,.44,.38,.8,.34,.04);box(iron,0,.91,0,.69,.16,.27);box("#25262a",0,1.51,0,1.94,1.12,.12,.05);
  }else if(id===21){
    cyl("#f1d6ac",0,.027,0,1.54,.04);
    for(const r of [1.17,1.25,1.32])add("#c7754a",new T.TorusGeometry(r,.039,6,64),0,.05,0).rotation.x=Math.PI/2;
  }else if(id===22){
    cyl("#bf653b",0,.32,0,.4,.61,.29);cyl("#de8059",0,.61,0,.438,.112);
    for(let i=0;i<7;i++){
      const a=i*2.4,y=.98+i*.12;
      const leaf=add("#557a36",new T.SphereGeometry(1,14,10),.43*Math.sin(a),y,.43*Math.cos(a));
      leaf.scale.set(.235,.055,.39);leaf.rotation.set(.66,a,0,"YXZ");
      const stem=cyl("#44652d",leaf.position.x/2,(y+.6)/2,leaf.position.z/2,.018,.54+y-.94);
      stem.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),leaf.position.clone().sub(new T.Vector3(0,.6,0)).normalize());
    }
  }else{
    cyl(oak,0,.05,0,.36,.1);cyl(oak,0,.88,0,.036,1.67);
    cyl("#ffe4a6",0,1.66,0,.238,.57,.48).material.emissive.set("#875422");
    cyl(brass,.19,1.21,0,.01,.42);
  }
  g.traverse(o=>o.userData.cached=true);cache.set(key,g);return g.clone();
}
export const pitch=(half:number)=>(half-1.32)/5;

export function decorate(group:T.Group,l:Layout,half:number,outside=false,base=0){
  const solids:T.Box3[]=[];
  if(outside){
    const first=base<1;
    oakShell(group,5.70,5.70,STOREY,base,first?1.08:0,true);
    if(first&&!l.items.some(v=>v.id>=4&&v.id<8&&v.z===5&&v.x===0)){
      const door=model(4);door.position.set(0,base,5.82);group.add(door);
    }
  }
  const d=pitch(half);
  for(const p of l.items){
    if(!valid(p)||outside!==(p.id<10)||(outside&&base>=STOREY&&p.id>=4&&p.id<8))continue;
    const m=model(p.id,p.suite);
    m.rotation.y=p.turn*Math.PI/2;
    const y=stair(p.id)?p.step*STOREY/STEPS:p.id<4?1.4:p.id===8||p.id===9?2.3:0;
    m.position.set(p.x*d,base+y,p.z*d);
    if(p.id<12){
      const side=Math.abs(p.z)===5,sign=Math.sign(side?p.z:p.x);
      const offset=outside?5.84:d*5;
      if(side){m.position.z=sign*offset;m.rotation.y=sign>0?0:Math.PI}
      else{m.position.x=sign*offset;m.rotation.y=sign*Math.PI/2}
      if(outside){
        if(p.id<8){
          const surround=casement(p.id<4?1.45:1.95,p.id<4?1.52:2.95,true);
          surround.position.z=.035;m.add(surround);
          m.scale.x=Math.min(1,1.84/(p.id<4?1.83:2.33));
          if(p.id>=4&&p.z===5&&!p.x)m.scale.x=1;
        }
      }else{
        m.rotation.y+=Math.PI;
        m.scale.x=m.scale.z=d/1.44;
      }
    }
    group.add(m);
    // Flat rugs are walkable. Use the rotated meshes including arms and legs.
    if(!outside&&p.id>=12&&pieces.get(p.id)?.k!==4&&![21,27,36].includes(p.id))solids.push(new T.Box3().setFromObject(m,true));
  }
  if(!outside){
    const steps=l.items.filter(p=>stair(p.id)).sort((a,b)=>a.step-b.step);
    const {add,box,finish}=architecture();
    const rise=STOREY/STEPS;
    // Join successive step centres with sloping timber, stopping at turns
    // so neither the entry nor the landing is fenced off.
    const beam=(a:T.Vector3,b:T.Vector3,width:number,height:number,color:string)=>{
      const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
      const g=new T.BoxGeometry(delta.length()+.01,height,width);
      g.rotateZ(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)));
      g.rotateY(-Math.atan2(delta.z,delta.x));
      add(g,color,mid.x,mid.y,mid.z);
    };
    let connected=false;
    for(let i=1;i<steps.length;i++){
      const a=steps[i-1],b=steps[i];
      if(b.step!==a.step+1||Math.abs(b.x-a.x)+Math.abs(b.z-a.z)!==1)continue;
      connected=true;
      const alongX=a.z===b.z,inner=-Math.sign(alongX?a.z:a.x);
      const at=(p:Placement,k:number,y:number)=>new T.Vector3(
        (p.x+(alongX?0:k))*d,p.step*rise+y,(p.z+(alongX?k:0))*d);
      for(const k of [-.435,.435])beam(at(a,k,-.27),at(b,k,-.27),.14,.47,wood);
      const side=inner*.435;
      if(b.step>=STEPS-1)continue;
      const start=at(a,side,.87),end=at(b,side,.87);
      beam(start,end,.102,.095,oak);
      for(let j=0;j<3;j++){
        const v=start.clone().lerp(end,j/3);
        box(wood,v.x,v.y-.53,v.z,.068,1.06,.068);
      }
    }
    if(connected)group.add(finish());
  }
  return solids;
}
