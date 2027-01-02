import {test,assert,src,methods} from './checks326.mjs';
import {councilExterior,civicPoint,civicLocal,checkpointZ,perimeter,site,yaw} from '../src/council.ts';
import {rotate} from "../src/frontage.ts";
import {passable} from "../src/bridge.ts";
import {covers} from "../src/traversal.ts";
import * as THREE from "three";
import {plotPositions} from '../src/plots.ts';
test("326 local/world basis, gate access and rotated obstacles",()=>{
  const {blocks,worldBlocks,security,leafL}=councilExterior();
  assert.equal(yaw,Math.PI/4);
  blocks.forEach((b,i)=>{
    const local=civicLocal(worldBlocks[i].x,worldBlocks[i].z);
    assert(Math.hypot(local.x+site.x-b.x,local.z+site.z-b.z)<1e-6);
  });
  assert.equal(perimeter.length,5);
  assert.equal(worldBlocks.filter(b=>b.security&&b.top===1.2).length,5);
  const p=civicPoint(0,checkpointZ+2),gate=worldBlocks.at(-1);
  const world=methods("world.ts","  readonly limit=117","  ceilingLimit(",{rotate,passable,covers,THREE});
  world.obstacles=worldBlocks;world.facilities=new Map();
  world.surfaces=worldBlocks.filter(b=>!b.security).map(b=>({...b,hx:b.w,hz:b.d}));
  const door=civicPoint(0,4),cross=civicPoint(0,checkpointZ);
  assert.equal(world.supportHeight(door.x,door.z,2.3),2.16);
  const safe=world.safePosition(door.x,door.z,2.16);
  assert(Math.hypot(safe.x-door.x,safe.z-door.z)<.4);
  for(const allowed of [false,true,false]){
    security(p.x,p.z,allowed,.5);
    assert.equal(world.blocked(cross.x,cross.z),!allowed);
    assert.equal(world.blocked(cross.x,cross.z,2),!allowed);
    world.flying=true;assert(!world.blocked(cross.x,cross.z,3));world.flying=false;
    assert.equal(gate.top<0,allowed);assert.equal(leafL.rotation.y>1.38,allowed);
  }
  for(const b of worldBlocks)for(const t of plotPositions())assert(Math.hypot(b.x-t.x,b.z-t.z)>10+Math.hypot(b.w,b.d));
  assert.doesNotMatch(src("main.ts"),/site.z\+(3\.35|4\.37|5)/);
});
