import assert from "node:assert/strict";
import test from "node:test";
import {Vector3} from "three";
import {endCourse,finished,legacyCells} from "../src/grid.ts";
import {miningRoute,road} from "../src/navigation.ts";

test("a duplicate or unrelated cell cannot compensate for a gap on any floor",()=>{
  const cells=legacyCells(endCourse(5));
  for(let n=1;n<=5;n++){
    const i=endCourse(n)-1;
    assert.equal(finished(cells.slice(0,i+1).reverse()),n);
    const gap=cells.slice();
    gap[i]=gap[0];
    assert.equal(finished(gap),n-1);
  }
});

test("shortcuts and curved corners stay on public roads away from lots and obstacles",()=>{
  const blocked=(x,z)=>Math.abs(x-18)<2.5&&Math.abs(z-10)<4.5;
  const world={limit:60,plots:[{x:10,z:10}],blocked};
  const path=miningRoute(world,new Vector3(0,0,10),new Vector3(52,0,30),true);
  assert.ok(path.length>5);
  assert.ok(path.at(-1).distanceTo(new Vector3(52,0,30))<.72);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],steps=Math.ceil(a.distanceTo(b)/.04);
    for(let j=0;j<=steps;j++){
      const {x,z}=a.clone().lerp(b,j/steps);
      assert.ok(road(x,z)&&!blocked(x,z));
      assert.ok(Math.max(Math.abs(x-10),Math.abs(z-10))>=7.45);
    }
  }
});
