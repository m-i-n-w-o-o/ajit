import "./hudEditor.css";

const defaults={
  joystick:[.09,.77],"chat-dock":[.45,.90],"jump-button":[.83,.75],attack:[.715,.68],
  "emote-button":[.72,.905],fly:[.895,.57],ride:[.95,.72],descend:[.93,.9]
};
type Id=keyof typeof defaults;
type Placement={x:number;y:number;scale:number;opacity:number};
type Layout=Record<Id,Placement>;
const ids=Object.keys(defaults) as Id[],storage="ajit.hud.279";
function preset(left=false){
  return Object.fromEntries(ids.map(id=>{
    const [x,y]=defaults[id];
    return [id,{x:left?1-x:x,y,scale:1,opacity:1}];
  })) as Layout;
}
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
const el=(id:Id)=>document.getElementById(id)!;

export function setupHUD(){
  const root=document.getElementById("overlay")!;
  let saved:Layout|undefined;
  try{
    const data=JSON.parse(localStorage.getItem(storage)??"null");
    if(ids.every(id=>["x","y","scale","opacity"].every(k=>Number.isFinite(data?.[id]?.[k]))))saved=data;
  }catch{/* Invalid device preferences revert to CSS defaults. */}
  const layer=document.createElement("div");
  layer.id="edit279";layer.hidden=true;
  layer.innerHTML=`<section><header><select aria-label="배치 프리셋"><option>기본 배치</option><option>왼손 배치</option></select><button>나가기</button><button>초기화</button><button>저장</button></header>
  <div class="adjust"><div><label>투명도<input type="range" min="30" max="100"><output></output></label>
  <label>버튼 크기<input type="range" min="70" max="150"><output></output></label></div>
  <aside><button aria-label="위">▲</button><button aria-label="왼쪽">◀</button><button aria-label="오른쪽">▶</button><button aria-label="아래">▼</button></aside></div>
  <button class="fold" aria-label="패널 접기">⌃</button></section>`;
  document.body.append(layer);
  let draft:Layout|undefined,selected:Id="joystick";
  const panel=layer.querySelector("section")!,select=panel.querySelector("select")!;
  const inputs=panel.querySelectorAll("input"),outputs=panel.querySelectorAll("output");
  const safe=document.createElement("div");safe.className="safe279";document.body.append(safe);
  const handles=new Map<Id,HTMLElement>();
  const read=()=>{
    if(!draft)return;
    const p=draft[selected];
    [p.opacity,p.scale].forEach((v,i)=>{inputs[i].value=String(Math.round(v*100));outputs[i].value=inputs[i].value+"%"});
  };
  function paint(){
    const layout=draft??saved;
    root.classList.toggle("custom279",!!layout);
    if(!layout)return;
    const r=safe.getBoundingClientRect();
    for(const id of ids){
      const node=el(id),p=layout[id],handle=handles.get(id)!;
      const scale=clamp(p.scale,.7,1.5);
      const w=node.offsetWidth*scale,h=node.offsetHeight*scale;
      const x=r.left+clamp(p.x*r.width,w/2,r.width-w/2),y=r.top+clamp(p.y*r.height,h/2,r.height-h/2);
      node.style.setProperty("--x279",x+"px");node.style.setProperty("--y279",y+"px");
      node.style.setProperty("--s279",String(scale));node.style.setProperty("--o279",String(clamp(p.opacity,.3,1)));
      if(!draft)continue;
      p.x=(x-r.left)/r.width;p.y=(y-r.top)/r.height;
      handle.classList.toggle("chosen",id===selected);
      Object.assign(handle.style,{left:x-w/2+"px",top:y-h/2+"px",width:w+"px",height:h+"px"});
    }
  }
  function shift(dx:number,dy:number){
    if(!draft)return;
    const r=safe.getBoundingClientRect(),p=draft[selected];
    p.x+=dx/r.width;p.y+=dy/r.height;paint();
  }
  let drag:{pointer:number;x:number;y:number}|undefined;
  const resize=new ResizeObserver(()=>paint());
  for(const id of ids){
    const node=el(id);resize.observe(node);
    const handle=document.createElement("button");handle.className="grip";
    handle.setAttribute("aria-label",(node.getAttribute("aria-label")||node.textContent||id)+" 위치");
    handle.innerHTML="<i></i>".repeat(8);
    layer.append(handle);handles.set(id,handle);
    handle.onpointerdown=e=>{
      if(drag)return;
      e.preventDefault();handle.setPointerCapture(e.pointerId);
      drag={pointer:e.pointerId,x:e.clientX,y:e.clientY};selected=id;paint();read();
    };
    handle.onpointermove=e=>{
      if(drag?.pointer!==e.pointerId)return;
      shift(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
    };
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=e=>{
      if(drag?.pointer===e.pointerId)drag=undefined;
    };
  }
  resize.observe(safe);
  inputs.forEach((v,i)=>v.oninput=()=>{
    if(draft){draft[selected][i?"scale":"opacity"]=Number(v.value)/100;read();paint()}
  });
  panel.querySelectorAll("aside button").forEach((b,i)=>{
    const [dx,dy]=[[0,-1],[-1,0],[1,0],[0,1]][i];(b as HTMLButtonElement).onclick=()=>shift(dx,dy);
  });
  const [exit,reset,save]=panel.querySelectorAll("header button");
  function close(){
    draft=drag=undefined;layer.hidden=true;root.classList.remove("editing279");paint();
    window.dispatchEvent(new Event("ajit:modal"));
  }
  exit.addEventListener("click",close);
  reset.addEventListener("click",()=>{select.selectedIndex=0;draft=preset();paint();read()});
  save.addEventListener("click",()=>{
    if(!draft)return;
    localStorage.setItem(storage,JSON.stringify(draft));saved=draft;close();
  });
  select.onchange=()=>{draft=preset(!!select.selectedIndex);paint();read()};
  const fold=panel.querySelector<HTMLButtonElement>(".fold")!;
  fold.onclick=()=>fold.textContent=panel.classList.toggle("folded")?"⌄":"⌃";
  window.addEventListener("ajit:edit-hud",()=>{
    window.dispatchEvent(new Event("ajit:modal"));
    selected="joystick";draft=structuredClone(saved??preset());select.selectedIndex=0;
    root.classList.add("editing279");layer.hidden=false;panel.classList.remove("folded");fold.textContent="⌃";paint();read();
  });
  paint();
}
