import {goods,bricks,kinds,insects,recipes,FIELD_PER_HOUR,WING_RATE,type Kind} from "./economy";
import {samples,sets,tierFor,wingIds,operatorIds,slots,type Wardrobe} from "./wardrobe";
import {EMOTES} from "./character";
import {brickIcon} from "./clay";

export const sections=["벽돌·광물","풀·곤충","행운상자","인물·표정","장비·세트","탈것·날개"];
export const chest=(i:number)=>'<span class="chest t'+(i+1)+'" aria-hidden="true"><i></i><b></b></span>';
export const cost=(i:number)=>Object.entries(recipes[i]).map(([key,n])=>
  (key==="insects"?"희귀 곤충":goods[key as Kind][0])+" "+n).join(" · ");
const grades=["일반","고급","희귀","영웅","전설"];

const art=(s:string)=>'<span class="symbol">'+s+'</span>';
const faceNames=["기본","웃음","반가움","사랑","쑥스러움","슬픔","분노","신남","놀람","졸림","윙크","고민"];
const looks=[
 ["헤어스타일","숏컷","단발","웨이브"],["헤어색","밤색","검정","모래색"],["눈 모양","둥근 눈","반달 눈"],
 ["눈색","갈색","초록","파랑"],["입 모양","미소","오목입"],["피부톤","살구","꿀빛","구릿빛"]
];
export function catalog(index:number,counts:Record<string,number>,gear:Wardrobe,seen:number[],gender:string){
  const cards:string[]=[];
  let owned=0;
  function add(image:string,name:string,grade:string,source:string,chance:string,has:boolean){
    if(has)owned++;
    cards.push('<li data-owned="'+has+'">'+image+'<div><small>'+grade+' · '+(has?"보유":"미보유")+'</small><strong>'+name+'</strong><span>'+source+'</span><span>확률 '+chance+'</span></div></li>');
  }
  if(index<2)for(const k of kinds){
    const building=bricks.includes(k)||k==="stone"||k==="gold";
    if(building!==(index===0))continue;
    const [name,,color,n]=goods[k];
    const rare=insects.includes(k),field=rare||k==="ginseng";
    const picture=bricks.includes(k)?brickIcon(color,bricks.indexOf(k)<3):art(building?(k==="gold"?"🪙":"🪨"):k==="weed"||k==="ginseng"?"🌿":"🪲");
    add(picture,name,k==="legend"?"유니크":field||n<100?"희귀":n<500?"고급":"일반",field?"야외 이동":"암벽 채굴",
      field?((1-Math.exp(-FIELD_PER_HOUR/3600))*100/(rare?insects.length:1)).toFixed(6)+"% / 초":n/100+"% / 타",counts[k]>0);
  }
  if(index===2)recipes.forEach((_,i)=>{
    const contents=sets.filter(s=>s.gender==="male"&&tierFor(s.number)===i+1).map(s=>s.theme).join(" · ");
    add(chest(i),"+"+(i+1)+" 행운상자",grades[i],"교환 · "+cost(i)+"<br>남녀 각 8부위 · "+contents,
      "교환 100% · 각 "+((i===4?1-WING_RATE:1)*100/48).toFixed(5)+"%"+(i===4?" · 날개 합계 "+WING_RATE*100+"%":""),counts["b:"+(i+1)]>0);
  });
  if(index===3){
    looks.forEach(([title,...values],i)=>values.forEach((v,j)=>{
      const active=j===(i===0&&gender==="female"?1:0);
      add(art(["✂","🎨","👁","🎨","👄","🎨"][i]),title+" · "+v,"기본",active?"캐릭터 기본":"꾸미기 준비 중","—",active);
    }));
    faceNames.forEach((v,i)=>add(art(["🙂","😊","😄","😍","☺️","😭","😠","😆","😮","😴","😉","🤔"][i]),"표정 · "+v,"표정",i<8?"기본 · 이모트":"추가 예정","—",i<8));
    EMOTES.forEach(e=>add(art(e.icon),"이모트 · "+e.label,"기본","기본 제공","—",true));
  }
  if(index>=4)samples.forEach((item,id)=>{
    const {slot,name,number,color}=item;
    if((slot===5||slot===6)!==(index===5))return;
    const tier=tierFor(number??0),wing=wingIds.includes(id),admin=operatorIds.includes(id);
    const img='<img class="symbol" data-thumb="'+id+'" alt="" style="background:'+color+'36">';
    add(img,"#"+id+" "+name,admin?"운영자":wing?"극희귀":tier>=2?"고급":"일반",
      (admin?"운영자 전용":wing?"+5 행운상자":tier?"+"+tier+" 행운상자":number||slot===6||slot===10?"상점":"기존 장비")+" · "+slots[slot]+(seen.includes(id)?" · 수집 기록":""),
      wing?(WING_RATE*100/wingIds.length).toFixed(6)+"%":tier?((tier===5?1-WING_RATE:1)*100/48).toFixed(5)+"%":"—",gear.owned.includes(id));
  });
  const percent=Math.round(owned*100/cards.length);
  return '<div class="catalog-progress">수집률 '+percent+'% <progress max="'+cards.length+'" value="'+owned+'"></progress> '+owned+' / '+cards.length+
    (index===4?" · 남녀 40세트":"")+'</div><ul class="catalog">'+cards.join("")+"</ul>";
}
