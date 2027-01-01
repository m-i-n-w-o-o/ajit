import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {RaceClock} from "../src/circuit.ts";
import {taskAt,slalom,practicalStep,practicalLength} from "../src/tracks.ts";
import {STOREY,mortar,cell,floorY,DY} from "../src/grid.ts";
import {stairs,carve,openings,treadHeight,landing} from "../src/stairwell.ts";
import {rails} from "../src/roofGuard.ts";
import {transferCash,upgradeBag} from "../src/localFinance.ts";
import {capacity} from "../src/bag.ts";
import {bindHold} from "../src/input.ts";

test("287 one pointer slides between directions without losing ownership",()=>{
  const dir=new URL("../src/",import.meta.url);
  for(const name of readdirSync(dir).filter(s=>/\.(ts|css)$/.test(s)))
    assert.doesNotMatch(readFileSync(new URL(name,dir),"utf8"),/descend|dropUntil|room-fade/i,name);
  globalThis.window=new EventTarget();globalThis.document=new EventTarget();
  const b=Object.assign(new EventTarget(),{classList:{contains:s=>s==="vertical"},
    getBoundingClientRect:()=>({top:20,height:80}),setPointerCapture(){}});
  const values=[];
  bindHold(b,()=>true,()=>assert.fail(),n=>values.push(n));
  const send=(type,pointerId,clientY)=>b.dispatchEvent(Object.assign(new Event(type),{button:0,pointerId,clientY}));
  send("pointerdown",2,30);send("pointermove",1,90);send("pointermove",2,90);
  send("pointerup",1);send("pointermove",2,30);send("pointercancel",2);
  assert.deepEqual(values,[1,-1,1,0]);
});

test("288 five floors connect without a position reset and have actual cuts",()=>{
  let prev={x:5,z:5},y=0;
  for(let level=0;level<5;level++){
    const run=stairs(undefined,level),pitch=1.36,door=landing(undefined,level);
    for(const t of run){
      assert.equal(Math.abs(t.x-prev.x)+Math.abs(t.z-prev.z),1);
      const base=level*STOREY;
      const h=base+treadHeight(run,t.x*pitch,t.z*pitch,pitch,y+.32-base);
      assert.ok(h>y&&h-y<.32);y=h;prev=t;
    }
    assert.deepEqual(prev,door.end);
    const pieces=carve({x:0,z:0,w:20,d:20},openings(run,pitch));
    assert.ok(Math.abs(pieces.reduce((a,r)=>a+r.w*r.d,0)-400+8*pitch*pitch)<1e-6);
  }
  assert.equal(y,5*STOREY);
});

test("289 perimeter colliders are above the roof, overlap at player radius and open at bridges",()=>{
  const s={x:0,z:0,hx:5.86,hz:5.86,top:11};
  const spans=rails(s);
  assert.equal(spans.length,6);assert.equal(spans.filter(b=>b.gate).length,1);
  for(const b of spans)assert.ok(b.bottom>s.top&&b.top===11.96);
  const covered=(list,x,z)=>list.some(b=>Math.abs(x-b.x)<b.w+.34&&Math.abs(z-b.z)<b.d+.34);
  for(let i=-586;i<=586;i++)for(const a of [-5.86,5.86]){
    assert.ok(covered(spans,a,i/100)&&covered(spans,i/100,a));
  }
  assert.ok(!covered(rails(s,(x,z)=>x>0&&Math.abs(z)<1),5.86,0));
});

test("254/272 local purchase and signed transfers preserve value after serialization",()=>{
  const first=upgradeBag(500000,0,0);
  assert.equal(capacity(first),40);
  assert.throws(()=>upgradeBag(first.money,first.stage,0));
  const saved=JSON.parse(JSON.stringify(transferCash(first.money,{deposit:0,history:[]},10000,42)));
  assert.deepEqual(saved,{money:460000,deposit:10000,history:[{delta:10000,at:42}]});
  assert.equal(transferCash(saved.money,saved,-10000).money,470000);
  for(const delta of [-10001,460001,.5])assert.throws(()=>transferCash(saved.money,saved,delta));
  assert.deepEqual(upgradeBag(upgradeBag(first.money,1,1).money,2,2),{stage:3,money:210000});
  assert.throws(()=>upgradeBag(999999,3,3));
});

test("300 practical exam finishes in 75 wall seconds at 12 fps and 83ms",()=>{
  for(const frame of [1/12,.083]){
    const clock=new RaceClock();
    let s=0,v=0,x=0,contact=false,hits=0,t=0;
    while(s<practicalLength&&t<75){
      clock.advance(frame,dt=>{
        if(s>=practicalLength)return 0;
        v=Math.min(6.5,v+4*dt);
        const target=taskAt(s).id===4?-.65*Math.cos(Math.PI*(s-slalom.start)/4.5):0;
        const step=practicalStep(s,x,contact,v,Math.max(-1,Math.min(1,(x-target)*18)),dt);
        ({s,x,contact,speed:v}=step);hits+=+step.hit;
        return v*dt;
      });t+=frame;
    }
    console.log({frame,s,t,hits});
    assert.ok(s>=340&&t<=75);assert.equal(hits,0);
    clock.reset();assert.equal(clock.advance(1,()=>1),15);
  }
});

test("286 joint tops are recessed at every roof course without opening the bottom seam",()=>{
  for(let n=1;n<=5;n++){
    const m=mortar(cell(0,0,n*32-1)).elements,roof=floorY+n*STOREY;
    assert.ok(Math.abs(m[13]+m[5]/2-roof+.003)<1e-6);
    assert.ok(Math.abs(m[13]-m[5]/2-roof+DY)<1e-6);
  }
});
