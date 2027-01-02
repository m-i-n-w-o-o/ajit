import * as T from "three";
import {model} from "./decor";

const cache=new Map<number,ImageData>();
export function previewFurniture(renderer:T.WebGLRenderer,host:HTMLElement){
  const n=128,scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,40);
  const key=new T.DirectionalLight(0xfff4e0,2);
  key.position.set(3,6,4);
  scene.add(key,new T.HemisphereLight(0xffffff,0xffe4c9,1.8));
  scene.background=new T.Color("#f4eddf");
  const target=new T.WebGLRenderTarget(n,n,{colorSpace:T.SRGBColorSpace}),prev=renderer.getRenderTarget();
  try{
    for(const c of host.querySelectorAll<HTMLCanvasElement>("canvas[data-model]")){
      const id=Number(c.dataset.model),ctx=c.getContext("2d")!;
      let img=cache.get(id);
      if(!img){
        const obj=model(id,true),sphere=new T.Box3().setFromObject(obj).getBoundingSphere(new T.Sphere());
        scene.add(obj);
        cam.position.copy(sphere.center).add(new T.Vector3(4,4,7));
        cam.lookAt(sphere.center);cam.zoom=.98/sphere.radius;cam.updateProjectionMatrix();
        renderer.setRenderTarget(target);renderer.render(scene,cam);
        scene.remove(obj);
        const data=new Uint8Array(n*n*4);
        renderer.readRenderTargetPixels(target,0,0,n,n,data);
        img=ctx.createImageData(n,n);
        for(let row=0;row<n;row++)img.data.set(data.subarray(row*n*4,(row+1)*n*4),(n-row-1)*n*4);
        cache.set(id,img);
      }
      ctx.putImageData(img,0,0);
    }
  }finally{renderer.setRenderTarget(prev);target.dispose()}
}
