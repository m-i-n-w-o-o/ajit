import {flight,floorPlan} from "./stairwell";
import {enabled} from "./itemDistribution";
import {blank,cellAt,edge,key,names,price,stair,STEPS,valid,type Layout} from "./decor";
import {finished,legacyCells} from "./grid";
import type {Family,FamilyState} from "./family";
import {bricks,goods,won} from "./economy";
import {choose} from "./rope";

import {editionIds,editions,paired,pieces} from "./furniture";
const shopLabel=(id:number)=>paired.has(id)?pieces.get(id)!.title+" · "+names[id]:names[id];
const sections=["외벽 · 창문",...editions];
function art(id:number):string{
  if(id>=42||paired.has(id))return `<canvas class="piece" width="128" height="128" data-model="${id}"></canvas>`;
  if(id>=24)return `<img class="piece hip" src="${import.meta.env.BASE_URL}thumbs/d-${id}.webp" alt="${names[id]}">`;
  const col=id%4,row=Math.floor(id%12/4);
  return '<i class="piece '+(id<12?"outer":"inner")+'" style="background-position:'+((id<12?[14,41,68,94]:[2,34,66,98])[col])+'% '+(id<12?[12,49,87]:[1,50,99])[row]+'%"></i>';
}
function tabs(labels:string[],index:number){
  return '<nav class="folders">'+labels.map((s,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===index)+'">'+s+'</button>').join("")+'</nav>';
}
const safe=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export class Workshop{
  stock:number[]=[];
  private d=document.createElement("dialog");
  private floor=0;
  private selected=-1;
  private turn=0;
  private bar=document.createElement("div");
  private moving=-1;
  get arranging(){return this.bar.isConnected}
  stop(){this.bar.remove();this.moving=-1;this.selected=-1}
  private allowed=()=>false;
  edit(level:number,allowed:()=>boolean){
    if(!allowed())return;
    this.allowed=allowed;this.floor=level;this.bar.id="furniture-bar";
    document.body.append(this.bar);this.toolbar();
  }
  private toolbar(){
    this.bar.innerHTML='<button data-end>완료</button><button data-turn>회전 '+this.turn*90+'°</button><button data-piece="-2">회수</button>'+
      [10,11].map(id=>'<button data-run="'+id+'">'+names[id]+' · '+won(price(id)*20)+'</button>').join("")+
      this.stock.map((n,id)=>n&&!stair(id)?'<button data-piece="'+id+'">'+shopLabel(id)+' × '+n+'</button>':"").join("")+
      '<output>가구 탭 → 이동할 칸 탭</output>';
    this.bar.onclick=e=>{
      const b=(e.target as HTMLElement).closest("button");if(!b)return;
      const f=this.fam();
      if(!this.allowed()||b.hasAttribute("data-end"))return this.stop();
      if(b.dataset.run){
        const id=+b.dataset.run;
        const l=f.state.decor?.[this.floor]??blank(),run=flight(this.floor,id);
        if(l.items.filter(v=>v.id===id).length===20)return this.warn("이미 설치된 계단이에요.");
        if(l.items.some(v=>!stair(v.id)&&run.some(r=>v.x===r.x&&v.z===r.z)))return this.warn("계단 위치를 먼저 비워 주세요.");
        if(!this.buy(price(id)*20,true))return;
        (f.state.decor??=[])[this.floor]=floorPlan({...l,items:[...l.items.filter(v=>!stair(v.id)),...run]},this.floor);
        f.save();this.save();this.stop();return;
      }
      if(b.hasAttribute("data-turn")){
        this.turn=(this.turn+1)%4;b.textContent="회전 "+this.turn*90+"°";
      }else{
        this.selected=Number(b.dataset.piece);this.moving=-1;
        for(const el of this.bar.querySelectorAll("button"))el.setAttribute("aria-pressed",String(el===b));
      }
    };
  }
  private warn(s:string){this.bar.querySelector("output")!.textContent=s}
  place(x:number,z:number){
    if(!this.arranging||!this.allowed())return this.stop();
    if(Math.max(Math.abs(x),Math.abs(z))>5)return this.warn("부지 안을 선택하세요.");
    const f=this.fam(),l=f.state.decor?.[this.floor]??blank();
    const i=l.items.findIndex(v=>v.x===x&&v.z===z&&!stair(v.id));
    if(this.selected===-2){
      if(i<0)return;
      const [piece]=l.items.splice(i,1);
      this.stock[piece.id]=(this.stock[piece.id]||0)+1;
    }else if(this.selected===-1){
      if(i<0)return;
      this.moving=i;this.selected=l.items[i].id;this.turn=l.items[i].turn;
      this.toolbar();return this.warn(names[this.selected]+" 이동 중");
    }else{
      const item={id:this.selected,x,z,step:1,turn:this.turn,suite:this.moving>=0?l.items[this.moving].suite:paired.has(this.selected)};
      if(!valid(item)||i>=0&&i!==this.moving||floorPlan(l,this.floor).items.some(v=>stair(v.id)&&v.x===x&&v.z===z))return this.warn("이미 사용 중이거나 설치할 수 없는 칸이에요.");
      if(this.moving>=0){
        if(l.items[this.moving]?.id!==item.id)return this.stop();
        l.items[this.moving]=item;
      }else{
        if(!this.stock[item.id])return;
        this.stock[item.id]--;l.items.push(item);
      }
    }
    (f.state.decor??=[])[this.floor]=l;f.save();this.save();this.moving=this.selected=-1;this.toolbar();
  }
  constructor(private fam:()=>Family,private buy:(value:number,inside?:boolean)=>boolean,private save:()=>void,private preview:(host:HTMLElement)=>void){
    window.addEventListener("distributionchange",()=>{
      if(this.d.open&&this.d.querySelector(".catalogue"))this.shop(Number(this.d.querySelector<HTMLElement>("nav [aria-pressed=true]")?.dataset.tab??0));
    });
    this.d.id="studio";document.body.append(this.d);
  }
  private open(html:string,click:(b:DOMStringMap)=>void){
    this.d.innerHTML=html+'<button class="shut" data-close>×</button>';
    this.d.onclick=e=>{
      const b=(e.target as Element).closest("button");
      if(b)b.hasAttribute("data-close")?this.d.close():click(b.dataset);
    };
    if(!this.d.open)this.d.showModal();
    this.preview(this.d);
  }
  shop(tab=0,focus=editionIds(tab)[0]){
    const available=(id:number)=>editionIds(tab).includes(id)&&enabled("d:"+id,"shop");
    if(!available(focus))focus=names.findIndex((_,id)=>available(id));
    if(focus<0)return this.open(tabs(sections,tab)+"<p>판매 중인 상품이 없어요.</p>",b=>this.shop(+b.tab!));
    const items=editionIds(tab).filter(available).map(id=>
      '<button data-item="'+id+'" title="'+shopLabel(id)+'" aria-pressed="'+(focus===id)+'">'+art(id)+'</button>').join("");
    this.open(tabs(sections,tab)+'<div class="catalogue">'+items+'</div><aside>'+art(focus)+
      '<strong>'+shopLabel(focus)+'</strong><small>보유 '+(this.stock[focus]||0)+'개 · '+won(price(focus))+'</small><button data-buy>구매</button>'+
      '</aside>',b=>{
      if(b.tab!==undefined)return this.shop(+b.tab);
      if(b.item!==undefined)return this.shop(tab,+b.item);
      const n=1,total=n*price(focus);
      choose(shopLabel(focus)+" "+n+"개 · "+won(total)+"에 구매할까요?",["취소","구매"],i=>{
        if(i!==1||!available(focus)||!this.buy(total))return;
        this.stock[focus]=(this.stock[focus]||0)+n;this.save();this.shop(tab,focus);
      });
    });
    const nav=this.d.querySelector("nav")!,button=nav.querySelector<HTMLElement>("[aria-pressed=true]");
    if(button)nav.scrollLeft=button.offsetLeft-nav.clientWidth/2;
  }
  info(s:FamilyState,name:string){this.floor=0;this.plan(s,false,name)}
  private plan(s:FamilyState,edit:boolean,name:string){
    const f=this.fam(),n=finished(s.cells??legacyCells(s.wall.length)),l:Layout=s.decor?.[this.floor]??blank();
    const list=Array.from({length:n},(_,i)=>(i+1)+"층");
    const grid=Array.from({length:121},(_,k)=>{
      const {x,z}=cellAt(k),a=l.items.find(p=>p.x===x&&p.z===z);
      return '<button data-cell="'+k+'" class="'+(edge(x,z)?"rim ":"")+(l.hole===k?"hole":"")+'" title="'+(a?names[a.id]:"")+'">'+(a?art(a.id)+(stair(a.id)?'<b>'+a.step+'</b>':""):"")+(l.hole===k?"↕":"")+'</button>';
    }).join("");
    const people=[s.ownerName??s.base,...s.members].map(m=>safe(m)+" Lv."+(s.levels?.[m]??1)).join(" · ");
    this.open(tabs(list.length?list:["팸 정보"],this.floor)+(n?'<div class="layout">'+grid+'</div>':'<strong>건축 중</strong>')+
      '<aside><strong>'+safe(name)+'</strong>'+
        '<p>팸원<br>'+people+'</p><p>팸 창고<br>'+bricks.map((k,i)=>goods[k][0]+" "+(s.warehouse?.[i]??0)).join(" · ")+'</p><small>↕ 천장 통로</small></aside>',b=>{
      if(b.tab!==undefined){this.floor=+b.tab;return this.plan(s,edit,name)}
    });
  }
}
