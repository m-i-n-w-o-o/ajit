export const prices=[30000,80000,180000] as const;
// Legacy verified receipts only. Do not truncate slots already granted.
export const rubyPacks=[{name:"첫 확장",slots:10,price:29},{name:"추가 확장",slots:10,price:49}];
export function spendRuby(balance:number,cost:number){
  if(!Number.isSafeInteger(balance)||!Number.isSafeInteger(cost)||cost<=0||balance<cost)throw Error("루비가 부족해요");
  return balance-cost;
}
export const packs=[{key:"small",name:"소팩",slots:20,price:2900},{key:"large",name:"대팩",slots:40,price:4900}] as const;
export type Bag={stage:number;small:boolean;large:boolean;rubySteps?:number};
export function readBag(row:{bag_stage?:number;bag_small?:boolean;bag_large?:boolean}={}):Bag{
  const stage=row.bag_stage??0;
  return {stage:Number.isInteger(stage)&&stage>=0&&stage<=prices.length?stage:0,
    small:row.bag_small===true,large:row.bag_large===true};
}
export function rubyRoom(b:Bag){
  return 60-Math.min(60,10*(b.rubySteps??0)+(b.small?20:0)+(b.large?40:0));
}
export function capacity(b:Bag){
  return 30+10*b.stage+Math.min(60,10*(b.rubySteps??0)+packs.reduce((sum,p)=>sum+(b[p.key]?p.slots:0),0));
}
// Equipped pieces remain in owned. A material can span multiple legacy stacks.
export function usedSlots(s:{backpack:{kind:string;amount:number}[];wardrobe:{owned:number[]};boxes:number[];ticket?:boolean;skinTickets?:number;ropes?:number;renamePass?:boolean}){
  return new Set(s.backpack.filter(v=>v.amount>0).map(v=>v.kind)).size+
    new Set(s.wardrobe.owned).size+s.boxes.filter(n=>n>0).length+
    [s.ticket,s.skinTickets,s.ropes,s.renamePass].filter(Boolean).length;
}
