import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
declare const AVAILABLE_MODELS:string[];
export async function slot(name:string, fallback?:string, required:string[]=[]){
  const loader=new GLTFLoader();
  for(const file of [AVAILABLE_MODELS.includes(name+".glb")?name:null,fallback]){
    if(!file)continue;
    try{
      const {scene}=await loader.loadAsync(new URL("assets/"+file+".glb",document.baseURI).href);
      if(!scene.getObjectByProperty("isMesh",true)||required.some(k=>!scene.getObjectByName(k)))continue;
      scene.userData.original=file===fallback;
      return scene;
    }catch{console.warn("모델 대체",file)}
  }
  return null;
}
