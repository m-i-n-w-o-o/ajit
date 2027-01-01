import {test,assert,methods,src} from './checks326.mjs';
import {at,stunt,length} from '../src/tracks.ts';
import * as T from "three";
test('334 rider camera follows tangent and normal through inversion',()=>{
 const v=a=>new T.Vector3().copy(a),c=new T.PerspectiveCamera();
 const ride=methods('arena.ts','  camera(c:', '\n}',{at,vec:v});
 ride.route=stunt;
 for(let i=0;i<=200;i++){
   ride.t=i*length/200;
   const f=at(stunt,ride.t);ride.camera(c,v(f.p));
   assert(c.getWorldDirection(new T.Vector3()).dot(f.t)>.999);
   assert(new T.Vector3(0,1,0).applyQuaternion(c.quaternion).dot(f.n)>.99);
   assert(Math.abs(c.position.clone().sub(f.p).dot(f.n)-1.25)<1e-8);
 }
 assert(src('arena.ts').includes('this.player.root.visible=true'));
});
