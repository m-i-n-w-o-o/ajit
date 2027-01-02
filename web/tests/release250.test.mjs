import {test} from "node:test";
import assert from "node:assert/strict";
import {bindHold,InputController} from "../src/input.ts";
import {minimum,permits,groupOf} from "../src/auction.ts";

class Surface extends EventTarget{
  style={};
  closest(){return null}
  setPointerCapture(id){this.captured=id}
  getBoundingClientRect(){return {width:100,height:100,left:0,top:0}}
  send(type,pointerId,clientX=50,clientY=50,extra={}){
    this.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX,clientY,button:0,pointerType:"touch",...extra}));
  }
}

test("250 buttons, stick and camera release only their own pointer; pinch and desktop controls stay independent",()=>{
  globalThis.window=new Surface();
  globalThis.document=Object.assign(new Surface(),{querySelector:()=>null});
  globalThis.HTMLInputElement=globalThis.HTMLSelectElement=class{};
  const canvas=new Surface(),stick=new Surface(),jump=new Surface(),fly=new Surface();
  const ctrl=new InputController(canvas,stick,new Surface());
  let toggles=0;
  const jumping=bindHold(jump,()=>true,()=>{}),flying=bindHold(fly,()=>true,()=>toggles++);
  jump.send("pointerdown",1);fly.send("pointerdown",2);fly.send("pointerdown",9);fly.send("pointerup",9);
  assert.equal(toggles,1);assert.equal(fly.captured,2);
  stick.send("pointerdown",3);canvas.send("pointerdown",4);
  for(const x of [100,0]){
    stick.send("pointermove",3,x);canvas.send("pointermove",4,x);
    const frame=ctrl.frame();
    assert.equal(frame.moveX,x?1:-1);
    assert.equal(Math.sign(frame.yaw-Math.PI),frame.moveX);
    assert.equal(frame.distance,8);assert.ok(jumping()&&flying());
  }
  canvas.send("pointerdown",5,100);canvas.send("pointermove",5,150);
  assert.ok(ctrl.distance<8);
  canvas.send("pointercancel",5);jump.send("lostpointercapture",1);
  assert.ok(!jumping()&&flying());assert.equal(ctrl.frame().moveX,-1);
  const before=ctrl.yaw;canvas.send("pointermove",4,60);assert.ok(ctrl.yaw>before);
  stick.send("pointerup",3);canvas.send("lostpointercapture",4);
  assert.ok(flying());assert.equal(ctrl.frame().moveX,0);
  fly.send("pointercancel",2);assert.ok(!flying());
  window.send("keydown",0,0,0,{key:"w"});window.send("keydown",0,0,0,{key:" "});
  assert.ok(ctrl.frame().jumpPressed);assert.equal(ctrl.frame().moveZ,-1);
  canvas.send("pointerdown",8,20,20,{button:2,pointerType:"mouse"});
  const yaw=ctrl.yaw;canvas.send("pointermove",8,40);assert.ok(ctrl.yaw>yaw);
  window.send("blur");assert.equal(ctrl.frame().moveZ,0);
});
test("251 first bid, increment, balance, buyout and leader refund match commerce_action",()=>{
  const lot={seller:"x",current_price:8000,buyout:15000,ends:new Date(10000).toISOString(),bidder:null};
  const can=(amount,user="y",money=15000)=>permits(lot,user,money,amount,500);
  assert.equal(minimum(lot),8000);assert.ok(can(8000).bid);
  lot.bidder="z";assert.equal(minimum(lot),8400);
  for(const n of [8399,8400.01,15000,NaN])assert.ok(!can(n).bid);
  assert.ok(can(8400).bid&&!can(8400,"y",8399).bid);
  assert.ok(can(8400,"z",400).bid&&can(8400,"z",7000).buy);
  assert.deepEqual(can(8400,"x"),{bid:false,buy:false});
  assert.deepEqual(permits(lot,"y",15000,8400,10000),{bid:false,buy:false});
  lot.buyout=null;assert.ok(!can(8500).buy&&can(8500).bid);
  lot.current_price=50;assert.equal(minimum(lot),150);
});
test("251 categories use catalog groups",()=>{
  assert.deepEqual(["하의","가방","탈것","곡괭이","벽돌","행운상자","표정"].map(groupOf),[1,2,3,3,4,5,6]);
});

test("275 lost capture, reset and modal boundaries release stick and held actions",()=>{
  globalThis.window=new Surface();
  globalThis.document=Object.assign(new Surface(),{querySelector:()=>null});
  const stick=new Surface(),knob=new Surface(),camera=new Surface(),button=new Surface();
  for(const s of [stick,camera,button]){
    s.hasPointerCapture=id=>id===s.captured;
    s.releasePointerCapture=()=>{s.captured=null};
  }
  const controller=new InputController(camera,stick,knob);
  const held=bindHold(button,()=>true,()=>{});
  stick.send("pointerdown",1,95);
  button.send("pointerdown",2);
  camera.send("pointerdown",3);
  assert.equal(controller.frame().moveX,1);
  controller.reset();
  assert.deepEqual([stick.captured,button.captured,camera.captured],[null,null,null]);
  assert.equal(held(),false);
  assert.equal(knob.style.transform,"translate(0, 0)");
  stick.send("pointerdown",4,95);
  stick.captured=null; // JS did not receive the old pointerup.
  stick.send("pointerdown",5,0);
  assert.equal(controller.frame().moveX,-1);
  window.dispatchEvent(new Event("ajit:modal"));
  assert.equal(controller.frame().moveX,0);
  stick.send("pointerdown",6,95);
  window.send("pointerup",6);
  assert.equal(controller.frame().moveX,0);
});
