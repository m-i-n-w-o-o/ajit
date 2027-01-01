import {test,assert,src} from './checks326.mjs';
import {flightVelocity} from '../src/traversal.ts';
import {stripTypeScriptTypes} from 'node:module';
test("337 pad orbits while travel and body keep their heading",()=>{
 const main=src('main.ts');
 const motion=new Function("input","ui","dt","intentLength","flightVelocity","speed",(
  main.match(/if\(this.flying\)this.input.yaw\+=ui.yawRate.*;/)[0]+
  main.slice(main.indexOf("if(this.flying)this.flightHeading+="),main.indexOf("if(this.flying&&!this.launching)pitchRate"))+"return velocity;"));
 for(const pad of [-1,1])for(const travel of [0,1]){
   const input={yaw:.3,pitch:.35,moveX:0,moveZ:-travel},pilot={input,flying:true,flightHeading:.3};
   for(let i=0;i<120;i++){
     const v=motion.call(pilot,input,{yawRate:pad},1/60,travel,flightVelocity,7);
     if(travel)assert(Math.abs(Math.atan2(v.dx,v.dz)+.3)<1e-9);
     else assert.equal(Math.hypot(v.dx,v.dz),0);
   }
   assert.equal(pilot.flightHeading,.3);assert(Math.abs(input.yaw-.3-pad*3.2)<1e-9);
   input.moveX=.45;motion.call(pilot,input,{yawRate:0},1/60,1,flightVelocity,7);
   assert(pilot.flightHeading>.3);
 }
});
