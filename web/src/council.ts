import * as T from "three";
import {architecture} from "./joinery.ts";
import {slideRoom,type Bounds} from "./roomMotion.ts";
import type {Bench} from "./world";

import {rotate} from "./frontage.ts";
// Survey coordinates stay stable for the original stair and building plans.
export const site={x:-96.5,z:-94};
export const campus={x:site.x-6.5,z:site.z-7};
export const yaw=Math.PI/4;
export function civicPoint(x:number,z:number){
  const v=rotate(x,z,yaw);return {x:campus.x+v.x,z:campus.z+v.z};
}
export const civicLocal=(x:number,z:number)=>rotate(x-campus.x,z-campus.z,-yaw);
export const checkpointZ=17;
export const perimeter=[
  {x:0,z:-6,w:11.3,d:.2},
  ...[-1,1].flatMap(s=>[{x:s*11.3,z:5.5,w:.2,d:11.5},{x:s*6.55,z:checkpointZ,w:4.95,d:.2}])
];
export const landing=2.16;
export const gateZ=3.65;
export type Delegation={familyId:string;officers:readonly string[]};
// Only the verified top-three roster, ordered by rank, may populate this adapter.
// No ranking RPC currently returns officer IDs. Never infer them from a display name.
export function councilAccess(admin:boolean,userId:string,ranked:readonly Delegation[]=[]){
  return admin||!!userId&&ranked.slice(0,3).some(({familyId,officers},i)=>
    !!familyId&&ranked.findIndex(f=>f.familyId===familyId)===i&&officers.slice(0,3).includes(userId));
}

const ivory="#f8e8cd",stone="#d7bd98",oak="#b37948",walnut="#71452e",gold="#d09a62",
  brick="#ba6346",slate="#536c7b",blue="#7791a0",green="#687557",dark="#3d3831",sides=[-1,1];
// One continuous soft contact layer keeps the furniture grounded even
// on mobile renderers where real-time shadow maps are disabled.
function contacts(){
  const xyz:number[]=[],rgba:number[]=[];
  function ellipse(x:number,y:number,z:number,w:number,d:number){
    for(let i=0;i<24;i++){
      xyz.push(x,y+.009,z);rgba.push(.09,.036,.01,.38);
      for(const k of [i,i+1]){
        const angle=k*Math.PI/12;
        xyz.push(x+w*Math.sin(angle),y+.009,z+d*Math.cos(angle));rgba.push(.09,.036,.01,0);
      }
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(rgba,4));
    return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  }
  return {ellipse,finish};
}

