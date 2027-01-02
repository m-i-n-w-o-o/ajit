export const providers=["kakao","google","naver","apple"] as const;
export const skinChangeTicket={name:"피부색 변경권",price:30000};
export const tones=["살구","꿀빛","구리빛","밤색"];
export const channel="suwon-gwonseon";
export const resetKey="ajit.phase1.reset",version="beta-211";
export function cleanStart(store:Storage){
  if(store.getItem(resetKey)===version)return;
  for(const k of Object.keys(store))if(k.startsWith("ajit."))store.removeItem(k);
  store.setItem(resetKey,version);
}
export function invalidName(s:string,admin=false){
  if(!/^[가-힣a-zA-Z0-9]{2,8}$/.test(s))return "한글, 영문, 숫자로 2~8자를 입력해 주세요.";
  if(!admin&&/피클|아지트|땅콩|행동|피코|아띠|공식|안내원|보람|다온|소담|윤슬|이든|운영자|관리자|운영진|어드민|admin|gm|시발|씨발|병신|개새끼/i.test(s))return "사용할 수 없는 닉네임이에요.";
  return "";
}
export function takeTicket(count:number,current:number,next:number){
  if(count<1||!Number.isInteger(next)||!tones[next]||current===next)throw Error("사용 가능한 변경권과 다른 피부색을 선택하세요.");
  return {tickets:count-1,skin:next};
}
