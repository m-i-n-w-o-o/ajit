// Keep every legacy SKU stable. A paid grade-one tool is not the starter pick.
export const firstTool=402;
export const toolTiers=["1단계 기본","2단계 프로","3단계 명품"];
export const tools=[
  ["곡괭이","원목·무쇠","카본·강철","티타늄·에메랄드 인레이"],
  ["야구방망이","애쉬 원목","매트 블랙 알루미늄","크롬·레드라인"],
  ["골프채","입문 아이언","매트 카본 드라이버","티타늄·샴페인 브론즈 투어"],
  ["삽","정원 스틸","전술 폴딩","크롬·다마스커스 명품"],
  ["프라이팬","알루미늄","무쇠 스킬렛","코퍼·티타늄 셰프"],
  ["해머","목공 망치","강철 슬레지 해머","카본·앤티크 브론즈 마스터"],
  ["테니스 라켓","클래식 우드","그래파이트 프로","티타늄 그랜드슬램"]
].flatMap(([kind,...materials],shape)=>materials.map((material,tier)=>({
  id:firstTool+shape*3+tier,shape,tier,kind,material,name:material+" "+kind,grade:7-shape,
  price:shape*3+tier<7?8000+5000*(shape*3+tier):shape*3+tier<14?48000+17000*(shape*3+tier-7):180000+30000*(shape*3+tier-14),
  power:shape*3+tier+1,speed:shape*3+tier+1,luck:0
})));
export const toolFor=(id:number)=>tools[id-firstTool];
export const swingDuration=(id:number)=>480/(1+(toolFor(id)?.speed??0)/100);
export const isGrant=(key:string)=>["family","rename","i:375","hoe"].includes(key)||/^(emote:|face:|look:|basic:)/.test(key);
