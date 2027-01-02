import {test,assert,methods} from './checks326.mjs';
import {councilExterior,civicPoint} from '../src/council.ts';
import {rotate} from '../src/frontage.ts';
import {passable} from '../src/bridge.ts';
import {covers} from '../src/traversal.ts';
import * as THREE from 'three';
test('333 permission and walkable path from checkpoint around fountain to landing',()=>{
 const {worldBlocks,security,leafL,leafR,benches}=councilExterior();
 assert.equal(benches.length,0);
 const w=methods('world.ts','  readonly limit=117','  ceilingLimit(',{rotate,passable,covers,THREE});
 w.obstacles=worldBlocks;w.facilities=new Map();
 w.surfaces=worldBlocks.filter(b=>!b.security).map(b=>({...b,hx:b.w,hz:b.d}));
 const gate=civicPoint(0,17);
 for(const allowed of [false,true]){
   security(gate.x,gate.z,allowed,.5);assert.equal(w.blocked(gate.x,gate.z),!allowed);
 }
 assert(leafL.rotation.y>1.7&&leafL.rotation.y===-leafR.rotation.y);
 const queue=[[0,90,.04]],seen=new Set();
 for(const [x,z,y] of queue){
   if(z<=23&&Math.abs(x)<4&&y>2)return;
   for(const [i,j] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
     if(Math.abs(i)>20||j>90||j<20||seen.has(i+','+j))continue;
     const p=civicPoint(i/5,j/5),h=w.supportHeight(p.x,p.z,y+.26);
     if(!w.blocked(p.x,p.z,h)){seen.add(i+','+j);queue.push([i,j,h])}
   }
 }
 assert.fail('no route');
});
