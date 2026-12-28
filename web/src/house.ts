import * as T from "three";
import type {Plot} from "./types";
import {BRICKS_PER_FLOOR} from "./family";

// 60 × 60 perimeter, corners counted once. Leave a 10 × 34 doorway.
const ring=Array.from({length:236},(_,i)=>{
  const side=Math.floor(i/59),p=(i%59-29.5)*.19,r=29.5*.19;
  return {x:[p,r,-p,-r][side],z:[-r,p,r,-p][side],side};
});
const lower=ring.filter(p=>p.side!==2||Math.abs(p.x)>.95);
export function brickMatrix(i:number){
  const top=i>=lower.length*34,course=top?ring:lower;
  const n=top?i-lower.length*34:i;
  const {x,z,side}=course[n%course.length];
  const y=.174+(.088*(Math.floor(n/course.length)+(top?34:0)));
  return new T.Matrix4().makeRotationY(side*Math.PI/2).scale(new T.Vector3(.248,.252,.25)).setPosition(x,y,z);
}
function box(parent:T.Object3D,color:string,w:number,h:number,d:number,x:number,y:number,z:number){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
  m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
}
export class House {
  readonly shell=new T.Group();
  readonly sign=new T.Group();
  readonly door=new T.Group();
  readonly room=new T.Scene();
  private board=document.createElement("canvas");
  private texture=new T.CanvasTexture(this.board);
  constructor(scene:T.Scene){
    const s=this.shell;
    scene.add(s);s.visible=false;s.name="fam-house";
    box(s,"#44594d",12,.34,12,0,5.97,0);
    box(s,"#f5e2bc",11.7,.18,11.7,0,5.74,0);
    for(const x of [-1,1])box(this.door,"#805139",.18,3.17,.25,x,1.71,5.65);
    box(this.door,"#805139",2.2,.18,.28,0,3.16,5.65);
    box(this.door,"#364841",1.86,3,.07,0,1.63,5.5);
    box(this.door,"#f6cc74",.09,.48,.12,.6,1.53,5.62);
    s.add(this.door,this.sign);
    this.sign.name="local-store-sign";
    this.sign.visible=false;
    this.board.width=1024;this.board.height=192;
    this.texture.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(5.6,1.05),new T.MeshBasicMaterial({map:this.texture}));
    face.position.set(0,4.13,5.86);this.sign.add(face);
    box(this.sign,"#173f36",5.76,1.2,.16,0,4.13,5.77);
    const room=this.room;
    room.background=new T.Color("#e4edea");
    room.add(new T.HemisphereLight(0xfffcf3,0xe4ddca,2));
    const sun=new T.DirectionalLight(0xffefd2,1.65);sun.position.set(6,10,3);room.add(sun);
    for(let i=0;i<26;i++)box(room,i%2?"#dfba91":"#e7c69e",25.98,.12,.995,0,-.06,i-12.5);
    box(room,"#f5eddb",26,5,.2,0,2.5,-13);
    for(const x of [-13,13])box(room,"#dce7da",.2,5,26,x,2.5,0);
    for(const x of [-9,-3,3,9]){
      box(room,"#7b604b",4.6,3,.15,x,2.75,-12.8);
      for(const dx of [-1.08,1.08])box(room,"#b6e1ed",2.05,2.6,.18,x+dx,2.75,-12.77);
    }
    for(const x of [-7,7])box(room,"#779282",12,1,.2,x,.5,13);
    box(room,"#286952",2,.04,1.8,0,.015,12);
  }
  update(plot:Plot,amount:number,label:string){
    this.shell.position.set(plot.x,0,plot.z);
    this.shell.visible=amount===BRICKS_PER_FLOOR;
    this.sign.visible=this.shell.visible&&!!label;
    if(this.sign.userData.label===label)return;
    this.sign.userData.label=label;
    const ctx=this.board.getContext("2d")!;
    ctx.fillStyle="#174a3f";ctx.fillRect(0,0,1024,192);
    ctx.textAlign="center";ctx.fillStyle="#fffbea";ctx.font="bold 81px sans-serif";
    ctx.fillText(label,512,97,970);ctx.font="40px sans-serif";ctx.fillText("눌러서 QR 쿠폰 받기",512,162);
    this.texture.needsUpdate=true;
  }
}
