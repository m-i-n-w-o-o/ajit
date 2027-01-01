import {test,assert,methods} from './checks326.mjs';
import {plotPositions,signPose,signPosts} from '../src/plots.ts';
import {rotate} from '../src/frontage.ts';
import * as T from 'three';
test('327 sign, posts, collision and walkable top follow 50 plots and six footprints',()=>{
 const lots=plotPositions();
 const w=methods('world.ts','  private moveSign(','  paintPlot(',{signPose,signPosts,rotate});
 const board=new T.Group();
 board.userData={block:{},surface:{},posts:[new T.Group(),new T.Group()]};w.plotSigns=[board];
 for(const p of lots)for(const [hx,hz] of [[0,0],[3.5,3.5],[5.9,5.9],[7.5,7.5],[10,10],[10,4]]){
   const footprint=hx?{hx,hz}:undefined;
   const {x,z,yaw}=signPose(p,footprint),a=Math.abs(Math.sin(yaw)),b=Math.abs(Math.cos(yaw));
   const t=Math.hypot(p.x-x,p.z-z);
   assert((-x*Math.sin(yaw)-z*Math.cos(yaw))/Math.hypot(x,z)>.9999);
   if(hx)assert(t>=Math.min(hx/a,hz/b)+1.25-1e-6);
   const scale=hx?2:1;
   w.moveSign({...p,number:1},scale,footprint);
   for(const o of [board.userData.surface,board.userData.block]){
     assert.equal(o.x,x);assert.equal(o.z,z);assert.equal(o.yaw,yaw);assert.equal(o.w??o.hx,.76*scale);
   }
   for(const post of board.userData.posts){
     const r=Math.max(Math.abs(post.position.x-p.x),Math.abs(post.position.z-p.z));
     if(Math.abs(r-7)<.22)assert(post.position.y-.8*post.scale.y>=.279);
   }
   for(const o of lots){
     const X=x-o.x,Z=z-o.z,W=o===p?hx:7.11,D=o===p?hz:7.11;
     const R=.76*scale+.14;
     assert(Math.abs(X)>W+R*b+.13*a||Math.abs(Z)>D+R*a+.13*b||
       Math.abs(X*Math.sin(yaw)+Z*Math.cos(yaw))>W*a+D*b+.13||
       Math.abs(X*Math.cos(yaw)-Z*Math.sin(yaw))>W*b+D*a+R);
   }
 }
});
test('328 no post overlaps even the maximum label extent',()=>{
 for(const tier of [0,1,2])for(const length of [1,4,8,16])for(const scale of [1,2])
 for(const post of signPosts(scale)){
   assert(Math.abs(post.x)-post.width/2>1.52*scale*.906/2);
   assert(post.height<1.725);
 }
});
