import {tabs,grades} from "./classification";
import "./manager.css";
import {items,channels,labels,defaults,snapshot,saveRules,validate,type Source} from "./itemDistribution";
const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const category=q<HTMLSelectElement>("#category"),search=q<HTMLInputElement>("#search"),message=q("output");
let rules=snapshot(),visible=items;
const grade=q<HTMLSelectElement>("#grade"),sort=q<HTMLSelectElement>("#sort");
let tab=tabs[0];
for(const g of grades)grade.add(new Option(g+" ("+items.filter(i=>i.grade===g).length+")",g));
for(const t of tabs){
  const b=document.createElement("button");
  b.textContent=t+" "+items.filter(i=>t===tabs[0]||i.tab===t).length;
  b.setAttribute("aria-pressed",String(t===tab));
  b.onclick=()=>{
    tab=t;
    for(const el of q("#tabs").children)el.setAttribute("aria-pressed",String(el===b));
    b.scrollIntoView({inline:"nearest",block:"nearest"});refresh();
  };
  q("#tabs").append(b);
}
const counts=new Map<string,number>();
for(const {category:c} of items)counts.set(c,(counts.get(c)??0)+1);
counts.forEach((n,c)=>category.add(new Option(c+" ("+n+")",c)));
for(const c of channels){
  const th=document.createElement("th");
  th.innerHTML='<input type="checkbox" aria-label="'+labels[c]+' 전체 선택"> '+labels[c];
  const box=th.querySelector("input")!;
  box.onchange=()=>{for(const i of visible)if(i.grade!=="기본")rules[i.key][c]=box.checked;dirty();render()};
  q("thead tr").append(th);
}
function dirty(){changed=true;message.textContent="저장 전 변경 사항"}
function headers(){
  q("#count").textContent=visible.length+" / "+items.length+"개";
  document.querySelectorAll<HTMLInputElement>("th input").forEach((b,i)=>{
    const mutable=visible.filter(i=>i.grade!=="기본");
    const n=mutable.filter(v=>rules[v.key][channels[i]]).length;
    b.checked=!!n&&n===mutable.length;b.indeterminate=n>0&&n<mutable.length;b.disabled=!mutable.length;
  });
}
function render(){
  visible=items.filter(i=>(tab===tabs[0]||tab===i.tab)&&(!grade.value||grade.value===i.grade)&&(!category.value||category.value===i.category)&&(i.name+" "+i.key).toLowerCase().includes(search.value.trim().toLowerCase()));
  if(sort.value!=="0")visible.sort((a,b)=>Number(sort.value)*(grades.indexOf(a.grade)-grades.indexOf(b.grade)));
  q("tbody").innerHTML=visible.map(({key,name,category,option,grade,obtain},i)=>'<tr><td data-category="'+category+'"><button class="thumb" data-index="'+i+'" aria-label="'+name+' 확대"><img alt="" src="'+photo(key)+'"></button><strong><b class="grade g'+(grades.indexOf(grade)-1)+'">'+grade+'</b> '+name+'</strong><small>'+key+'</small><span class=effect>'+option+(obtain?' · '+obtain:'')+'</span></td><td>'+category+'</td>'+
    channels.map(c=>'<td><input type="checkbox" data-key="'+key+'" data-source="'+c+'" aria-label="'+name+" "+labels[c]+'" '+(grade==="기본"?"disabled":rules[key][c]?"checked":"")+'></td>').join("")+'</tr>').join("");
  headers();
}
q("tbody").onchange=e=>{
  const b=e.target as HTMLInputElement;
  rules[b.dataset.key!][b.dataset.source as Source]=b.checked;dirty();headers();
};
function refresh(){render();q("section").scrollTop=0}
grade.onchange=sort.onchange=category.onchange=search.oninput=refresh;
for(const id of ["all","none","reset"])q("#"+id).onclick=()=>{
  const initial=defaults();
  for(const {key,grade} of visible)if(grade!=="기본")for(const c of channels)rules[key][c]=id==="reset"?initial[key][c]:id==="all";
  dirty();render();
};
q("#save").onclick=()=>{
  try{saveRules(rules);changed=false;message.textContent="저장 완료"}catch{message.textContent="저장 공간을 확인하세요"}
};
q("#export").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(rules,null,2)],{type:"application/json"}));
  a.download="ajit-items.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
const file=q<HTMLInputElement>("#import");
file.onchange=async()=>{
  if(!file.files?.[0])return;
  try{rules=validate({...defaults(),...JSON.parse(await file.files[0].text())});render();dirty()}
  catch{message.textContent="잘못된 JSON 또는 아이템 목록입니다."}
  file.value="";
};
let changed=false;
render();
window.addEventListener("distributionchange",()=>{
  if(changed){message.textContent="다른 탭에서 변경됨 · 저장 전 확인하세요";return}
  rules=snapshot();render();
});

function photo(key:string){return "./thumbs/"+key.replaceAll(":","-")+".webp"}
const viewer=q<HTMLDialogElement>("#viewer");
let index=0;
function show(i:number){
  index=(i+visible.length)%visible.length;
  const item=visible[index];
  q<HTMLImageElement>("#photo").src=photo(item.key);
  q("#itemName").textContent=item.name;
  q("#meta").textContent=item.category+" · "+item.key+" · "+item.grade+"\n"+item.option+"\n"+(item.obtain||channels.filter(c=>rules[item.key][c]).map(c=>labels[c]).join(" · ")||"지급 중단");
  q("#position").textContent=(index+1)+" / "+visible.length;
  if(!viewer.open)viewer.showModal();
}
q("tbody").onclick=e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>(".thumb");
  if(button)show(Number(button.dataset.index));
};
q("#prev").onclick=()=>show(index-1);
q("#next").onclick=()=>show(index+1);
q("#dismiss").onclick=()=>viewer.close();
viewer.onkeydown=e=>{
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();show(index+(e.key==="ArrowLeft"?-1:1));
  }
};
viewer.onclick=e=>{
  const b=viewer.getBoundingClientRect();
  if(e.target===viewer&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))viewer.close();
};