function craft(){
  const a=architecture(),{box,add}=a;
  const pole=(c:string,x:number,y:number,z:number,r:number,h:number,b=r)=>
    add(new T.CylinderGeometry(r,b,h,20),c,x,y,z);
  function oval(c:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    add(new T.SphereGeometry(1,14,10).scale(w,h,d).rotateZ(angle),c,x,y,z);
  }
  function bar(c:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number){
    add(new T.BoxGeometry(w,h,d).rotateY(yaw),c,x,y,z);
  }
  function arch(x:number,y:number,z:number,r:number,h:number,c:string,frame:string){
    box(c,x,y+h/2,z,2*r,h,.08);
    add(new T.CircleGeometry(r,28,0,Math.PI),c,x,y+h,z+.04);
    add(new T.TorusGeometry(r,.09,6,24,Math.PI),frame,x,y+h,z+.07);
    for(const s of sides)box(frame,x+s*r,y+h/2,z+.07,.17,h,.16);
    box(walnut,x,y+(h+r)/2,z+.082,.068,h+r,.08);
    for(const f of [.49,1])box(walnut,x,y+h*f,z+.08,r*2,.065,.08);
    box(stone,x,y-.04,z+.05,2*r+.33,.13,.36);
  }
  function pot(x:number,y:number,z:number){
    pole(brick,x,y+.35,z,.39,.7,.28);pole(oak,x,y+.68,z,.43,.12);
    pole(walnut,x,y+1,z,.04,.9);
    for(let i=-3;i<=3;i++)oval(i%2?green:"#95a660",x+i*.14,y+1.32-Math.abs(i)*.11,z+i%2*.14,.16,.46,.18,-i*.4);
  }
  function masonry(x:number,z:number,width:number,y:number,rows:number){
    for(let i=0;i<rows;i++){
      for(let u=i%2?-.32:0;u<width;u+=.64){
        const lo=Math.max(u,0),hi=Math.min(u+.64,width);
        if(hi-lo>.04)box([brick,"#c97956","#b9664b","#cc805d"][(Math.floor(u*2)+i+4)%4],
          x-width/2+(lo+hi)/2,y+.15+i*.30,z,hi-lo-.022,.279,.075);
      }
    }
  }
  function bench(x:number,y:number,z:number,w:number,face:number){
    for(const s of sides){
      box(walnut,x+s*w*.39,y+.32,z,.12,.64,.55);
      box(walnut,x+s*w*.39,y+.77,z-face*.29,.11,1.12,.105);
    }
    for(let i=-1;i<=1;i++)box(oak,x,y+.59,z+.21*i,w,.12,.195);
    for(const h of [.96,1.21])box(oak,x,y+h,z-face*.29,w,.22,.1);
  }
  return {...a,pole,oval,bar,arch,pot,masonry,bench};
}
type Block={x:number;z:number;w:number;d:number;top:number;step:boolean};
export function councilExterior(){
  const {box,pole,oval,add,arch,pot,masonry,bench,finish}=craft();
  const blocks:Block[]=[],benches:Bench[]=[];
  function block(x:number,z:number,w:number,d:number,top:number,step=false){
    blocks.push({x:x+site.x,z:z+site.z,w:w/2,d:d/2,top,step});
  }
  // The recess leaves a walkable threshold between the two jambs.
  block(0,-.38,20,7.24,6.735);block(0,0,6.2,6.4,12.7);
  box(ivory,0,3.2,-.4,19.94,6.38,7.12);
  box(brick,0,1,-.37,20,2,7.23);
  box(stone,0,2.07,-.36,20.12,.18,7.3);
  box(ivory,0,6.38,-.36,20.32,.244,7.45);
  box(stone,0,6.1,-.37,20.16,.14,7.36);
  box(slate,0,6.62,-.37,19.92,.23,7.06);
  for(const s of sides){
    block(s*5.57,3.61,8.86,.8,6.5);
    masonry(s*6.38,3.27,7.24,.08,6);
    for(const u of [4.38,6.39,8.4]){
      arch(s*u,2.78,3.28,.58,1.65,"#524b43",brick);
      arch(s*u,.41,3.34,.34,.66,dark,walnut);
    }
    for(const u of [3.15,9.67]){
      box(brick,s*u,3.12,3.38,.65,6.23,.57);
      masonry(s*u,3.68,.67,.05,20);
      for(const h of [.23,2.07,5.92,6.31])box(stone,s*u,h,3.37,.84,.18,.81);
    }
    for(let i=0;i<14;i++)pole(stone,s*(3.5+i*.45),6.85,3.16,.062,.58,.10);
    box(ivory,s*6.55,7.14,3.16,6.99,.16,.32);
    for(let i=0;i<3;i++){
      const z=-2.62+i*2.16;
      box(walnut,s*9.99,4,z,.11,2.1,1.25);
      add(new T.CircleGeometry(.625,18,0,Math.PI).rotateY(s*Math.PI/2),walnut,s*10.045,5.05,z);
      box(oak,s*10.06,4.31,z,.08,2.68,.08);
      box(oak,s*10.07,4.6,z,.08,.08,1.25);
      box(stone,s*10.05,2.95,z,.26,.17,1.56);
    }
    for(const x of [1.46,2.68]){
      pole(ivory,s*x,4.26,4.63,.19,3.94,.24);
      for(const y of [2.38,6.12])pole(stone,s*x,y,4.63,.31,.26);
      block(s*x,4.63,.52,.52,6.33);
    }
    pot(s*2.26,landing,5.11);block(s*2.26,5.11,.79,.74,3.85);
    for(let i=0;i<6;i++){
      const x=s*(4.15+i*.99);
      oval(i%2?green:"#899b5f",x,.42,4.45,.56,.44,.52);
      if(!i)oval(green,x,1,4.44,.59,1.35,.59);
    }
    block(s*6.64,4.47,6,.95,1.04);
  }
  arch(0,landing,3.38,1.02,2.34,walnut,stone);
  for(const x of [-.14,.14])pole(gold,x,3.23,3.54,.04,.32);
  box(ivory,0,6.31,4.215,6.66,.36,1.99);
  for(let i=0;i<12;i++)box(stone,(i-5.5)*.54,6.08,4.95,.22,.23,.29);
  const triangle=new T.Shape();triangle.moveTo(-3.47,0);triangle.lineTo(0,1.36);triangle.lineTo(3.47,0);
  add(new T.ExtrudeGeometry(triangle,{depth:2,bevelEnabled:false}),ivory,0,6.54,3.21);
  for(const s of sides){
    add(new T.BoxGeometry(3.89,.18,2.52).rotateZ(-s*.374),slate,s*1.74,7.28,4.14);
    add(new T.BoxGeometry(3.61,.12,.19).rotateZ(-s*.374),stone,s*1.65,7.15,5.29);
  }
  pole(ivory,0,7.12,0,2.84,1.12);
  for(const y of [6.74,7.57])pole(stone,0,y,0,2.99,.18);
  add(new T.SphereGeometry(2.84,40,16,0,2*Math.PI,0,Math.PI/2),slate,0,7.66,0);
  for(let j=0;j<16;j++){
    const t=j*Math.PI/8;
    add(new T.TorusGeometry(2.86,.051,6,20,Math.PI/2).rotateY(t),blue,0,7.66,0);
    add(new T.BoxGeometry(.54,.38,.08).rotateY(t),walnut,2.83*Math.sin(t),7.13,2.83*Math.cos(t));
    if(j%2===0)pole(ivory,.49*Math.sin(t),11,.49*Math.cos(t),.068,1.03);
  }
  pole(blue,0,10.49,0,.66,.17);pole(slate,0,11.52,0,.68,.14);
  add(new T.SphereGeometry(.6,24,10,0,Math.PI*2,0,Math.PI/2),slate,0,11.59,0);
  pole(slate,0,12.64,0,.012,1.1,.12);
  box(brick,0,1.06,4.35,6.2,2.12,2.3);
  box(stone,0,2.1,4.35,6.24,.12,2.3);block(0,4.35,6.2,2.3,landing,true);
  for(let i=0;i<9;i++){
    const z=5.75+i*.5,h=(9-i)*.24;
    box("#ca825e",0,h/2,z,5,h,.5);box("#e9af86",0,h-.035,z,5.04,.07,.524);
    block(0,z,5,.5,h,true);
    for(const s of sides){
      box(brick,s*2.72,(h+.65)/2,z,.43,h+.65,.5);
      block(s*2.72,z,.46,.5,h+.81);
      if(i%2===0)pole(oak,s*2.1,h+.4,z,.079,.8);
    }
  }
  for(const s of sides){
    for(const [x,w,c,y] of [[2.72,.52,stone,.75],[2.1,.105,oak,.8]] as const)
      add(new T.BoxGeometry(w,.13,4.99).rotateX(.448),c,s*x,1.2+y,7.75);
    block(s*2.1,7.75,.14,4.5,3);
    for(let j=0;j<6;j++){
      const x=s*(4+j*1.23);
      box(oak,x,.49,10,.13,.98,.14);
      if(j<5)for(const y of [.33,.75])box(oak,x+s*.615,y,10,1.24,.11,.11);
    }
    block(s*7.075,10,6.28,.16,1);
    for(let i=0;i<7;i++)box(oak,s*10.15,.49,9-i*1.3,.13,.98,.13);
    for(const h of [.33,.75])box(oak,s*10.15,h,5.58,.12,.11,8.84);
    block(s*10.15,5.58,.14,8.96,1);
  }
  pole("#d7ac89",0,.012,13.50,4.1,.025);
  for(const [y,r,h,c] of [[.15,1.21,.25,stone],[.29,1.09,.06,"#7cbfc1"],[.61,.19,.63,stone],[.95,.58,.15,stone],[1.05,.51,.06,"#83c6cf"]] as const)
    pole(c,0,y,13.48,r,h);
  oval("#a6deda",0,1.34,13.48,.08,.32,.08);
  block(0,13.48,2.35,2.35,1.08);
  const shade=contacts();
  for(const s of sides){
    for(let i=0;i<5;i++)shade.ellipse(s*(3.8+i*1.5),0,3.9,2.7,2);
    for(let j=0;j<3;j++){
      const x=s*(6.4+j*1.37),z=6.9+.57*(j%2);
      pole(walnut,x,.72,z,.12,1.44);
      for(let k=0;k<3;k++)oval(k%2?green:"#789155",x,.98+k*.62,z,.74-.13*k,.93,.71-.12*k);
      shade.ellipse(x,0,z,1.3,1.1);
      block(x,z,.94,.94,3.1);
    }
    for(const h of [2.38,5.82])box(stone,s*6.44,h,3.28,6.02,.09,.21);
    for(const u of [4.38,6.39,8.4]){
      for(const t of sides)box(oak,s*u+.28*t,3.62,3.35,.043,1.68,.09);
      box(stone,s*u,5.07,3.42,.19,.28,.18);
    }
  }
  shade.ellipse(0,.025,13.48,1.9,1.8);
  for(let i=-3;i<=3;i++)box(oak,i*.256,3.32,3.447,.032,2.21,.04);
  const worldBlocks=blocks.map(b=>({...b,...civicPoint(b.x-site.x,b.z-site.z),yaw,security:false}));
  function secure(x:number,z:number,w:number,d:number,top:number){
    const b={...civicPoint(x,z),yaw,w,d,top,step:false,security:true};
    worldBlocks.push(b);return b;
  }
  for(const {x,z,w,d} of perimeter){
    secure(x,z,w,d,1.2);
    box(brick,x,.54,z,2*w,1.08,2*d);
    box(stone,x,1.14,z,2*w+.08,.12,2*d+.08);
    const n=Math.ceil(Math.max(w,d)/1.6);
    for(let i=0;i<=n;i++){
      const f=2*i/n-1;
      box(stone,x+(w>d?w*f:0),.6,z+(w>d?0:d*f),.48,1.2,.48);
    }
  }
  secure(-3,17,1.1,1,2.58);
  box(ivory,-3,1,17,2.2,2,2);box("#528486",-3,1.7,17,2.22,1.04,2.02);
  for(const a of [-1,1])for(const b of [-1,1])box(ivory,-3+a,1.7,17+b*.98,.12,1.1,.12);
  box("#24635f",-3,2.38,17,2.55,.28,2.34);
  box("#356f69",-3,2.57,17,2.14,.17,2);
  for(const x of [-1.62,1.62]){
    secure(x,17,.2,.21,3);
    box(stone,x,1.4,17,.4,2.8,.42);
    for(const y of [.18,2.56,2.8])box(ivory,x,y,17,.56,.18,.56);
    box(gold,x,2.96,17,.25,.2,.25);
  }
  const mesh=finish();mesh.add(shade.finish());mesh.name="city-council";mesh.position.set(campus.x,0,campus.z);mesh.rotation.y=yaw;
  function leaf(side:number){
    const g=new T.Group(),iron="#253b40";
    g.position.set(side*1.42,0,17);mesh.add(g);
    const part=craft();
    for(const y of [.16,.46,1.14,1.42,2.07])part.box(iron,-side*.71,y,0,1.42,.078,.105);
    for(let i=0;i<9;i++){
      const x=(i+.5)*1.42/9,h=2.28+.37*Math.sin(x*1.1);
      part.box(iron,-side*x,h/2,0,i===8?.09:.046,h,.08);
      part.pole(gold,-side*x,h+.052,0,.004,.146,.071);
      const angle=.37*1.1*Math.cos(x*1.1);
      part.add(new T.BoxGeometry(.182,.048,.081).rotateZ(-side*Math.atan(angle)),iron,-side*x,h-.145,0);
      part.box(gold,-side*x,1.28,0,.08,.08,.09);
    }
    part.oval(gold,-side*1.254,1.28,.063,.149,.193,.045);
    part.oval(iron,-side*1.254,1.28,.104,.103,.135,.022);
    part.oval(gold,-side*1.254,1.28,.125,.039,.086,.018);
    g.add(part.finish());return g;
  }
  const leafL=leaf(-1),leafR=leaf(1);
  const gate=secure(0,17,1.42,.12,2.4);
  function security(x:number,z:number,allowed:boolean,dt:number){
    const p=civicLocal(x,z),near=Math.abs(p.x)<3&&Math.abs(p.z-checkpointZ)<5;
    const open=allowed&&near;
    leafL.rotation.y=T.MathUtils.clamp(leafL.rotation.y+(open?1:-1)*dt*4,0,1.82);
    leafR.rotation.y=-leafL.rotation.y;
    gate.top=open&&leafL.rotation.y>1.74?-10:2.4;
    return near&&!allowed;
  }
  return {mesh,blocks,worldBlocks,benches,security,leafL,leafR};
}

