import test from "node:test";
import assert from "node:assert/strict";
import {goods,bricks,insects,recipes,exchangeFees,retail,HITS_PER_HOUR,FIELD_PER_HOUR,bidStep,tradeTTL,walletStart} from "../src/economy.ts";
import {items,boxPool} from "../src/itemDistribution.ts";
import {records,option} from "../src/classification.ts";
import {BIKES,licensed} from "../src/bikes.ts";
import {seats} from "../src/frontage.ts";
import * as track from "../src/circuit.ts";

test("wallet gates, spread, nominal box EV including required exchange costs",()=>{
  assert.equal(walletStart(true,true),0);
  assert.equal(walletStart(false,false),0);
  assert.equal(walletStart(false,true),999999999);
  for(const k of bricks)assert.equal(goods[k][1]/retail(k),.5);
  assert.equal(items.length,484);
  for(const i of items)assert.equal(records.get(i.key).option,option(i));
  const pools=recipes.map((_,i)=>boxPool(i+1));
  assert.deepEqual(pools.map(p=>p.length),[15,15,16,48,32]);
  assert.equal(new Set(pools.flat().map(i=>i.key)).size,126);
  pools.forEach((p,i)=>{
    const ev=p.reduce((n,o)=>n+o.cost,0)/p.length;
    const cost=Object.entries(recipes[i]).reduce((n,[k,q])=>n+q*(k==="insects"?200:goods[k][1]),exchangeFees[i]);
    console.log(i+1,ev,cost,ev/cost);
    assert(p.every(o=>o.tier===i+1)&&ev<=cost&&ev>=cost*.6);
  });
});
test("mining and field yields, auction increment and TTL",()=>{
  const rows=Object.values(goods);
  assert.equal(rows.reduce((n,r)=>n+r[3],0),10000);
  const ev=rows.reduce((n,r)=>n+r[1]*r[3],0)/10000, hourly=ev*HITS_PER_HOUR/7.5;
  const field=FIELD_PER_HOUR*(6000+insects.reduce((n,k)=>n+goods[k][1],0)/insects.length);
  console.log({ev,hourly,field});
  assert(Math.abs(ev-47.3)<.1&&hourly>9400&&hourly<10400&&field>=150&&field<=230);
  assert.deepEqual([bidStep(50),bidStep(10001),tradeTTL],[100,501,300000]);
  assert.deepEqual([.81,2.35,3,3.8].map(w=>seats(0,0,0,w,.5).length),[1,2,3,4]);
});
const now=Date.parse("2026-03-29T10:59:00Z");
const entry=n=>({id:"u"+n,name:"user"+n,ms:3000+n,at:now});
test("license ring buffer, disqualification and expired reservations",()=>{
  const b=track.journal(now);
  b.active="rider";b.expires=now+100;b.queue.push(entry(1),entry(2));
  track.tick(b,now,false);assert.equal(b.turn,0);
  track.tick(b,now+100,false);assert.equal(b.turn,now+15100);
  track.tick(b,now+15100,false);assert.equal(b.queue[0].id,"u2");
  track.tick(b,now+30100,false);assert.equal(b.queue.length,0);
  for(let n=0;n<12;n++)assert.equal(track.finish(b,entry(n)),0);
  assert.equal(b.records.length,10);assert.equal(b.records.at(-1).id,"u2");
  assert(track.failed(3,0)&&track.failed(0,60000)&&!track.failed(2,59999));
  assert(licensed(0,false));
  BIKES.forEach((bike,i)=>{
    assert(!licensed(i+1,false)&&licensed(i+1,true));
    if(i)for(const k of ["maxSpeed","accel","steerRate","steerStability"])assert(bike[k]>BIKES[i-1][k]);
    assert.equal(track.advance(0,0,bike,1,.1),.1*(bike.accel*track.LOOP_ACCEL_MULTIPLIER-1));
  });
  assert(track.advance(24,0,BIKES[0],0,.1)<0);
  assert(!track.fell(.9)&&track.fell(-.901));
  assert.equal(track.loop(track.length).pitch,Math.PI*2);
});
test("Sunday 20 KST, unique top ten, both prize policies and separate duo cooldown",()=>{
  for(const mode of ["split","winner"]){
    const b=track.journal(now);
    assert.equal(b.deadline,now+60000);
    for(let i=0;i<12;i++)assert.equal(track.finish(b,entry(i),BIKES[2],1),0);
    assert.equal(track.finish(b,entry(0),BIKES[3],0),0);
    assert.equal(track.finish(b,entry(0),BIKES[3],1),50000);
    assert.equal(track.finish(b,entry(0),BIKES[3],1),0);
    assert.equal(b.records.length,10);
    track.tick(b,b.deadline,true,mode);
    assert.equal(Object.keys(b.prize).length,mode==="split"?10:1);
    assert.equal(Object.values(b.prize).reduce((a,v)=>a+v),100000);
    assert.equal(track.finish(b,{...entry(0),at:now+3600000},BIKES[3],1),50000);
  }
});
