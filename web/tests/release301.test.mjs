import {test} from "node:test";
import assert from "node:assert/strict";
import {flightVelocity,flightBank,flightStep} from "../src/traversal.ts";
import {bindHold,InputController} from "../src/input.ts";

test("301 camera-relative flight preserves speed, including diagonal strafing and reverse",()=>{
  const speed=7.2;
  for(let i=-115;i<=132;i++)for(let a=0;a<360;a+=15){
    const yaw=a*Math.PI/180,pitch=i/100;
    for(const [x,z] of [[0,-1],[0,1],[-1,0],[1,0],[.6,-.8]]){
      const {dx,dy,dz}=flightVelocity(x,z,yaw,pitch,speed);
      assert.ok(Math.abs(Math.hypot(dx,dy,dz)-speed)<1e-10);
      assert.ok(Math.sign(dy)===Math.sign(z*pitch));
      assert.ok(Math.abs(dx*Math.cos(yaw)+dz*Math.sin(yaw)+x*speed)<1e-10);
    }
  }
  for(const rate of [-9,9]){
    assert.ok(flightStep(7,7,6,.04,rate,true).y>7);
    assert.ok(flightStep(7,7,6,.04,rate,true,true).y<7);
    assert.equal(flightStep(6.38,6.38,6,.04,-9,false).y,6.38);
    assert.equal(flightStep(6.1,6.1,6,.04,rate,false,true).y,6);
  }
});

test("301 bank toward the turn, wrap yaw and level out within 400ms",()=>{
  for(const sign of [-1,1])for(const fps of [30,60,120]){
    let {pitch,roll}=flightBank(0,0,0,0,sign*(2*Math.PI-.05),1/fps,true);
    assert.equal(Math.sign(roll),sign);
    for(let i=0;i<fps;i++){
      ({pitch,roll}=flightBank(pitch,roll,sign*12,sign,-sign*.2,1/fps,true));
      assert.ok(Math.abs(pitch)<=.26&&Math.abs(roll)<=.38);
    }
    assert.ok(sign*pitch<-.259&&sign*roll>.379);
    for(let i=0;i<fps*.4;i++)({pitch,roll}=flightBank(pitch,roll,9,1,.3,1/fps,false));
    assert.equal(pitch,0);assert.equal(roll,0);
  }
});

class Pad extends EventTarget{
  style={};
  closest(){return null}
  classList={contains:v=>v==="vertical"};
  setPointerCapture(id){this.owner=id}
  hasPointerCapture(id){return this.owner===id}
  getBoundingClientRect(){return {width:100,height:100,left:0,top:0}}
  send(type,pointerId,clientX=50,clientY=50){
    this.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX,clientY,button:0,pointerType:"touch"}));
  }
}
test("301 release each finger independently while steering, looking and climbing",()=>{
  for(const lift of [0,1,2]){
    globalThis.window=new Pad();
    globalThis.document=Object.assign(new Pad(),{querySelector:()=>null});
    globalThis.HTMLInputElement=globalThis.HTMLSelectElement=class{};
    const stick=new Pad(),canvas=new Pad(),button=new Pad();
    const input=new InputController(canvas,stick,new Pad());
    let axis=0;
    bindHold(button,()=>true,()=>assert.fail(),v=>axis=v);
    stick.send("pointerdown",11,100,0);
    canvas.send("pointerdown",12);
    button.send("pointerdown",13,50,10);
    const pitch=input.pitch;
    canvas.send("pointermove",12,70,40);
    const first=input.frame();
    assert.ok(first.yaw>Math.PI&&first.pitch<pitch);
    assert.ok(Math.abs(Math.hypot(first.moveX,first.moveZ)-1)<1e-8);
    assert.equal(axis,1);
    [stick,canvas,button][lift].send("pointerup",11+lift);
    stick.send("pointermove",11,0,50);
    canvas.send("pointermove",12,80,70);
    button.send("pointermove",13,50,95);
    const next=input.frame();
    assert.equal(next.moveX,lift===0?0:-1);
    assert.equal(next.yaw>first.yaw,lift!==1);
    assert.equal(next.pitch>first.pitch,lift!==1);
    assert.equal(axis,lift===2?0:-1);
    assert.equal(next.distance,8);
  }
});
