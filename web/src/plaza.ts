import {courses} from "./traversal";
import {sites} from "./frontage";
import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export type Service="shop"|"bank"|"estate"|"auction"|"furniture";
export function lettering(text:string,w:number,h:number,bg:string,fg="#ffffff"){
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=Math.round(512*h/w);
  const c=canvas.getContext("2d")!;
  c.fillStyle=bg;c.fillRect(0,0,512,canvas.height);
  c.font="bold "+Math.floor(canvas.height*.62)+"px system-ui, sans-serif";
  c.textAlign="center";c.textBaseline="middle";c.fillStyle=fg;
  c.fillText(text,256,canvas.height*.51,464);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,toneMapped:false,side:T.FrontSide}));
  m.userData.text=text;
  return m;
}

// Bake fixed architecture into a single vertex-coloured mesh per building.
function architecture(){
  const parts:T.BufferGeometry[]=[];
  function add(source:T.BufferGeometry,color:string,x:number,y:number,z:number){
    const g=source.index?source.toNonIndexed():source;
    g.deleteAttribute("uv");g.translate(x,y,z);g.computeVertexNormals();
    const tint=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let n=0;n<colors.length;n+=3)tint.toArray(colors,n);
    g.setAttribute("color",new T.BufferAttribute(colors,3));parts.push(g);
  }
  const box=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
  function finish(){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide}));
    mesh.receiveShadow=mesh.castShadow=true;
    return mesh;
  }
  return {add,box,finish};
}

export function gate(){
  const {box,add,finish}=architecture();
  const group=new T.Group();group.name="suwon-gate";group.position.set(0,.04,-24);
  const tile="#364757",red="#a74330",jade="#29695d";
  // Two masonry abutments support a barrel vault with a clear central passage.
  for(const s of [-1,1]){
    box("#9c9586",s*7.15,2.2,0,9.7,4.4,6);
    for(let row=0;row<6;row++)for(let i=0;i<9;i++){
      const x=2.83+i*1.07;
      for(const side of [-1,1])box(["#c8bdae","#b2ac9f","#dad1bd"][(i*7+row)%3],s*x,.365+row*.73,side*3,1.045,.7,.13);
    }
  }
  const arch=new T.Shape();
  arch.moveTo(-2.3,4.4);arch.lineTo(-2.3,2.05);
  arch.absarc(0,2.05,2.3,Math.PI,0,true);arch.lineTo(2.3,4.4);arch.closePath();
  add(new T.ExtrudeGeometry(arch,{depth:6,bevelEnabled:false}),"#d4c8b6",0,0,-3);
  box("#ddd2ba",0,4.48,0,24,.24,6.5);
  for(let i=-11;i<=11;i++)if(Math.abs(i)>7)box("#aaa799",i,4.95,0,.82,.76,6.25);
  for(let level=0;level<2;level++){
    const y=4.6+level*3.15,w=14-level*2;
    box("#fcddb0",0,y+1,0,w-1,2,4.3);
    for(const sign of [-1,1]){
      for(let i=-3;i<=3;i++){
        const x=i*(w-1)/6;
        box(red,x,y+1,sign*2.33,.28,2.05,.32);
        for(const dx of [-.32,0,.32])box(jade,x+dx,y+1.86,sign*2.57,.22,.26,.84);
        if(i<3){
          box("#34534a",x+(w-1)/12,y+.97,sign*2.17,1.38,1.27,.12);
          for(let j=-2;j<=2;j++)box(red,x+(w-1)/12+j*.24,y+.97,sign*2.25,.055,1.24,.07);
        }
      }
      box(red,0,y+.36,sign*2.45,w,.14,.19);
    }
    box(jade,0,y+2,0,w+1,.3,6);
    // Layered tile courses taper towards the ridge and turn up at the eaves.
    for(let k=0;k<9;k++){
      const width=w+3-k*1.04,depth=8-k*.88;
      const strip=new T.BoxGeometry(width,.22,depth,24,1,4);
      const p=strip.attributes.position;
      for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.59*(1-k/9)*Math.pow(2*p.getX(i)/width,4));
      add(strip,k%2?tile:"#465968",0,y+2.19+.14*k,0);
    }
    box(tile,0,y+3.42,0,w-4,.26,.43);
  }
  group.add(finish());
  const plaque=lettering("수 원 화 성",4.3,1.04,"#19382d","#ffe3ac");
  plaque.position.set(0,5.65,2.85);group.add(plaque);
  return group;
}

export function estate(title="아지트 부동산",trim="#345f59"){
  const {box,finish}=architecture();
  const group=new T.Group();group.name="estate";group.position.set(sites.estate[0],.04,sites.estate[1]);
  box("#efdcc3",0,2,0,11,4,8);
  box(trim,0,4.17,0,11.6,.34,8.6);
  box("#f8f0de",0,4.46,0,10.9,.24,7.92);
  for(const [i,c] of courses.entries())box(i%2?trim:"#52665d",0,c.top-.075,0,2*c.hx,.15,2*c.hz);
  for(const x of [-3.32,0,3.32]){
    box("#476262",x,1.50,4.09,2.92,2.78,.11);
    box("#a3dce0",x,1.6,4.23,2.69,2.34,.1);
    box("#f7f1e1",x,1.6,4.34,.095,2.34,.05);
    if(x)box("#669359",x,.26,4.62,3,.32,.44);
  }
  for(let i=-12;i<=12;i++)box(i%2?"#f8f2d7":trim,i*.44,3.05,4.55,.44,.22,1.02);
  group.add(finish());
  const sign=lettering(title,5.3,1,trim);sign.position.set(0,3.7,4.34);
  group.add(sign);
  return group;
}
