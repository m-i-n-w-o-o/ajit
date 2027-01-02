import {BIKES,type Bike} from "./bikes";
import * as T from "three";
const V=T.Vector3;
type Point=[number,number,number];
const cocoa=0x513f3b,cream=0xffeac3;
export class Vehicle {
  root=new T.Group();
  crank=new T.Group();
  wheels:T.Group[]=[];
  private lastYaw?:number;
  readonly spec?:Bike;
  get motor(){return !!this.spec}
  constructor(readonly style:number){
    const bike=this.spec=BIKES[style-1],motor=!!bike;
    const paint=bike?.paint??0x56bda0;
    const [width,height,reach]=bike?.handGripOffset??[.26,1.045,.29];
    const mesh=(g:T.BufferGeometry,color:number,p:Point,parent=this.root)=>{
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color}));
      m.position.set(...p);parent.add(m);return m;
    };
    const tube=(a:Point,b:Point,r:number,c:number,parent=this.root)=>{
      const d=new V(...b).sub(new V(...a));
      const m=mesh(new T.CylinderGeometry(r,r,d.length(),10),c,a,parent);
      m.position.addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());
    };
    const oval=(p:Point,scale:Point,c:number)=>mesh(new T.SphereGeometry(1,18,12),c,p).scale.set(...scale);
    for(const sign of [-1,1]){
      const wheel=new T.Group();
      this.root.add(wheel);this.wheels.push(wheel);
      wheel.position.set(0,.34,sign*.61);
      const tyre=motor?.088:.045;
      for(const [r,w,c] of [[.34-tyre,tyre,cocoa],[.34-2*tyre,.024,cream]])
        mesh(new T.TorusGeometry(r,w,10,36),c,[0,0,0],wheel).rotation.y=Math.PI/2;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        tube([0,0,0],[0,.245*Math.sin(a),.245*Math.cos(a)],motor?.028:.011,0xcba989,wheel);
      }
      tube([-.086,0,0],[.086,0,0],.06,paint,wheel);
      tube([0,.34,sign*.61],[0,.68,sign===1?.39:0],.036,paint);
      if(motor)mesh(new T.TorusGeometry(.383,.054,10,24,2.3),paint,[0,.34,sign*.61]).rotation.set(.42,Math.PI/2,0);
    }
    tube([0,.34,-.61],[0,.37,.12],.033,paint);
    tube([0,.37,.12],[0,.72,0],.037,cocoa);
    tube([0,.37,.12],[0,.72,.38],.049,paint);
    tube([0,.63,0],[0,.72,.38],.032,cream);
    tube([0,.68,.39],[0,height,reach],.029,cocoa);
    tube([-width,height,reach],[width,height,reach],.027,cocoa);
    if(style===1)oval([0,.55,.41],[.22,.31,.07],paint);
    if(style===2)for(const s of [-1,1])oval([s*.22,.55,-.55],[.12,.16,.28],cocoa);
    if(style>=3)oval([0,.85,.50],[style===4?.245:.19,.18,.21],paint);
    if(style===4)oval([0,.997,.51],[.19,.14,.12],0x283654);
    oval([0,.675,-.04],[.16,.064,motor?.32:.17],cocoa);
    if(motor){
      oval([0,.72,-.55],[.215,.075,.38],cocoa);
      oval([0,.634,-.66],[.23,.094,.31],paint);
      oval([0,.72,-.89],[.115,.058,.055],0xe84439);
      for(const s of [-1,1])tube([0,.42,-.36],[s*.285,.42,-.36],.03,cocoa);
      oval([0,.64,.27],[.17,.19,.21],paint);
      oval([0,.434,.12],[.14,.15,.18],0x897571);
      oval([0,.79,.45],[.11,.11,.085],cream);
      tube([.12,.28,-.14],[.12,.4,-.8],.057,0xb3aaa4);
    }
    this.root.add(this.crank);this.crank.position.set(0,.37,bike?bike.footPos+.045:.12);
    for(const s of [-1,1]){
      tube([(width-.07)*s,height,reach],[(width+.07)*s,height,reach],.037,cream);
      tube([0,0,0],[.115*s,s*this.radius,0],.018,cocoa,this.crank);
      tube([.115*s,s*this.radius,0],[.235*s,s*this.radius,0],.024,cream,this.crank);
    }
  }
  get radius(){return this.motor?0:.085}
  park(){this.lastYaw=undefined;this.root.rotation.z=0}
  step(distance:number,yaw:number,dt:number){
    for(const w of this.wheels)w.rotation.x+=distance/.34;
    if(!this.motor)this.crank.rotation.x+=distance*2.6;
    const turn=Math.sin(yaw-(this.lastYaw??yaw));
    this.lastYaw=yaw;
    const lean=distance&&this.motor?T.MathUtils.clamp(-turn*2,-.25,.25):0;
    this.root.rotation.z=T.MathUtils.damp(this.root.rotation.z,lean,9,dt);
  }
}
