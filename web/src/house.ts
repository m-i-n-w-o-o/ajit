import {DY,LAYER,floorY} from "./grid";
import * as T from "three";
import type {Plot} from "./types";
import {BRICKS_PER_FLOOR} from "./family";

function box(parent:T.Object3D,color:string,w:number,h:number,d:number,x:number,y:number,z:number){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
  m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
}
export const ROOM_HALF=22;
export class House {
  readonly shell=new T.Group();
  readonly sign=new T.Group();
  readonly door=new T.Group();
  readonly roomScene=new T.Scene();
  private roof=new T.Group();
  private board=document.createElement("canvas");
  private texture=new T.CanvasTexture(this.board);
  constructor(scene:T.Scene){
    const s=this.shell;
    scene.add(s);s.visible=false;s.name="fam-house";
    s.add(this.roof);
    box(this.roof,"#44594d",12,.34,12,0,5.97,0);
    box(this.roof,"#f5e2bc",11.7,.18,11.7,0,5.74,0);
    for(const x of [-1,1])box(this.door,"#805139",.18,3.17,.25,x,1.71,5.65);
    box(this.door,"#805139",2.2,.18,.28,0,3.16,5.65);
    box(this.door,"#364841",1.86,3,.07,0,1.63,5.5);
    box(this.door,"#f6cc74",.09,.48,.12,.6,1.53,5.62);
    s.add(this.door,this.sign);
    this.sign.name="local-store-sign";
    this.sign.visible=false;
    this.board.width=1024;this.board.height=192;
    this.texture.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(5.6,1.05),new T.MeshBasicMaterial({map:this.texture,side:T.FrontSide,toneMapped:false}));
    const back=face.clone();
    face.position.set(0,4.13,5.86);
    back.position.set(0,4.13,5.68);back.rotation.y=Math.PI;
    this.sign.add(face,back);
    box(this.sign,"#173f36",5.76,1.2,.16,0,4.13,5.77);
    const room=this.roomScene;
    room.background=new T.Color("#e4edea");
    room.add(new T.HemisphereLight(0xfffcf3,0xe4ddca,2));
    const sun=new T.DirectionalLight(0xffefd2,1.65);sun.position.set(6,10,3);room.add(sun);
    const h=ROOM_HALF;
    for(let i=0;i<2*h;i++)box(room,i%2?"#dfba91":"#e7c69e",2*h,.12,1,0,-.06,i-h+.5);
    box(room,"#f5eddb",2*h,5,.2,0,2.5,-h);
    for(const x of [-h,h])box(room,"#dce7da",.2,5,2*h,x,2.5,0);
    for(let x=-18;x<=18;x+=6){
      box(room,"#7b604b",4.6,3,.15,x,2.75,-h+.2);
      for(const dx of [-1.08,1.08])box(room,"#b6e1ed",2.05,2.6,.18,x+dx,2.75,-h+.23);
    }
    for(const sign of [-1,1])box(room,"#779282",h-1,1,.2,sign*(h+1)/2,.5,h);
    box(room,"#286952",2,.04,1.8,0,.015,h-1);
  }
  paintRoof(color?:string){
    const top=this.roof.children[0] as T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>;
    top.material.color.set(color??"#44594d");
  }
  showRoof(visible:boolean){this.roof.visible=visible}
  update(plot:Plot,amount:number,label:string,cells:number[]){
    const levels=cells.reduce((h,id)=>Math.max(h,1+Math.floor(id/LAYER)),0);
    this.roof.position.y=Math.max(0,floorY+levels*DY-5.65);
    this.shell.position.set(plot.x,0,plot.z);
    this.shell.visible=amount>=BRICKS_PER_FLOOR;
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
