import {slabHalf} from "./traversal";
import {finished,STOREY,center,DX,DZ,DY,LAYER,floorY} from "./grid";
import * as T from "three";
import type {Plot} from "./types";
import {cozyRoom} from "./cozy";
import {slideRoom,activeGuards,stairBounds} from "./roomMotion";
import {stair,STEPS,pitch,decorate,cellAt,blank,type Layout} from "./decor";

export function disposePart(o:T.Object3D){
  if(o instanceof T.Mesh&&!o.userData.cached&&!(o instanceof T.InstancedMesh)){
    o.geometry.dispose();o.material.dispose();
  }
}
function box(parent:T.Object3D,color:string,w:number,h:number,d:number,x:number,y:number,z:number){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
  m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
}
export function ceiling(group:T.Group,color:string,base:number,layout:Layout,half=slabHalf,pitch=1.02){
  const h=base+STOREY-.09;
  const slab=(x:number,z:number,w:number,d:number)=>{
    if(w>.001&&d>.001)box(group,color,w,.18,d,x,h,z);
  };
  if(layout.hole===undefined){slab(0,0,2*half,2*half);return}
  const p=cellAt(layout.hole),x=p.x*pitch,z=p.z*pitch,a=pitch/2;
  // Exterior hatch is closed between passages. Interior stairwells stay open.
  if(group.name!=="ceiling"&&half===slabHalf){
    box(group,"#91734f",pitch,.12,pitch,x,h+.03,z);
    box(group,"#594c42",.32,.025,.08,x,h+.10,z);
  }
  for(const side of [-1,1]){
    slab((x+side*(half+a))/2,0,half-side*x-a,2*half);
    slab(x,(z+side*(half+a))/2,2*a,half-side*z-a);
  }
}
export class House {
  readonly shell=new T.Group();
  readonly sign=new T.Group();
  readonly roomScene=new T.Scene();
  private walls:T.Group[]=[];
  private solids:T.Box3[]=[];
  private guards:ReturnType<typeof stairBounds>=[];
  private risers:T.Box3[]=[];
  private roomKey="";
  cutaway(camera:T.Vector3){
    for(const wall of this.walls)wall.visible=camera.dot(wall.position)<wall.position.lengthSq();
  }
  slide(pos:T.Vector3,dx:number,dz:number,jump=false,flight=false){
    // Adjacent treads are walkable. Stop at the side of taller risers
    // unless the entire avatar can pass under the stringer.
    const blocked=this.risers.filter(b=>b.max.y>pos.y+.32&&b.min.y<pos.y+2.10);
    slideRoom(pos,dx,dz,[...this.solids,...blocked,...(flight?[]:activeGuards(this.guards,pos.y,jump))],this.halfX,this.halfZ);
  }
  halfX=10
  halfZ=10
  resize(cells:number[]){
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
    for(const id of cells){
      const {x,z}=center(id);
      l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,z);t=Math.max(t,z);
    }
    const half=(span:number)=>Math.max(3.5,Math.min(10,span/Math.SQRT2));
    this.halfX=half(r-l+DX);this.halfZ=half(t-b+DZ);

  }
  private roof=new T.Group();
  private fixtures=new T.Group();
  private furnishings=new T.Group();
  private roofColor="#44594d";
  private signature="";
  showRoom(layout:Layout){
    const signature=JSON.stringify([layout,this.halfX,this.halfZ]);
    if(this.roomKey===signature)return;
    this.roomKey=signature;
    this.furnishings.traverse(disposePart);
    const underside=new T.Group();underside.name="ceiling";
    ceiling(underside,"#e9e4da",0,layout,this.halfX,pitch(this.halfX));
    // Only the underside is visible; the overhead camera sees the room through it.
    for(const face of underside.children)if(face instanceof T.Mesh){
      face.geometry.clearGroups();
      face.geometry.setDrawRange(18,6);
    }
    this.furnishings.clear();this.furnishings.add(underside);this.roomScene.add(this.furnishings);
    this.walls=cozyRoom(this.furnishings,layout,this.halfX,this.halfZ);
    this.solids=decorate(this.furnishings,layout,this.halfX);
    for(const bounds of this.solids){
      const c=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
      const shadow=new T.Mesh(new T.PlaneGeometry(size.x+.55,size.z+.55),new T.MeshBasicMaterial({
        transparent:true,depthWrite:false,map:this.contact,opacity:.38}));
      shadow.rotation.x=-Math.PI/2;shadow.position.set(c.x,.012,c.z);this.furnishings.add(shadow);
    }
    const stride=pitch(this.halfX);
    this.guards=stairBounds(layout.items.filter(v=>stair(v.id)),stride,STOREY/STEPS,this.halfX,this.halfZ);
    this.risers=layout.items.filter(v=>stair(v.id)).map(v=>{
      const y=v.step*STOREY/STEPS;
      return new T.Box3().setFromCenterAndSize(new T.Vector3(v.x*stride,y-.27,v.z*stride),
        new T.Vector3(stride*.88,.54,stride*.88));
    });
    if(layout.hole!==undefined){
      const {x,z}=cellAt(layout.hole),d=pitch(this.halfX);
      for(const a of [-1,1]){
        box(this.furnishings,"#997954",.09,.1,d,x*d+a*d/2,STOREY-.1,z*d);
        box(this.furnishings,"#997954",d,.1,.09,x*d,STOREY-.1,z*d+a*d/2);
      }
    }
  }
  ceilings(levels:number,layouts:Layout[]){
    const sig=levels+JSON.stringify(layouts);
    if(sig===this.signature)return;
    this.signature=sig;
    for(const c of this.roof.children)if(c instanceof T.Mesh){c.geometry.dispose();c.material.dispose()}
    this.fixtures.traverse(disposePart);
    this.roof.clear();this.fixtures.clear();
    for(let i=0;i<levels;i++){
      const layout=layouts[i]??blank(),base=floorY+i*STOREY;
      decorate(this.fixtures,layout,5.6,true,base);
      ceiling(this.roof,this.roofColor,base,layout);
    }
  }
  private contact=(()=>{
    const c=document.createElement("canvas");c.width=c.height=64;
    const ctx=c.getContext("2d")!,gradient=ctx.createRadialGradient(32,32,4,32,32,32);
    gradient.addColorStop(0,"#70401a");gradient.addColorStop(1,"#70401a00");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
  })();
  private board=document.createElement("canvas");
  private texture=new T.CanvasTexture(this.board);
  constructor(scene:T.Scene){
    const s=this.shell;
    scene.add(s);s.visible=false;s.name="fam-house";
    this.roof.name="roof";s.add(this.roof);
    this.fixtures.name="facade";s.add(this.fixtures);
    s.add(this.sign);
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
    room.background=new T.Color("#f4e9d4");
    room.add(new T.HemisphereLight(0xfff7e9,0xe6d5bd,1.8));
    const sun=new T.DirectionalLight(0xffedce,1.6);sun.position.set(6,10,3);room.add(sun);
  }
  paintRoof(color?:string){
    this.roofColor=color??"#44594d";
    for(const top of this.roof.children)if(top instanceof T.Mesh)top.material.color.set(this.roofColor);
  }
  showRoof(visible:boolean){
    this.roof.visible=true;this.fixtures.visible=visible;
  }
  update(plot:Plot,amount:number,label:string,cells:number[]){
    const levels=finished(cells);

    this.shell.position.set(plot.x,0,plot.z);
    this.shell.visible=levels>0;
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
