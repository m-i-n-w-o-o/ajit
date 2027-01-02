import test from "node:test";
import assert from "node:assert/strict";
import {Group,Box3} from "three";
import {slideRoom} from "../src/roomMotion.ts";
import {WALL,oakShell,casement} from "../src/joinery.ts";

test("274 solid footprints block crossing and preserve tangential motion",()=>{
  const bounds=[{min:{x:-1,z:-.6},max:{x:1,z:.6}}];
  for(const sign of [-1,1]){
    const p={x:sign*4,z:0};
    slideRoom(p,-sign*8,.34,bounds,8,8);
    assert.equal(p.x,sign*1.31);
    assert.ok(Math.abs(p.z-.34)<.001);
    slideRoom(p,0,3,bounds,8,8);
    slideRoom(p,-sign*4,0,bounds,8,8);
    assert.ok(p.x*sign<0);
  }
});

test("276–278 oak cap clears the roof edge and reveals project beyond the wall",()=>{
  assert.equal(WALL,.3);
  const g=new Group();
  const shell=oakShell(g,5.7,5.7,5.632,.13,1.08,true);
  const bounds=new Box3().setFromObject(shell);
  for(const axis of ["x","z"]){
    assert.ok(bounds.max[axis]>5.86+.05);
    assert.ok(bounds.min[axis]<-5.86-.05);
  }
  const window=casement(1.6,2);
  assert.equal(window.material.polygonOffset,true);
  assert.ok(new Box3().setFromObject(window).max.z>.3);
});
