import assert from "node:assert/strict";
import test from "node:test";
import {Vector3} from "three";
import {Chamber,gateZ,councilAccess,councilExterior,chamberFloor,site,landing} from "../src/council.ts";

test("285 verified administrator or first three officers per top-three family",()=>{
  const ranked=Array.from({length:4},(_,i)=>({familyId:"fam"+i,officers:[0,1,2,3].map(n=>i+"."+n)}));
  assert(councilAccess(true,""));
  assert(!councilAccess(false,"member"));
  assert(!councilAccess(false,"",ranked));
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)
    assert.equal(councilAccess(false,i+"."+j,ranked),i<3&&j<3);
  assert(!councilAccess(false,"1.1",[ranked[0],{...ranked[1],familyId:"fam0"}]));
});

const hall=new Chamber();
test("285 nine delegates in three groups, one chair, flat public lobby",()=>{
  const delegates=hall.seats.filter(v=>v.kind==="delegate");
  assert.equal(delegates.length,9);
  for(const yaw of [-Math.PI/2,Math.PI/2,Math.PI])assert.equal(delegates.filter(v=>v.facing===yaw).length,3);
  assert.equal(hall.seats.filter(v=>v.kind==="chair").length,1);
  assert.equal(hall.seats.filter(v=>v.kind==="visitor").length,0);
  for(const seat of hall.seats){
    const p=new Vector3(seat.x,0,seat.z+.84);
    hall.move(p,0,0,true);
    assert.equal(hall.nearest(p,true)?.kind,seat.kind);
    assert.equal(hall.nearest(p,false)?.kind,undefined);
    assert.equal(seat.z>gateZ,false);
  }
});
test("285 public rail blocks diagonal, jumping and fast sweeps, central gate only opens for members",()=>{
  for(const y of [0,1.5,3])for(let x=-9;x<=9;x+=.5){
    const p=new Vector3(x,y,4.3);
    hall.move(p,.17,-8,false);
    assert(p.z>gateZ);
  }
  const p=new Vector3(0,.48,8.65);
  assert(hall.move(p,0,-7,false));
  assert(!hall.nearest(p,false));
  hall.move(p,0,-1,true);
  assert(p.z<gateZ);
  assert.equal(hall.nearest(p,true)?.kind,"delegate");
  hall.move(p,0,7,true);
  assert(p.z>9.2);
});
test("285 accessible central aisle, podium and flat public floor within normal walking height",()=>{
  for(let x=-9;x<=9;x++)for(let z=-9;z<9;z+=.12)
    assert(Math.abs(chamberFloor(x,z)-chamberFloor(x,z+.12))<=.241);
  for(const x of [-.8,0,.8]){
    const p=new Vector3(x,0,9.4);
    hall.move(p,0,-8,false);
    assert(Math.abs(p.z-4.06)<.01);
    hall.move(p,0,8,false);
    assert(p.z>9.2);
  }
});
test("285 exterior stays between road rings, nine even treads meet entrance",()=>{
  const {blocks}=councilExterior();
  for(const b of blocks){
    assert(Math.abs(b.x)+b.w<108&&Math.abs(b.z)+b.d<108);
    assert(Math.abs(b.x)-b.w>86||Math.abs(b.z)-b.d>86);
  }
  const steps=blocks.filter(b=>b.step).sort((a,b)=>b.z-a.z);
  assert.equal(steps.length,10);
  let last=0;
  for(const b of steps){
    assert(b.x===site.x&&b.w>=2.5&&b.top-last<=.241);
    last=b.top;
  }
  assert.equal(last,landing);
});

test("285 walking from spawn reaches every permitted seat and no restricted seat",()=>{
  for(const allowed of [false,true]){
    const reached=new Set(),queue=[[0,0]],seen=new Set(["0,0"]);
    for(const [i,j] of queue){
      const p=new Vector3(i*.25,0,8.65+j*.25);
      p.y=chamberFloor(p.x,p.z);
      const seat=hall.nearest(p,allowed);
      if(seat)reached.add(seat);
      for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const id=[i+x,j+z].join(",");
        if(seen.has(id))continue;
        const next=p.clone();
        hall.move(next,x*.25,z*.25,allowed);
        if(Math.abs(next.x-p.x-x*.25)+Math.abs(next.z-p.z-z*.25)>.0001)continue;
        if(Math.abs(chamberFloor(next.x,next.z)-p.y)>.32)continue;
        seen.add(id);queue.push([i+x,j+z]);
      }
    }
    assert.deepEqual([...hall.seats].filter(v=>reached.has(v)!==allowed),[]);
  }
});

test("290/291 flat lobby, apse hides behind chair independently of access",()=>{
  for(let z=gateZ+.5;z<=9.5;z+=.1)for(let x=-9;x<=9;x++)assert.equal(chamberFloor(x,z),0);
  for(const allowed of [false,true]){
    hall.view(new Vector3(0,7,-12),allowed);
    assert.equal(hall.apse.visible,false);
    assert.equal(hall.door.visible,!allowed);
    hall.view(new Vector3(0,5,8),allowed);
    assert.equal(hall.apse.visible,true);
  }
});
