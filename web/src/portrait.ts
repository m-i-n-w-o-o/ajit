import * as T from "three";
import {ChibiCharacter,type EmoteName,type Gender} from "./character";
import type {Wardrobe} from "./wardrobe";

// Render an idle copy into the HUD canvas. No extra animation loop or WebGL context.
export class Portrait {
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera(-.72,.72,.72,-.72,.1,10);
  private doll:ChibiCharacter;
  private last="";
  constructor(private renderer:T.WebGLRenderer,private gender:Gender){
    this.doll=new ChibiCharacter(gender);
    const sun=new T.DirectionalLight(0xfff1d4,2.25);
    sun.position.set(-2,4,5);
    this.scene.background=new T.Color("#c2cf9c");
    this.scene.add(this.doll.root,sun,new T.HemisphereLight(0xfff8e9,0xffdeb9,2));
  }
  async refresh(outfit:Wardrobe,canvas=document.querySelector<HTMLCanvasElement>("#portrait")!,operator=false,motion?:{name:EmoteName;age:number}){
    const key=JSON.stringify([operator,outfit.selected,outfit.equipped,outfit.skin,outfit.face,outfit.hairStyle,outfit.hairColor,outfit.eyes,outfit.eyeColor,outfit.mouth,outfit.faceShape]);
    if(key===this.last&&canvas.id==="portrait")return;
    this.last=key;
    await this.doll.ready;
    if(this.last!==key)return;
    this.doll.setOperator(operator);
    this.doll.wear(outfit);
    if(motion)this.doll.playEmote(motion.name,0);
    else this.doll.trigger("idle");
    this.doll.update(motion?.age??0,motion?.age??0,0,true);
    const cap=outfit.equipped[3]&&outfit.selected[3]>=0;
    const full=canvas.id==="mannequin"||canvas.classList.contains("full-body");this.scene.background=new T.Color(full?"#ede4d3":"#c2cf9c");
    const platform=canvas.classList.contains("on-stone");
    const plinth=new T.Mesh(new T.CylinderGeometry(.84,.9,.12,48),new T.MeshStandardMaterial({color:"#dcc6a8"}));
    plinth.position.y=-.06;
    if(platform)this.scene.add(plinth);
    const radius=full?1.32:cap?.84:.72;
    const y=full?1.14:operator?1.56:(this.gender==="female"?1.45:1.41)+(cap?.11:0);
    const c=this.camera;
    Object.assign(c,{left:-radius,right:radius,top:radius,bottom:-radius});
    c.position.set(0,y+(platform?1:0),5);c.lookAt(0,y,0);c.updateProjectionMatrix();
    const n=canvas.width,ctx=canvas.getContext("2d")!;
    const target=new T.WebGLRenderTarget(n,n,{colorSpace:T.SRGBColorSpace});
    const prev=this.renderer.getRenderTarget();
    try{
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene,c);
      const bytes=new Uint8Array(n*n*4),image=ctx.createImageData(n,n);
      this.renderer.readRenderTargetPixels(target,0,0,n,n,bytes);
      for(let row=0;row<n;row++)image.data.set(bytes.subarray(row*n*4,(row+1)*n*4),(n-1-row)*n*4);
      ctx.putImageData(image,0,0);
    }finally{plinth.removeFromParent();plinth.geometry.dispose();plinth.material.dispose();this.renderer.setRenderTarget(prev);target.dispose()}
  }
}
