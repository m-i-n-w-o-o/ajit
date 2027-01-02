import * as T from "three";
import {practical,at,exams,tasks} from "./tracks";

// Project callouts from the same centreline as the playable yard.
export function courseOverview(yard:T.Group,renderer:T.WebGLRenderer){
  const d=document.createElement("dialog"),canvas=document.createElement("canvas"),close=document.createElement("button");
  d.id="course-overview";d.setAttribute("aria-label","2종 소형 면허시험장");
  close.textContent="×";close.setAttribute("aria-label","닫기");
  close.onclick=()=>d.close();d.onclose=()=>d.remove();
  canvas.width=1688;canvas.height=780;
  const ctx=canvas.getContext("2d")!;
  ctx.scale(2,2);
  const scene=new T.Scene(),model=yard.clone(),sun=new T.DirectionalLight(0xfff4dd,2.2);
  scene.background=new T.Color(0xf9f3e5);
  model.position.setScalar(0);model.visible=true;sun.position.set(-25,50,22);
  scene.add(model,sun,new T.HemisphereLight(0xfffafa,0xffddb0,1.65));
  const camera=new T.OrthographicCamera(-58,58,26.8,-26.8,.1,250);
  camera.position.set(36,52,57);camera.lookAt(36,0,-26);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0,844,390);
  function label(text:string,x:number,y:number,big=false){
    ctx.font=big?"bold 17px system-ui":"bold 12px system-ui";
    const w=ctx.measureText(text).width+15,h=big?29:21;
    ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,6);
    ctx.fillStyle="#fff0cf";ctx.fill();ctx.lineWidth=2;ctx.strokeStyle="#865b3e";ctx.stroke();
    ctx.fillStyle="#54341f";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,x,y);
  }
  label("2종 소형 면허시험장  ·  340m  /  75초",422,20,true);
  label("계단식 관중석",422,58);
  for(const task of tasks){
    if(!task.id)continue;
    const {x,y,z}=at(practical,(task.start+task.end)/2).p;
    const v=new T.Vector3(x,y,z).project(camera);
    const dx=[0,-70,-64,-52,53,54,65][task.id];
    const px=422*(1+v.x),py=195*(1-v.y);
    ctx.strokeStyle="#754c30";ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx,py);ctx.stroke();
    label(exams[task.id],px+dx,py);
  }
  // Magnified detail of the actual vehicle parked at the start.
  const detail=new T.PerspectiveCamera(34,2.16,.05,18);
  detail.position.set(4.4,1.7,2.45);detail.lookAt(2.8,.7,0);
  renderer.render(scene,detail);
  ctx.save();ctx.beginPath();ctx.roundRect(13,284,188,87,12);ctx.clip();
  ctx.drawImage(renderer.domElement,13,284,188,87);ctx.restore();
  label("출발선 · 시험용 오토바이",107,369);
  d.append(canvas,close);document.body.append(d);d.showModal();
}
