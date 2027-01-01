// Keep persisted IDs 12–41, including variants outside the main roster.
export const editions=["코지 우드","화이트 미니멀","파스텔 세이지","모던 스톤","힙합 블랙","월넛 빈티지","브러시드 실버","대리석 마블","옵시디언 네온","챔페인 골드"];
export const kinds=["침대","소파","TV장","테이블","러그","스탠드 조명","냉장고","싱크대","식탁","의자","책장","옷장","턴테이블","화분","거울"];
export const palette=[
 ["#bd8556","#f7e9cf","#98ac76"],["#e9ded0","#fffdf8","#cec4b8"],["#c09468","#e9f1db","#89b7a1"],
 ["#967961","#c1bab0","#e7e0d2"],["#352f2c","#222327","#dc693d"],["#633320","#b4774f","#ce9149"],
 ["#8a929d","#dce1e7","#acb9c9"],["#a39a90","#f1eee6","#c1bbb1"],["#171824","#292d38","#59d9ff"],["#b58247","#fff4dc","#167069"]
];
const base=[170000,16000,22000,8000,4000,5200,24000,18000,9000,3500,11000,20000,13500,3000,6500];
const cozy=[12,15,19,42,21,23,13,14,16,17,18,20,43,22,44];
// The original hip collection has no freestanding appliances. New placements
// pair these collectible accents with their functional furniture base.
const black=[24,33,41,38,36,37,34,26,29,30,31,39,35,32,40];
export const paired=new Set([24,41,34,26,39]);
let next=45;
export const roster=editions.flatMap((edition,e)=>kinds.map((kind,k)=>{
  const id=e===0?cozy[k]:e===4&&black[k]?black[k]:next++;
  return {id,e,k,title:edition+" "+kind,model:[12,15,19,29,21,23,13,14,16,17,18,20,26,22,28][k],
    price:Math.round(base[k]*[1,1.25,1.6,2,2.5,3.2,4,5,7,10][e])};
}));
export const pieces=new Map(roster.map(row=>[row.id,row]));
export const isBed=(id:number)=>pieces.get(id)?.k===0;
export const variants=Array.from({length:30},(_,i)=>12+i).filter(id=>!pieces.has(id));
export const editionIds=(tab:number)=>tab===0?Array.from({length:10},(_,i)=>i):
  [...roster.filter(v=>v.e===tab-1).map(v=>v.id),...variants.filter(()=>tab===5)];
