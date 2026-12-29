import * as T from "three";
export function choose(message:string,actions:string[],done:(i:number)=>void){
  const d=document.createElement("dialog");d.className="decision";
  const p=document.createElement("p");p.textContent=message;d.append(p);
  let value=-1;
  actions.forEach((label,i)=>{
    const b=document.createElement("button");b.textContent=label;b.onclick=()=>{value=i;d.close()};d.append(b);
  });
  d.onclose=()=>{d.remove();done(value)};
  document.body.append(d);d.showModal();
}
const axis=new T.Vector3(0,1,0);
export class Rope extends T.Group {
  private cord=new T.Group();
  private buckle=new T.Group();
  private hook=new T.Group();
  private start=0;
  constructor(){
    super();this.visible=false;this.add(this.cord,this.buckle,this.hook);
    const metal=new T.MeshStandardMaterial({color:"#d2d6d3",metalness:.42,roughness:.28});
    const ring=(group:T.Group,r:number,thickness:number)=>{
      const m=new T.Mesh(new T.TorusGeometry(r,thickness,10,24),metal);group.add(m);return m;
    };
    ring(this.hook,.092,.023).scale.y=1.42;
    const bolt=new T.Mesh(new T.CylinderGeometry(.062,.062,.19,6),metal);
    bolt.rotation.x=Math.PI/2;bolt.position.set(0,.092,-.07);this.hook.add(bolt);
    const belt=new T.Mesh(new T.CylinderGeometry(.285,.28,.106,32),new T.MeshStandardMaterial({color:"#844623"}));
    belt.scale.z=.88;this.buckle.add(belt);
    for(const side of [-1,1]){
      const loop=ring(this.buckle,.137,.025);loop.rotation.x=1.15;loop.position.set(side*.115,-.1,0);
    }
    ring(this.buckle,.049,.016).position.set(-.27,0,.08);
    for(let j=0;j<4;j++){
      const curve=new T.CatmullRomCurve3(Array.from({length:121},(_,i)=>{
        const a=i*Math.PI/5+j*Math.PI/2;
        return new T.Vector3(.018*Math.sin(a),i/120,.018*Math.cos(a));
      }));
      this.cord.add(new T.Mesh(new T.TubeGeometry(curve,180,.014,6),new T.MeshStandardMaterial({color:j%2?"#c45d38":"#ffdfad"})));
    }
  }
  tie(anchor:T.Vector3,yaw:number){
    this.hook.position.copy(anchor);this.hook.rotation.y=yaw;
    this.visible=true;this.start=performance.now();
  }
  follow(waist:T.Vector3,yaw:number,now:number){
    this.buckle.position.copy(waist);this.buckle.rotation.y=yaw;
    const start=this.buckle.localToWorld(new T.Vector3(-.27,0,.08));
    const dir=this.hook.position.clone().sub(start);
    this.cord.position.copy(start);
    this.cord.scale.y=dir.length()*T.MathUtils.smoothstep(now-this.start,0,350);
    this.cord.quaternion.setFromUnitVectors(axis,dir.normalize());
  }
}
