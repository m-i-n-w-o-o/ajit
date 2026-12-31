import test from "node:test";
import assert from "node:assert/strict";
import {Mesh,MeshBasicMaterial,PlaneGeometry,Raycaster,Vector3} from "three";
import {courses,covers,doorKey,flightStep,roofGeometry,routeToEdge,ropePoint,slabHalf} from "../src/traversal.ts";
import {legacyCells,endCourse,floorY,STOREY,finished} from "../src/grid.ts";
import {passable,bridgeBox,bridgeCell} from "../src/bridge.ts";
import {facing,sites} from "../src/frontage.ts";
import {boardTop,display} from "../src/board.ts";

test("complete roofs use actual floors, including the fifth, and invalidate the door cache",()=>{
  const roofs=[];
  for(const level of [1,2,5]){
    const top=floorY+finished(legacyCells(endCourse(level)))*STOREY;
    const {solid,slab}=roofGeometry({x:-32,z:1,top});
    assert.equal(top,floorY+level*STOREY);
    assert.ok(!passable(solid,.13)&&passable(solid,top));
    assert.ok(covers(slab,-32,1)&&covers(slab,-32+5.85,1)&&!covers(slab,-32+5.87,1));
    roofs.push(doorKey([{id:"A",top}]));
  }
  assert.equal(new Set(roofs).size,3);
  const lip=bridgeBox(bridgeCell(0,35,32),9,0);
  assert.ok(Math.abs(lip.x-lip.w-slabHalf)<1e-6);
  assert.ok(passable(lip,lip.bottom)&&!passable(lip,lip.bottom-.25));
  assert.ok(passable(lip,lip.top)&&lip.top-floorY-STOREY<.32);
});

test("rotated office covers the stepped roof up to the eaves",()=>{
  for(const yaw of [-Math.PI/2,Math.PI/2]){
    for(const [i,s] of courses.entries()){
      const r={x:27,z:-15,...s,yaw};
      assert.ok(covers(r,27,-15+s.hx-.01)&&!covers(r,27+s.hz+.01,-15));
      if(i)assert.ok(s.top-courses[i-1].top<.32);
    }
  }
});

test("LED normals, post and bezel clearances and both reception rays",()=>{
  const {z,rearZ,y,yaw,width,height,caseDepth,postZ,postTop}=display;
  assert.ok(Math.abs(boardTop-5.095)<1e-6);
  assert.ok(z< -caseDepth/2&&rearZ>caseDepth/2&&postTop<y-height/2);
  assert.ok(postZ-.09-z>.02&&rearZ-postZ-.09>.02);
  const mat=new MeshBasicMaterial();
  const faces=[z,rearZ].map((v,i)=>{
    const plane=new Mesh(new PlaneGeometry(width,height),mat);
    plane.rotation.y=i?0:yaw;plane.position.z=v;plane.updateMatrixWorld();return plane;
  });
  for(const [i,side] of [-1,1].entries()){
    const hits=new Raycaster(new Vector3(0,.24,side*6),new Vector3(0,0,-side)).intersectObjects(faces);
    assert.equal(hits.length,1);assert.equal(hits[0].object,faces[i]);
  }
});

test("takeoff, tap, held ascent and pitch share one target and clamp",()=>{
  let state={y:2,altitude:5};
  const frames=(n,hold=false,pitch=0)=>{
    for(let i=0;i<n;i++){
      const next=flightStep(state.y,state.altitude,0,1/60,pitch,hold);
      assert.ok(Math.abs(next.y-state.y)<=.300001);
      state=next;
    }
  };
  frames(10);assert.ok(state.y>4.99);
  state.altitude+=.75;frames(4);assert.equal(state.y,5.75);
  frames(60,true,-18);assert.ok(Math.abs(state.y-10.75)<1e-5);
  const y=state.y;frames(20);assert.equal(state.y,y);
  frames(360,true,12);assert.equal(state.y,36);
  frames(200,false,-18);assert.equal(state.y,.38);
  assert.equal(flightStep(6,5,5.7,.05,-2,false).y,6.08);
});

test("rope traversal reverses without mining wear and rejects blocked or distant edges",()=>{
  const {slab}=roofGeometry({x:0,z:0,top:floorY+STOREY*5});
  const world={supportHeight:(x,z)=>covers(slab,x,z)?slab.top:floorY,blocked:()=>false};
  const p={x:0,y:floorY,z:6.4};
  const r=routeToEdge([slab],p,world);
  assert.equal(r.down,false);
  assert.deepEqual(ropePoint(r,0),p);
  assert.equal(ropePoint(r,.65).z,p.z);
  assert.deepEqual(ropePoint(r,1),r.high);
  assert.deepEqual(Object.keys(r).sort(),["down","high","low"]);
  assert.equal(routeToEdge([slab],r.high,world).down,true);
  assert.equal(routeToEdge([slab],{...p,z:8},world),undefined);
  assert.equal(routeToEdge([slab],p,{...world,blocked:()=>true}),undefined);
});

for(const service of ["estate","auction","furniture"]){
  const [x,z]=sites[service],yaw=facing(x,z);
  const roof=courses.map(c=>({...c,x,z,yaw,top:c.top+.04}));
  const world={
    supportHeight(px,pz,max){
      return Math.max(.04,...roof.filter(s=>s.top<=max&&covers(s,px,pz)).map(s=>s.top));
    },
    blocked:()=>false
  };
  for(const [side,dx,dz] of [["N",0,-1],["S",0,1],["E",1,0],["W",-1,0]]){
    test(`${service} ${side}: climb and descend rotated eaves`,()=>{
      // After the quarter turn the long axis runs along world Z.
      const extent=dz?5.95:4.55;
      const point=gap=>({x:x+dx*(extent+gap),z:z+dz*(extent+gap),y:.04});
      const up=routeToEdge(roof,point(.65),world);
      assert.equal(up?.down,false);
      assert.deepEqual(up.low,point(.65));
      assert.equal(up.high.y,roof[0].top);
      const down=routeToEdge(roof,up.high,world);
      assert.equal(down?.down,true);
      assert.deepEqual(down.high,up.high);
      assert.ok(Math.hypot(down.low.x-point(.64).x,down.low.z-point(.64).z)<1e-8);
      assert.equal(down.low.y,.04);
      assert.equal(routeToEdge(roof,point(1.51),world),undefined);
    });
  }
}
