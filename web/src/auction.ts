import {bidStep} from "./economy.ts";
export interface Lot{
  id:string;seller:string;item:string;current_price:number;buyout:number|null;
  bidder:string|null;ends:string;
}
export const groups=["전체","의상","가방","도구·탈것","건축 자재","소모품","기타"];
export function groupOf(category:string){
  if(["옷","모자","신발","장갑","벨트","목걸이","안경","하의"].includes(category))return 1;
  if(category==="가방")return 2;
  if(["곡괭이","도구","탈것","날개"].includes(category))return 3;
  if(["벽돌","광물","창문","문","벽등","계단","실내 가구"].includes(category))return 4;
  if(["행운상자","이용권","풀·곤충"].includes(category))return 5;
  return 6;
}
export const minimum=(lot:Lot)=>lot.current_price+(lot.bidder?bidStep(lot.current_price):0);
export function permits(lot:Lot,user:string,money:number,value:number,now=Date.now()){
  const open=!!user&&lot.seller!==user&&Date.parse(lot.ends)>now;
  // commerce_action refunds the previous high bidder in the same transaction.
  const funds=money+(lot.bidder===user?lot.current_price:0);
  const limit=1_000_000_000;
  return {
    bid:open&&Number.isSafeInteger(value)&&value>=minimum(lot)&&value<=Math.min(funds,limit)&&value<(lot.buyout??Infinity),
    buy:open&&!!lot.buyout&&lot.buyout>=lot.current_price&&lot.buyout<=Math.min(limit,funds)
  };
}
export function remaining(end:string){
  const minutes=Math.max(0,Math.ceil((Date.parse(end)-Date.now())/60000));
  return (minutes>=60?Math.floor(minutes/60)+"시간 ":"")+minutes%60+"분 남음";
}
