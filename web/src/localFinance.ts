import {prices} from "./bag.ts";
export type Ledger={deposit:number;history:{delta:number;at:number}[]};
export interface LocalFinance{
  cash:(delta:number)=>Ledger&{money:number};
  rubyUpgrade:(steps:number)=>void;
  bagSlots:()=>number;
  upgrade:(stage:number)=>void;
}
export function transferCash(money:number,account:Ledger,delta:number,at=Date.now()){
  const balance=money-delta,deposit=account.deposit+delta;
  if(![delta,balance,deposit].every(Number.isSafeInteger)||balance<0||deposit<0)throw Error("금액과 잔액을 확인해 주세요.");
  const history=delta?[{delta,at},...account.history].slice(0,20):account.history;
  return {money:balance,deposit,history};
}
export function upgradeBag(money:number,stage:number,expected:number){
  if(stage!==expected||!Number.isInteger(stage)||!prices[stage])throw Error("가방 단계를 다시 확인하세요.");
  if(money<prices[stage])throw Error("잔액이 부족해요.");
  return {stage:stage+1,money:money-prices[stage]};
}
