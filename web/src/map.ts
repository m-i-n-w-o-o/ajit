import {campus as site,civicPoint} from "./council";
import {rings} from "./navigation";
import {arenas} from "./circuit";
import type {AjitWorld} from "./world";
import type {Family} from "./family";

interface Place {name:string;x:number;z:number;kind:string;id:string}
const pct=(v:number)=>50+v*50/117+"%";
const clamp=(n:number)=>Math.min(117,Math.max(-117,n));

export class TownMap {
  private modal=document.createElement("dialog");
  private mini=document.querySelector<HTMLButtonElement>("#mini-map")!;
  private large:HTMLElement;
  private arrows:HTMLElement[]=[];
  private places:Place[]=[];
  private family?:Family;
  private staffCount=-1;
  private position="";
  constructor(private world:AjitWorld,private travel:(x:number,z:number)=>void){
    this.modal.id="town-map";this.modal.classList.add("oak");
    this.modal.innerHTML='<h2>동네 지도</h2><button aria-label="지도 닫기">×</button><div class="atlas"></div><footer><nav></nav></footer>';
    document.body.append(this.modal);
    this.large=this.modal.querySelector(".atlas")!;
    this.mini.onclick=()=>this.modal.showModal();
    this.modal.querySelector("button")!.addEventListener("click",()=>this.modal.close());
    this.modal.onclick=e=>{
      const button=(e.target as Element).closest<HTMLElement>("[data-place]");
      const pin=this.places.find(p=>p.id===button?.dataset.place);
      if(pin){
        this.modal.close();if(pin.kind==="council"){const p=civicPoint(0,19);return this.travel(p.x,p.z)}
        this.travel(pin.x,pin.z+(pin.kind==="service"?2:6.6));return;
      }
      if(!this.large.contains(e.target as Node))return;
      const r=this.large.getBoundingClientRect();
      this.modal.close();
      this.travel(clamp(234*(e.clientX-r.left)/r.width-117),clamp(234*(e.clientY-r.top)/r.height-117));
    };
  }
  sync(family:Family){
    this.family=family;
    this.staffCount=this.world.staff.length;
    this.position="";
    this.places=this.world.staff.map(({service,npc})=>({
      id:service,name:({shop:"상점",bank:"은행",estate:"부동산",auction:"경매장",furniture:"가구점",beauty:"외모상점"})[service],kind:"service",
      x:npc.position.x,z:npc.position.z
    }));
    this.places.unshift({id:"council",kind:"council",name:"♜ 도시 의회",x:site.x,z:site.z});
    for(const a of arenas)this.places.push({...a,id:a.name,kind:"service"});
    for(const p of this.world.plots){
      if(p.ownerId)this.places.push({id:p.id,name:p.number+" · "+family.ownerName(p),x:p.x,z:p.z,kind:p===family.plot?"home":"neighbor"});
    }
    this.places.sort((a,b)=>Number(a.kind==="neighbor")-Number(b.kind==="neighbor"));
    const nav=this.modal.querySelector("nav")!;
    nav.replaceChildren();this.arrows=[];
    for(const map of [this.mini,this.large]){
      const small=map===this.mini;
      map.replaceChildren();
      for(const p of this.world.plots){
        const block=document.createElement("i");
        block.style.left=pct(p.x);block.style.top=pct(p.z);
        block.textContent=String(p.number);
        if(!small)block.title=String(p.number);
        map.append(block);
      }
      // Spread labels into free rows; retain the dots at their actual coordinates.
      const rows=[new Set<number>(),new Set<number>()];
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 234 234");svg.setAttribute("preserveAspectRatio","none");
      if(!small){
        for(const edge of rings){
          const ring=document.createElementNS("http://www.w3.org/2000/svg","rect");
          ring.setAttribute("x",String(117-edge));ring.setAttribute("y",String(117-edge));
          ring.setAttribute("width",String(2*edge));ring.setAttribute("height",String(2*edge));
          ring.setAttribute("rx","6");ring.setAttribute("fill","none");ring.setAttribute("stroke","#fae0ac");
          ring.setAttribute("stroke-width",edge===111?"2":"4");svg.append(ring);
        }
      }
      map.prepend(svg);
      for(const p of this.places){
        const dot=document.createElement("span");
        dot.className="pin "+p.kind;dot.style.left=pct(p.x);dot.style.top=pct(p.z);
        if(!small)dot.dataset.place=p.id;
        map.append(dot);
        const tag=document.createElement(small?"span":"button");
        tag.className="map-label "+p.kind;tag.textContent=p.name;
        const max=small?7:11;
        const half=rows[Number(p.x>=0)];
        const row=Math.max(0,Math.min(max-1,Math.floor((p.z+117)*max/234)));
        const next=Array.from({length:max},(_,i)=>i).sort((a,b)=>Math.abs(row-a)-Math.abs(row-b)).find(i=>!half.has(i));
        if(next!==undefined){
          half.add(next);
          const link=document.createElementNS(svg.namespaceURI,"line");
          link.setAttribute("x1",String(117+p.x));link.setAttribute("y1",String(117+p.z));
          link.setAttribute("x2",String(p.x<0?36:198));link.setAttribute("y2",String((next+.5)*234/max));
          svg.append(link);
          tag.style.top=(next+.5)*100/max+"%";
          tag.style[p.x<0?"left":"right"]=small?"4%":"6%";
          if(!small)tag.dataset.place=p.id;
          map.append(tag);
        }
        if(!small){
          const item=document.createElement("button");
          item.dataset.place=p.id;item.textContent=(p.kind==="home"?"내 팸 · ":"")+p.name;
          nav.append(item);
        }
      }
      const arrow=document.createElement("b");arrow.className="map-arrow";
      map.append(arrow);this.arrows.push(arrow);
    }
  }
  update(x:number,z:number,yaw:number,inside:boolean){
    if(this.family&&this.staffCount!==this.world.staff.length)this.sync(this.family);
    const key=[x.toFixed(2),z.toFixed(2),yaw.toFixed(2),inside].join();
    if(this.position===key)return;
    this.position=key;
    this.mini.disabled=inside;
    for(const arrow of this.arrows){
      arrow.style.left=pct(x);arrow.style.top=pct(z);
      arrow.style.transform="translate(-50%,-50%) rotate("+(Math.PI-yaw)+"rad)";
    }
  }
}
