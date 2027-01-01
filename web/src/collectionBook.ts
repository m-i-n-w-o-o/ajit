import {records} from "./classification.ts";
import {pieces} from "./furniture.ts";
import {channels,labels,enabled,boxPool,miningPool} from "./itemDistribution.ts";

// Steps are installed as a flight. Legacy individual steps are not collectible.
export const bookRows=Array.from(records.values()).filter(r=>!["d:10","d:11"].includes(r.key));
export const sourceNames=(key:string)=>[
 ...channels.filter(c=>enabled(key,c)).map(c=>labels[c]),
 ...(records.get(key)?.craftRecipe?["조합"]:[])
];
export function thumbFor(key:string){
  if(key.startsWith("i:")&&+key.slice(2)>=423)return "i-"+(377+(+key.slice(2)-423)%2)+".webp";
  const row=key.startsWith("d:")&&pieces.get(+key.slice(2));
  return (row&&row.id>=42?"d-"+row.model:key.replaceAll(":","-"))+".webp";
}
export function book(container:HTMLElement,owned:(key:string)=>boolean,wish?:(a:HTMLElement,key:string)=>void){
  const controls=document.createElement("div"),cards=document.createElement("div"),rate=document.createElement("b");
  controls.className="book-controls";cards.className="book-cards";
  container.replaceChildren(controls,cards);
  const filters=[bookRows.map(r=>r.tab),bookRows.map(r=>r.grade),bookRows.flatMap(r=>sourceNames(r.key))].map((values,i)=>{
    const el=document.createElement("select"),name=["분류","등급","획득처"][i];
    el.setAttribute("aria-label",name);el.add(new Option("전체",""));
    for(const v of new Set(values))el.add(new Option(v,v));
    const label=document.createElement("label");label.textContent=name;label.append(el);controls.append(label);
    el.onchange=draw;return el;
  });
  const mines=miningPool(),weight=mines.reduce((n,i)=>n+i.weight,0),boxes=[1,2,3,4,5].map(n=>boxPool(n));
  controls.append(rate);
  function draw(){
    const [tab,grade,source]=filters.map(s=>s.value);
    const list=bookRows.filter(r=>(!tab||r.tab===tab)&&(!grade||r.grade===grade)&&(!source||sourceNames(r.key).includes(source)));
    const n=list.filter(r=>owned(r.key)).length;
    rate.textContent='수집 '+n+' / '+list.length+' · '+Math.floor(n*100/(list.length||1))+'%';
    cards.replaceChildren();
    for(const r of list){
      const a=document.createElement("article"),img=document.createElement("img");
      img.loading="lazy";img.src=import.meta.env.BASE_URL+"thumbs/"+thumbFor(r.key);img.alt="";
      const mine=mines.find(i=>i.key===r.key),chance=mine?["채굴 "+(100*mine.weight/weight).toFixed(4)+"%"]:[];
      boxes.forEach((b,i)=>{if(b.some(v=>v.key===r.key))chance.push("+"+(i+1)+" 상자 "+(100/b.length).toFixed(3)+"%")});
      a.dataset.key=r.key;a.append(img);
      for(const line of [(owned(r.key)?"✓ ":"")+r.name,[r.grade,r.option,r.obtain||sourceNames(r.key).join(" · "),...chance].filter(Boolean).join(" · ")]){
        const el=document.createElement(a.children.length===1?"strong":"small");el.textContent=line;a.append(el);
      }
      cards.append(a);wish?.(a,r.key);
    }
  }
  draw();
}
