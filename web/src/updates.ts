import {App} from "@capacitor/app";
import {Capacitor} from "@capacitor/core";

import {updateKey,type Release} from "./release";
declare const AJIT_RELEASE:Release;
export function watchUpdates(){
  const platform=Capacitor.getPlatform();
  const native=platform==="android"||platform==="ios";
  const base=native?"https://m-i-n-w-o-o.github.io/ajit/preview/v3-phase1/":document.baseURI;
  let announced="",busy=false;
  const check=async()=>{
    if(busy||document.hidden||document.querySelector("#update-dialog"))return;
    busy=true;
    try{
      const response=await fetch(new URL("version.json",base),{cache:"no-store"});
      if(!response.ok)return;
      const latest:typeof AJIT_RELEASE=await response.json();
      const key=updateKey(AJIT_RELEASE,latest,native?{...await App.getInfo(),platform}:undefined);
      if(!key||key===announced)return;
      try{if(localStorage.getItem(key))return}catch{/* Private storage may be unavailable. */}
      const d=document.createElement("dialog");
      d.id="update-dialog";
      d.innerHTML='<div class="folder-title">업데이트</div><h2>새 업데이트가 있어요</h2><strong></strong><p></p><footer><button>나중에</button><button>업데이트하기</button></footer>';
      d.querySelector("strong")!.textContent="v"+latest.version+" · "+(latest.build?"빌드 "+latest.build+" · ":"")+latest.bundle;
      d.querySelector("p")!.textContent=latest.notes;
      const [later,apply]=d.querySelectorAll("button");
      later.onclick=()=>d.close();
      apply.onclick=()=>{
        window.dispatchEvent(new Event("ajit:flush"));
        if(native){
          location.href=platform==="ios"?"itms-beta://":"https://github.com/m-i-n-w-o-o/ajit/actions/workflows/android-apk.yml";
        }else{
          const url=new URL(location.href);
          url.searchParams.set("update",latest.bundle);location.replace(url);
        }
      };
      d.onclose=()=>d.remove();document.body.append(d);d.showModal();announced=key;
      try{localStorage.setItem(key,"1")}catch{/* Session-only deduplication. */}
    }catch{/* Offline play remains available. */}finally{busy=false}
  };
  void check();
  document.addEventListener("visibilitychange",check);
  window.setInterval(check,300000);
}
