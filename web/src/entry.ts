import {cleanStart} from "./beta";
cleanStart(localStorage);
import {Capacitor} from "@capacitor/core";

// Give the web game a real landscape layout viewport, including top-layer
// dialogs. Browser hit testing inverts this single transform for every pointer,
// pinch, drag and canvas raycast. Never rotate the native Capacitor webview.
const url=new URL(location.href);
if(Capacitor.isNativePlatform()||import.meta.env.MODE==="ios"||import.meta.env.MODE==="android"){
  void import("./main");
}else if(window.frameElement?.id==="ajit-landscape"){
  void import("./main");
}else{
  const shell=document.querySelector<HTMLElement>("#game-shell")!;
  const frame=document.createElement("iframe");
  frame.id="ajit-landscape";
  frame.title="아지트 3D 월드";
  url.searchParams.set("ajitView","landscape");
  frame.src=url.href;
  document.body.style.cssText="margin:0;overflow:hidden;background:#e8f0e4";
  frame.style.cssText="display:block;border:0;width:100%;height:100%";
  shell.style.cssText="position:fixed;left:50%;top:50%;transform-origin:center";
  let reverse=false;
  function fit(){
    const portrait=innerHeight>innerWidth;
    shell.style.width=(portrait?innerHeight:innerWidth)+"px";
    shell.style.height=(portrait?innerWidth:innerHeight)+"px";
    shell.style.transform="translate(-50%,-50%) rotate("+((portrait?90:0)+(reverse?180:0))+"deg)";
  }
  window.addEventListener("resize",fit);
  fit();
  frame.onload=()=>{
    const doc=frame.contentDocument!;
    const controls=doc.createElement("div");
    controls.id="web-view-tools";
    controls.innerHTML='<button aria-label="회전" title="회전">↻</button><button aria-label="전체화면" title="전체화면">⛶</button>';
    const [rotate,full]=controls.querySelectorAll("button");
    rotate.onclick=()=>{reverse=!reverse;fit()};
    const sync=()=>{
      const on=!!document.fullscreenElement;
      full.textContent=on?"↙":"⛶";
      full.setAttribute("aria-pressed",String(on));
      full.title=on?"전체화면 종료":"전체화면";
      fit();
    };
    document.onfullscreenchange=sync;
    full.onclick=async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch{
        controls.setAttribute("data-note","이 브라우저는 전체화면을 지원하지 않아요");
        setTimeout(()=>controls.removeAttribute("data-note"),2600);
      }
    };
    doc.body.append(controls);
    sync();
    frame.focus();
  };
  shell.replaceChildren(frame);
}
