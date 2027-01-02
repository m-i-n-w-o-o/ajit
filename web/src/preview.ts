import * as T from "three";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {loadModel} from "./assets";
import type {Gender} from "./character";

export const models = {
  male:"char_male_clean_rigged",
  female:"char_female_rigged"
};

function normalized(asset:T.Group,height:number){
  const model=clone(asset);
  model.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(model,true);
  const scale=height/(box.max.y-box.min.y);
  model.scale.multiplyScalar(scale);
  model.position.copy(box.getCenter(new T.Vector3())).setY(box.min.y).multiplyScalar(-scale);
  const group=new T.Group();
  group.add(model);
  return group;
}

export async function createPreview(host:HTMLElement){
  const [male,female]=await Promise.all([loadModel(models.male),loadModel(models.female)]);
  if(!male||!female)throw Error("캐릭터를 불러오지 못했습니다.");
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera();
  scene.fog=new T.Fog(0xf3eddf,10.5,17);
  const sun=new T.DirectionalLight(0xffefd9,2.12);
  sun.position.set(-4,7,4);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.5,far:18});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.007;
  sun.shadow.bias=-.00015;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const rim=new T.DirectionalLight(0xfff5db,1.22);
  rim.position.set(2,2,-4);
  scene.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffedcb,1.58));
  const avatars={male:normalized(male,2.1),female:normalized(female,2.1)};
  const pivot=new T.Group();
  scene.add(pivot);

  // Sunlit paving and grass behind a low, undecorated limestone plinth.
  function surface(base:string,grass=false){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const c=canvas.getContext("2d")!;
    c.fillStyle=base;c.fillRect(0,0,512,512);
    const pixels=c.getImageData(0,0,512,512);
    for(let i=0;i<pixels.data.length;i+=4){
      const n=(Math.random()-.5)*(grass?65:16);
      for(let k=0;k<3;k++)pixels.data[i+k]+=n;
    }
    c.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    return new T.MeshStandardMaterial({map,roughness:.98});
  }
  const tile=new T.BoxGeometry(1.19,.075,.865);
  const colors=["#d7cbbd","#cec2b1","#dbd0c1","#cec5b9"].map(c=>surface(c));
  const path=new T.Group();
  path.rotation.y=-.39;
  for(let row=-12;row<=6;row++)for(let col=-9;col<=9;col++){
    const block=new T.Mesh(tile,colors[(row*13+col*3+252)%4]);
    block.position.set(col*1.2+row%2*.6,-.095,row*.875);
    block.receiveShadow=true;
    path.add(block);
  }
  scene.add(path);
  const lawn=surface("#82a34b",true);
  lawn.map!.repeat.set(10,3);
  const verge=new T.Mesh(new T.BoxGeometry(24,.09,7),lawn);
  verge.position.set(0,0,-7.05);verge.receiveShadow=true;
  const curb=new T.Mesh(new T.BoxGeometry(24,.14,.14),colors[2]);
  curb.position.set(0,.005,-3.54);
  path.add(verge,curb);
  const stone=new T.Mesh(new T.CylinderGeometry(1.07,1.085,.065,96),surface("#e9dece"));
  stone.position.y=-.0325;
  stone.receiveShadow=stone.castShadow=true;
  scene.add(stone);
  const arrows=document.createElement("canvas");
  arrows.width=arrows.height=512;
  const pen=arrows.getContext("2d")!;
  for(const side of [-1,1]){
    pen.save();pen.translate(256,256);pen.scale(side,1);
    pen.strokeStyle="#696965aa";pen.lineWidth=4;pen.lineCap="round";pen.lineJoin="round";
    pen.beginPath();pen.moveTo(127,-105);pen.bezierCurveTo(209,-48,201,76,94,116);
    pen.moveTo(100,90);pen.lineTo(94,116);pen.lineTo(121,129);pen.stroke();pen.restore();
  }
  const guide=new T.Mesh(new T.PlaneGeometry(1.96,1.96),new T.MeshBasicMaterial({map:new T.CanvasTexture(arrows),transparent:true,depthWrite:false}));
  guide.rotation.x=-Math.PI/2;guide.position.y=.002;scene.add(guide);
  host.append(renderer.domElement);
  let dirty=true,drag:number|undefined;
  const resize=new ResizeObserver(()=>{
    const width=host.clientWidth,height=host.clientHeight;
    if(!height||!width)return;
    renderer.setSize(width,height,false);
    const ratio=width/height,half=Math.max(1.72,1.27/ratio);
    Object.assign(camera,{left:-ratio*half,right:ratio*half,top:half,bottom:-half});
    camera.position.set(0,3.44,7);
    camera.lookAt(0,1.23,0);camera.updateProjectionMatrix();
    dirty=true;
  });
  resize.observe(host);
  host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);drag=e.clientX};
  host.onpointermove=e=>{
    if(drag===undefined)return;
    pivot.rotation.y+=(e.clientX-drag)*Math.PI*2/host.clientWidth;
    drag=e.clientX;dirty=true;
  };
  host.onlostpointercapture=()=>{drag=undefined};
  host.onkeydown=e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      pivot.rotation.y+=e.key==="ArrowLeft"?-.35:.35;dirty=true;
    }
  };
  renderer.setAnimationLoop(()=>{
    if(dirty&&host.clientWidth){renderer.render(scene,camera);dirty=false}
  });
  return {
    select(gender:Gender){pivot.clear().add(avatars[gender]);dirty=true},
    dispose(){
      renderer.setAnimationLoop(null);resize.disconnect();
      renderer.dispose();renderer.domElement.remove();
    }
  };
}
