import {channels,labels,enabled,miningPool,boxPool,items} from "./itemDistribution";
import {isAdmin} from "./wardrobe";
import {goods,bricks,kinds,insects,recipes,FIELD_PER_HOUR,WING_RATE,type Kind} from "./economy";
import {samples,tierFor,wingIds,operatorIds,slots,type Wardrobe} from "./wardrobe";
import {EMOTES} from "./character";
import {brickIcon} from "./clay";

export const sections=["벽돌·광물","풀·곤충","행운상자","인물·표정","장비·세트","탈것·날개"];
export const chest=(i:number)=>'<span class="chest t'+(i+1)+'" aria-hidden="true"><i></i><b></b></span>';
export const cost=(i:number)=>Object.entries(recipes[i]).map(([key,n])=>
  (key==="insects"?"희귀 곤충":goods[key as Kind][0])+" "+n).join(" · ");
const grades=["일반","고급","희귀","영웅","전설"];

const art=(s:string)=>'<span class="symbol">'+s+'</span>';
import {looks,faceNames} from "./itemNames";
export function catalog(index:number,counts:Record<string,number>,gear:Wardrobe,seen:number[],gender:string){
  const cards:string[]=[];
  let owned=0;
  const mines=miningPool(isAdmin()),total=mines.reduce((n,i)=>n+i.weight,0);
  const boxes=recipes.map((_,i)=>boxPool(i+1,isAdmin()));
  const sources=(k:string)=>channels.filter(c=>enabled(k,c)&&(c!=="admin"||isAdmin())).map(c=>labels[c]).join(" · ")||"지급 중단";
  const rareWing=(key:string)=>key.startsWith("i:")&&wingIds.includes(+key.slice(2));
  const chances=(key:string)=>{
    const entries:string[]=[];
    const mine=mines.find(i=>i.key===key);
    if(mine)entries.push("채굴 "+Number((100*mine.weight/total).toFixed(5))+"%");
    boxes.forEach((box,i)=>{
      if(!box.some(b=>b.key===key))return;
      const wings=box.filter(b=>rareWing(b.key)).length,rest=box.length-wings;
      const rareRate=!rest?1:wings?WING_RATE:0;
      const rate=rareWing(key)?rareRate/wings:(1-rareRate)/rest;
      entries.push("+"+(i+1)+" "+Number((rate*100).toFixed(6))+"%");
    });
    return entries.join(" · ")||"—";
  };
  function add(image:string,name:string,grade:string,source:string,chance:string,has:boolean){
    if(has)owned++;
    cards.push('<li data-owned="'+has+'">'+image+'<div><small>'+grade+' · '+(has?"보유":"미보유")+'</small><strong>'+name+'</strong><span>'+source+'</span><span>확률 '+chance+'</span></div></li>');
  }
  if(index<2)for(const k of kinds){
    const building=bricks.includes(k)||k==="stone"||k==="gold";
    if(building!==(index===0))continue;
    const [name,,color,n]=goods[k];
    const rare=insects.includes(k),field=rare||k==="ginseng";
    const picture=bricks.includes(k)?brickIcon(color,k==="brick"):art(building?(k==="gold"?"🪙":"🪨"):k==="weed"||k==="ginseng"?"🌿":"🪲");
    add(picture,name,k==="legend"?"유니크":field||n<100?"희귀":n<500?"고급":"일반",sources(k),
      field&&enabled(k,"mine")?((1-Math.exp(-FIELD_PER_HOUR/3600))*100/(rare?insects.length:1)).toFixed(6)+"% / 초":chances(k),counts[k]>0);
  }
  if(index===2)recipes.forEach((_,i)=>{
    const k="b:"+(i+1);
    add(chest(i),"+"+(i+1)+" 행운상자",grades[i],sources(k)+(enabled(k,"shop")?" · 교환 "+cost(i):"")+"<br>구성품 "+boxes[i].length+"종",
      chances(k),counts[k]>0);
  });
  if(index===3){
    looks.forEach(([title,...values],i)=>values.forEach((v,j)=>{
      const active=j===(i===0&&gender==="female"?1:0);
      add(art(["✂","🎨","👁","🎨","👄","🎨"][i]),title+" · "+v,"기본",sources("look:"+i+":"+j),chances("look:"+i+":"+j),active||counts["look:"+i+":"+j]>0);
    }));
    faceNames.forEach((v,i)=>add(art(["🙂","😊","😄","😍","☺️","😭","😠","😆","😮","😴","😉","🤔"][i]),"표정 · "+v,"표정",sources("face:"+i),chances("face:"+i),i<8||counts["face:"+i]>0));
    EMOTES.forEach(e=>add(art(e.icon),"이모트 · "+e.label,"기본",sources("emote:"+e.id),chances("emote:"+e.id),true));
  }
  if(index>=4)samples.forEach((item,id)=>{
    const {slot,name,number,color}=item;
    if((slot===5||slot===6)!==(index===5))return;
    const tier=tierFor(number??0),wing=wingIds.includes(id),admin=operatorIds.includes(id);
    const img='<img class="symbol" data-thumb="'+id+'" alt="" style="background:'+color+'36">';
    add(img,"#"+id+" "+name,admin?"운영자":wing?"극희귀":tier>=2?"고급":"일반",
      sources("i:"+id)+" · "+slots[slot]+(seen.includes(id)?" · 수집 기록":""),
      chances("i:"+id),gear.owned.includes(id));
  });
  if(index===4)for(const item of items){
    if(!/^(d:|vault:|family$|rename$|rope$|hoe$)/.test(item.key))continue;
    add(art(item.key==="rope"?"🪢":item.key.startsWith("d:")?"🪑":"🎟️"),item.name,item.category,sources(item.key),chances(item.key),counts[item.key]>0);
  }
  const percent=Math.round(owned*100/cards.length);
  return '<div class="catalog-progress">수집률 '+percent+'% <progress max="'+cards.length+'" value="'+owned+'"></progress> '+owned+' / '+cards.length+
    (index===4?" · 남녀 40세트":"")+'</div><ul class="catalog">'+cards.join("")+"</ul>";
}
