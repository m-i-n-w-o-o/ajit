import {items,channels,labels,defaults,snapshot,saveRules,validate,type Source} from "./itemDistribution";
const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const category=q<HTMLSelectElement>("#category"),search=q<HTMLInputElement>("#search"),message=q("output");
let rules=snapshot(),visible=items;
const counts=new Map<string,number>();
for(const {category:c} of items)counts.set(c,(counts.get(c)??0)+1);
counts.forEach((n,c)=>category.add(new Option(c+" ("+n+")",c)));
for(const c of channels){
  const th=document.createElement("th");
  th.innerHTML='<input type="checkbox" aria-label="'+labels[c]+' 전체 선택"> '+labels[c];
  const box=th.querySelector("input")!;
  box.onchange=()=>{for(const i of visible)rules[i.key][c]=box.checked;dirty();render()};
  q("thead tr").append(th);
}
function dirty(){message.textContent="저장 전 변경 사항"}
function headers(){
  q("#count").textContent=visible.length+" / "+items.length+"개";
  document.querySelectorAll<HTMLInputElement>("th input").forEach((b,i)=>{
    const n=visible.filter(v=>rules[v.key][channels[i]]).length;
    b.checked=!!n&&n===visible.length;b.indeterminate=n>0&&n<visible.length;b.disabled=!visible.length;
  });
}
function render(){
  visible=items.filter(i=>(!category.value||category.value===i.category)&&(i.name+" "+i.key).toLowerCase().includes(search.value.trim().toLowerCase()));
  q("tbody").innerHTML=visible.map(({key,name,category})=>'<tr><td data-category="'+category+'"><strong>'+name+'</strong><small>'+key+'</small></td><td>'+category+'</td>'+
    channels.map(c=>'<td><input type="checkbox" data-key="'+key+'" data-source="'+c+'" aria-label="'+name+" "+labels[c]+'" '+(rules[key][c]?"checked":"")+'></td>').join("")+'</tr>').join("");
  headers();
}
q("tbody").onchange=e=>{
  const b=e.target as HTMLInputElement;
  rules[b.dataset.key!][b.dataset.source as Source]=b.checked;dirty();headers();
};
category.onchange=search.oninput=()=>{render();q("section").scrollTop=0};
for(const id of ["all","none","reset"])q("#"+id).onclick=()=>{
  const initial=defaults();
  for(const {key} of visible)for(const c of channels)rules[key][c]=id==="reset"?initial[key][c]:id==="all";
  dirty();render();
};
q("#save").onclick=()=>{
  try{saveRules(rules);message.textContent="저장 완료"}catch{message.textContent="저장 공간을 확인하세요"}
};
q("#export").onclick=()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(rules,null,2)],{type:"application/json"}));
  a.download="ajit-items.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
const file=q<HTMLInputElement>("#import");
file.onchange=async()=>{
  if(!file.files?.[0])return;
  try{rules=validate(JSON.parse(await file.files[0].text()));render();dirty()}
  catch{message.textContent="잘못된 JSON 또는 아이템 목록입니다."}
  file.value="";
};
render();
