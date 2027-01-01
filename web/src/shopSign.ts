import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import type {Service} from "./plaza";

export const fascias={
  shop:["상점","#DD6F4C","M12 39H88L77 81H23ZM27 37L43 15M73 37L57 15M37 52V69M50 52V69M63 52V69"],
  bank:["은행","#3E7B64","M10 34L50 13L90 34ZM24 46V71M50 46V71M76 46V71M14 83H86"],
  estate:["부동산","#3F5D88","M9 47L50 12L91 47M22 41V83H40V59H60V83H78V41"],
  auction:["경매장","#6C5C97","M16 78L52 42M33 29L50 12L80 42L63 59ZM42 82H89M31 30L51 10M61 61L82 40"],
  furniture:["가구점","#8C603E","M24 46V17H76V46ZM17 59H83M27 60L22 84M73 60L78 84M26 45V57M74 45V57"],
  beauty:["외모상점","#98688F","M50 72V91M43 91H57M50 10C12 10 12 70 50 70C88 70 88 10 50 10ZM41 42L53 28"]
} as const;
export function shopSign(service:Service,renderer?:T.WebGLRenderer){
  const [label,color,path]=fascias[service],large=service==="shop"||service==="bank";
  const w=large?8.9:6.55,h=w/4,g=new T.Group();
  g.name="fascia-"+service;g.position.set(0,large?4.31:4.06,large?6.52:4.75);
  const mat=(color:string)=>new T.MeshStandardMaterial({color,roughness:.91,metalness:0});
  function box(c:string,x:number,y:number,z:number,width:number,height:number,d:number){
    const m=new T.Mesh(new RoundedBoxGeometry(width,height,d,2,.036),mat(c));
    m.position.set(x,y,z);g.add(m);
  }
  box(color,0,0,0,w,h,.16);
  const trim="#bd916a";
  for(const s of [-1,1]){
    box(trim,0,s*(h/2-.035),.08,w,.07,.08);
    box(trim,s*(w/2-.035),0,.08,.07,h,.08);
  }
  for(let j=0;j<16;j++)box(color,((j+.5)/16-.5)*w,-h/2-.07,.05,w/16-.018,.16,.55);
  const c=document.createElement("canvas");c.width=2048;c.height=512;
  const ctx=c.getContext("2d")!;
  ctx.lineWidth=8;ctx.lineCap=ctx.lineJoin="round";ctx.strokeStyle=ctx.fillStyle="#fff0d0";
  ctx.shadowColor="#482614";ctx.shadowBlur=6;ctx.shadowOffsetY=10;
  ctx.save();ctx.translate(label.length===2?237:88,54);ctx.scale(4,4);ctx.stroke(new Path2D(path));ctx.restore();
  ctx.font='900 344px ui-rounded,"Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif';
  ctx.textAlign="center";ctx.textBaseline="middle";
  const text=label.length>2?label:[...label].join(" ");
  ctx.fillText(text,1245,232,1340);
  ctx.shadowColor="transparent";ctx.fillStyle="#fff5dc";
  ctx.fillText(text,1245,225,1340);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=renderer?.capabilities.getMaxAnisotropy()||8;
  const ink=mat("#ffffff");ink.map=map;ink.transparent=true;ink.alphaTest=.08;
  const face=new T.Mesh(new T.PlaneGeometry(w,h),ink);
  face.position.z=.08+.06;g.add(face);
  return g;
}
