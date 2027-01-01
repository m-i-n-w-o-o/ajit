import {enabled} from "./itemDistribution";
import {blank,cellAt,edge,key,names,price,stair,STEPS,valid,type Layout} from "./decor";
import {finished,legacyCells} from "./grid";
import type {Family,FamilyState} from "./family";
import {bricks,goods,won} from "./economy";
import {choose} from "./rope";

const sections=["외벽 · 계단","실내 가구","코지","블랙"];
function art(id:number){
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
  private step=1;
  constructor(private fam:()=>Family,private buy:(value:number)=>boolean,private save:()=>void){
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
  }
  shop(tab=0,focus=tab===3?33:tab*12){
    const available=(id:number)=>(id>=33?3:Math.floor(id/12))===tab&&enabled("d:"+id,"shop");
    if(!available(focus))focus=names.findIndex((_,id)=>available(id));
    if(focus<0)return this.open(tabs(sections,tab)+"<p>판매 중인 상품이 없어요.</p>",b=>this.shop(+b.tab!));
    const items=names.map((name,id)=>available(id)?
      '<button data-item="'+id+'" title="'+name+'" aria-pressed="'+(focus===id)+'">'+art(id)+'</button>':"").join("");
    this.open(tabs(sections,tab)+'<div class="catalogue">'+items+'</div><aside>'+art(focus)+
      '<strong>'+names[focus]+'</strong><small>보유 '+(this.stock[focus]||0)+'개 · '+won(price(focus))+'</small><button data-buy>구매</button>'+
      (stair(focus)?'<button data-bulk>20칸 구매 · '+won(price(focus)*20)+'</button>':'')+'</aside>',b=>{
      if(b.tab!==undefined)return this.shop(+b.tab);
      if(b.item!==undefined)return this.shop(tab,+b.item);
      const n=b.bulk!==undefined?20:1,total=n*price(focus);
      choose(names[focus]+" "+n+"개 · "+won(total)+"에 구매할까요?",["취소","구매"],i=>{
        if(i!==1||!available(focus)||!this.buy(total))return;
        this.stock[focus]=(this.stock[focus]||0)+n;this.save();this.shop(tab,focus);
      });
    });
  }
  edit(){
    const f=this.fam();if(!f.ownsPlot())return;
    if(!f.floors)return choose("외벽을 32단까지 모두 채워 1층을 완성하세요.",["확인"],()=>{});
    this.floor=Math.min(f.floors-1,this.floor);this.plan(f.state,true,f.name);
  }
  info(s:FamilyState,name:string){this.floor=0;this.plan(s,false,name)}
  private plan(s:FamilyState,edit:boolean,name:string){
    const f=this.fam(),n=finished(s.cells??legacyCells(s.wall.length)),l:Layout=s.decor?.[this.floor]??blank();
    const list=Array.from({length:n},(_,i)=>(i+1)+"층");
    const grid=Array.from({length:121},(_,k)=>{
      const {x,z}=cellAt(k),a=l.items.find(p=>p.x===x&&p.z===z);
      return '<button data-cell="'+k+'" class="'+(edge(x,z)?"rim ":"")+(l.hole===k?"hole":"")+'" title="'+(a?names[a.id]:"")+'">'+(a?art(a.id)+(stair(a.id)?'<b>'+a.step+'</b>':""):"")+(l.hole===k?"↕":"")+'</button>';
    }).join("");
    const options=names.map((label,id)=>this.stock[id]?'<option value="'+id+'" '+(this.selected===id?'selected':'')+'>'+label+" × "+this.stock[id]+'</option>':"").join("");
    const people=[s.ownerName??s.base,...s.members].map(m=>safe(m)+" Lv."+(s.levels?.[m]??1)).join(" · ");
    this.open(tabs(list.length?list:["팸 정보"],this.floor)+(n?'<div class="layout">'+grid+'</div>':'<strong>건축 중</strong>')+
      '<aside><strong>'+safe(name)+'</strong>'+(edit?
        '<select><option value="-1">천장 통로 뚫기 / 닫기</option><option value="-2">설치물 회수</option>'+options+'</select>'+
        '<label>계단 높이 <input type="number" min="1" max="20" value="'+this.step+'"> / 20</label><button data-turn>회전 '+this.turn*90+'°</button>'+
        '<small>가장자리는 벽면이에요. 계단은 낮은 칸부터 이어 놓고 마지막 칸에 통로를 뚫으세요.</small><output></output>':
        '<p>팸원<br>'+people+'</p><p>팸 창고<br>'+bricks.map((k,i)=>goods[k][0]+" "+(s.warehouse?.[i]??0)).join(" · ")+'</p><small>↕ 천장 통로</small>')+'</aside>',b=>{
      if(b.tab!==undefined){this.floor=+b.tab;return this.plan(s,edit,name)}
      if(!edit||!f.ownsPlot()||s!==f.state||this.floor>=f.floors)return;
      if(b.turn!==undefined){this.turn=(this.turn+1)%4;return this.edit()}
      const k=Number(b.cell),{x,z}=cellAt(k),id=this.selected;
      const warn=(msg:string)=>{this.d.querySelector("output")!.textContent=msg};
      if(id===-1)l.hole=l.hole===k?undefined:k;
      else if(id===-2){
        const i=l.items.findIndex(a=>a.x===x&&a.z===z);if(i<0)return;
        const [a]=l.items.splice(i,1);this.stock[a.id]=(this.stock[a.id]||0)+1;
      }else{
        const item={x,z,id,turn:this.turn,step:this.step};
        if(!valid(item))return warn("벽에 붙은 칸과 1~20단 높이를 선택하세요.");
        if(l.items.some(a=>a.x===x&&a.z===z))return warn("이미 사용 중인 칸이에요.");
        if(!this.stock[id])return;
        this.stock[id]--;l.items.push(item);
        if(stair(id))this.step=Math.min(STEPS,this.step+1);
        if(!this.stock[id])this.selected=-1;
      }
      (s.decor??=[])[this.floor]=l;f.save();this.edit();
    });
    const select=this.d.querySelector("select"),input=this.d.querySelector("input");
    if(select&&input){
      select.value=String(this.selected);
      select.onchange=()=>this.selected=+select.value;
      input.oninput=()=>this.step=input.valueAsNumber;
    }
  }
}
