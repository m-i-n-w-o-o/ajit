import * as T from "three";
import {ChibiCharacter,CHARACTER_HEIGHT} from "./character";
import {stage} from "./fitting";
import {wardrobe} from "./wardrobe";

type Selection={gender:number;skin:number;hair:number;face:number;top:number;pants:number;shoes:number};
const framing={height:.69,pitch:T.MathUtils.degToRad(16)};
export function starter(s:Selection){
  const w=wardrobe();
  Object.assign(w,{skin:s.skin,hair:s.hair,face:s.face});
  w.owned=[396+s.top,398+s.pants,400+s.shoes];
  w.owned.forEach((id,i)=>{const slot=[1,11,0][i];w.selected[slot]=id;w.equipped[slot]=true});
  return w;
}

export class Studio{
  private scene=stage();
  private camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  private dolls=[new ChibiCharacter("male",false),new ChibiCharacter("female",false)];
  readonly ready=Promise.all(this.dolls.map(d=>d.ready));
  private doll=this.dolls[0];
  private renderer:T.WebGLRenderer;
  private yaw=0;
  private pitch=0;
  private frame=0;
  private last=0;
  constructor(private canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.camera.position.z=5;
    let drag:{id:number;x:number;y:number}|undefined;
    canvas.onpointerdown=e=>{
      if(drag)return;
      canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      this.yaw+=(e.clientX-drag.x)*Math.PI*2/canvas.clientWidth;
      this.pitch=T.MathUtils.clamp(this.pitch+(e.clientY-drag.y)*.009,-framing.pitch,framing.pitch);
      drag.x=e.clientX;drag.y=e.clientY;
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=undefined};
  }
  wear(s:Selection){
    this.doll.root.removeFromParent();
    this.doll=this.dolls[s.gender];this.scene.add(this.doll.root);
    this.doll.wear(starter(s));
    cancelAnimationFrame(this.frame);this.draw(performance.now());
  }
  private draw=(time:number)=>{
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(w&&h){
      const r=CHARACTER_HEIGHT/(2*framing.height);
      if(this.canvas.width!==Math.floor(w*this.renderer.getPixelRatio())||this.canvas.height!==Math.floor(h*this.renderer.getPixelRatio()))this.renderer.setSize(w,h,false);
      Object.assign(this.camera,{left:-r*w/h,right:r*w/h,top:r,bottom:-r});
      this.camera.position.set(0,CHARACTER_HEIGHT/2+5*Math.sin(this.pitch),5*Math.cos(this.pitch));
      this.camera.lookAt(0,CHARACTER_HEIGHT/2,0);this.camera.updateProjectionMatrix();
      this.doll.root.rotation.y=this.yaw;
      this.doll.update(Math.min(.05,(time-this.last)/1000),time,0,true);
      this.renderer.render(this.scene,this.camera);this.last=time;
    }
    this.frame=requestAnimationFrame(this.draw);
  };
  dispose(){
    cancelAnimationFrame(this.frame);
    const c=this.canvas;
    c.onpointerdown=c.onpointermove=c.onpointerup=c.onpointercancel=c.onlostpointercapture=null;
    for(const d of this.dolls)d.root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose()});
    this.frame=0;this.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss();
  }
}