export type Seat=Bench&{kind:"chair"|"delegate"};
const bound=(x:number,z:number,w:number,d:number):Bounds=>({
  min:{x:x-w/2,z:z-d/2},max:{x:x+w/2,z:z+d/2}
});
const opening=1.26;
const gate=bound(0,gateZ,2*opening,.19);
const podium=(z:number)=>z<=-4.6?.72:z<=-4.08?.48:z<=-3.56?.24:0;
export function chamberFloor(_x:number,z:number){return podium(z)}

export class Chamber{
  readonly scene=new T.Scene();
  readonly seats:Seat[]=[];
  readonly solids:Bounds[]=[];
  private apse=new T.Group();
  private walls:T.Mesh[]=[];
  private door:T.Mesh;
  constructor(){
    this.scene.background=new T.Color("#f1e6d0");
    const sun=new T.DirectionalLight("#fff0cf",2.05);sun.position.set(5,12,6);
    this.scene.add(sun,new T.HemisphereLight("#fff9ed","#dfbc9c",1.92));
    const {box,pole,add,bar,bench,pot,finish}=craft();
    const shade=contacts();
    const solid=(x:number,z:number,w:number,d:number)=>this.solids.push(bound(x,z,w,d));
    // Lay the parquet as repeating L pairs, clipped at the room perimeter.
    box(walnut,0,-.18,0,20,.32,20);
    const colors=["#d9a779","#d09a69","#dba26d","#c79062"];
    for(let i=0;i<50;i++)for(let j=-4;j<51;j++){
      if((j-i)%8)continue;
      for(const horizontal of [true,false]){
        const x=horizontal?j:i,z=horizontal?i:j+1;
        const left=Math.max(x,0),right=Math.min(x+(horizontal?4:1),50);
        const back=Math.max(z,0),front=Math.min(z+(horizontal?1:4),50);
        if(right>left&&front>back)box(colors[(i+2*j+20)%4],(left+right)*.2-10,-.018,(back+front)*.2-10,
          (right-left)*.4-.012,.036,(front-back)*.4-.012);
      }
    }
    for(let i=0;i<3;i++){
      const edge=-3.56-.52*i;
      box(oak,0,.24*i+.12,(edge-10)/2,20,.24,edge+10);
      box(gold,0,.24*i+.2,edge,20,.07,.055);
    }
    this.apse.name="apse";this.scene.add(this.apse);
    {
    const {bar,pole,finish}=craft();
    // Rounded apse behind the chair.
    for(let i=-6;i<=6;i++){
      const a=i*.17,x=4.9*Math.sin(a),z=-4.77-4.9*Math.cos(a);
      bar(ivory,x,3.65,z,.88,5.86,.34,-a);
      for(let n=1;n<=3;n++)bar("#d4916c",x, .72+.32*n,z+.346,.86,.026,.035,-a);
      bar(brick,x,1.36,z+.185,.87,1.28,.31,-a);
      for(const h of [2.02,6.27])bar(oak,x,h,z+.17,.93,.14,.38,-a);
      if(i%4===0){
        const lx=x-.58*Math.sin(a),lz=z+.58*Math.cos(a);
        pole(walnut,lx,5.88,lz,.035,.81);
        pole("#ffdb8d",lx,5.27,lz,.154,.47);
        for(const h of [5,5.54])pole(walnut,lx,h,lz,.2,.09);
        const glow=new T.PointLight("#ffbc59",3.5,2.6);glow.position.set(lx,5.26,lz);this.apse.add(glow);
      }
      solid(x,z,.98,.66);
    }
    this.apse.add(finish());
    }
    for(const s of sides){
      pot(s*8.23,.72,-7.65);solid(s*8.23,-7.65,1,1);
    }
    // Flanking groups have their own aisle, facing inwards.
    const desk=(x:number,z:number,face:number,chair=false)=>{
      const y=chair?.72:0,w=chair?3.2:1.68;
      const dx=Math.sin(face),dz=Math.cos(face),side=Math.abs(dx)>.5;
      function part(c:string,u:number,v:number,t:number,a:number,b:number,d:number){
        bar(c,x+dz*u+dx*t,y+v,z-dx*u+dz*t,a,b,d,face);
      }
      part(oak,0,.55,0,w-.12,1.1,.86);
      part(walnut,0,.11,0,w,.19,1.01);
      part(gold,0,1.15,0,w+.012,.14,1.13);
      part(walnut,0,.62,.435,w-.31,.73,.045);
      part(oak,0,.62,.465,w-.4,.63,.036);
      solid(x,z,side?1.13:w,side?w:1.13);
      shade.ellipse(x,y,z,side?1.21:w*.91,side?w*.91:1.21);
      part("#fff3d8",-.08,1.236,0,.49,.025,.41);
      part(stone,0,1.32,.44,.55,.2,.06);
      pole("#bdd5d6",x+dz*.53,y+1.37,z-dx*.53,.107,.29,.088);
      pole("#7c989e",x+dz*.53,y+1.521,z-dx*.53,.084,.014);
      const mx=x-dz*.54,mz=z+dx*.54;
      pole(dark,mx,y+1.265,mz,.108,.07);
      add(new T.CylinderGeometry(.025,.025,.35,10).rotateX(-.58).rotateY(face),dark,mx-dx*.09,y+1.43,mz-dz*.09);
      pole(dark,mx-dx*.19,y+1.614,mz-dz*.19,.054,.13);
      if(chair){
        pole(walnut,x+.99,y+1.25,z,.22,.07);
        part(walnut,.95,1.38,-.15,.09,.09,.55);
        add(new T.CylinderGeometry(.11,.11,.36,12).rotateZ(Math.PI/2),walnut,x+.96,y+1.395,z+.045);
        add(new T.CircleGeometry(.27,12),gold,x,y+.62,z+.49);
      }
      const dist=chair?1.73:1.28,seatY=y+.65;
      const sx=x-dx*dist,sz=z-dz*dist;
      for(const u of [-.34,.34])for(const t of [-.31,.31])part(walnut,u,.32,t-dist,.083,.64,.083);
      part(walnut,0,.55,-dist,.91,.13,.83);
      part(chair?"#ae6242":green,0,.64,-dist,.88,.1,.8);
      part(walnut,0,1.11,-dist-.38,.92,chair?1.75:1.11,.16);
      part(chair?"#be8058":green,0,1.16,-dist-.28,.78,chair?1.40:.88,.12);
      solid(sx,sz,.92,.92);shade.ellipse(sx,y,sz,.86,.86);
      for(const s of sides)part(walnut,s*.44,.89,-dist,.075,.105,.73);
      this.seats.push({kind:chair?"chair":"delegate",x:sx,z:sz,seatY,facing:face});
    };
    desk(0,-5.54,0,true);
    for(const s of sides){
      box(oak,s*2.65,1.22,-5.64,2,1,.91);
      box(walnut,s*2.65,1.21,-5.17,1.73,.78,.046);
      box(oak,s*2.65,1.21,-5.14,1.55,.63,.04);
      shade.ellipse(s*2.65,.72,-5.64,1.54,.98);
      box(gold,s*2.65,1.77,-5.64,2.02,.1,1.02);
      solid(s*2.65,-5.64,2.02,1.02);
    }
    for(let j=-1;j<=1;j++){
      desk(j*1.73,.73,Math.PI);
      for(const s of sides)desk(s*(4.67-.26*j*j),-1.12+j*1.73,-s*Math.PI/2);
    }
    function fence(a:Pick<ReturnType<typeof craft>,"box">,x:number,z:number,w:number){
      a.box(walnut,x,.12,z,w,.22,.18);a.box(oak,x,1.11,z,w,.15,.21);
      for(let n=0;n<=Math.floor(w/.28);n++)a.box(oak,x-w/2+n*.28,.59,z,.084,.96,.115);
    }
    const movable=craft();fence(movable,0,gateZ,2*opening-.12);
    for(const s of sides){
      movable.box(walnut,s*.599,.59,gateZ+.11,1.15,.86,.09);
      movable.box(oak,s*.599,.59,gateZ+.18,1.02,.73,.07);
      movable.pole(gold,s*.15,.83,gateZ+.252,.043,.21);
    }
    this.door=movable.finish();this.scene.add(this.door);
    for(const s of sides){
      const w=10-opening;
      fence({box},s*(opening+w/2),gateZ,w);
      solid(s*(opening+w/2),gateZ,w,.22);
      box(walnut,s*opening,.66,gateZ,.24,1.32,.25);
      pole(gold,s*opening,1.34,gateZ,.19,.09);
    }
    this.scene.add(finish(),shade.finish());
    for(let i=0;i<4;i++){
      const wall=craft();
      for(const s of sides){
        const opening=i===2?1.24:0,w=10-opening,x=s*(opening+w/2);
        wall.box(ivory,x,3.31,-10.16,w,6.62,.32);
        wall.masonry(x,-9.93,w,0,5);
        wall.box(oak,x,1.56,-9.91,w,.135,.22);
        if(i===2)wall.box(walnut,s*1.24,1.58,-9.94,.18,3.16,.37);
        for(const u of i===0?[6.6]:[3.32,7.46])wall.arch(s*u,1.85,-9.9,.83,2.53,"#fff9dc",walnut);
        wall.box(walnut,s*5.1,3.84,-9.82,.23,.25,.38);
        wall.pole("#ffdc89",s*5.1,3.96,-9.58,.184,.52);
        for(const h of [3.68,4.24])wall.pole(walnut,s*5.1,h,-9.58,.208,.072);
      }
      if(i===2)wall.box(ivory,0,4.87,-10.16,2.48,3.5,.32);
      wall.box(oak,0,6.4,-9.96,20,.24,.41);
      const m=wall.finish();m.rotation.y=i*Math.PI/2;this.scene.add(m);this.walls.push(m);
    }
  }
  view(camera:T.Vector3,allowed:boolean){
    this.door.visible=!allowed;
    this.apse.visible=camera.z> -5.8;
    this.walls.forEach((wall,i)=>wall.visible=-(i%2?camera.x:camera.z)*(i<2?1:-1)<9.8);
  }
  nearest(p:T.Vector3,allowed:boolean){
    let best:Seat|null=null,dist=1.72;
    for(const seat of this.seats){
      if(!allowed||p.z>=gateZ)continue;
      const d=Math.hypot(p.x-seat.x,p.z-seat.z);
      if(d<dist){best=seat;dist=d}
    }
    return best;
  }
  move(p:T.Vector3,dx:number,dz:number,allowed:boolean){
    if(!allowed)p.z=Math.max(p.z,gateZ+.41);
    slideRoom(p,dx,dz,allowed?this.solids:[...this.solids,gate],10,10);
    if(!allowed)p.z=Math.max(p.z,gateZ+.41);
    return !allowed&&dz<0&&Math.abs(p.x)<1.6&&p.z<gateZ+.85;
  }
}
