// All prices are integer won. One regional journal owns escrow and monthly results.
export type Choice={plot:string;price:number}
type Bid={owner:string;choices:Choice[]}
type Lease={owner:string;price:number}
export type Ledger={
  deadline:number;bids:Bid[];leases:Record<string,Lease>;net:Record<string,number>;
  realEstateTreasury:{events?:number;burned?:number;balance:number;history:{at:number;owner:string;plot:string;price:number;test:boolean}[]};
  round:number;changes:Record<string,{plot:string;round:number;lost:boolean}>;
}
export function nextMonth(now:number){
  const kst=new Date(now+9*3600000);
  return Date.UTC(kst.getUTCFullYear(),kst.getUTCMonth()+1,1,-9);
}
export function ledger(now:number):Ledger{
  return {deadline:nextMonth(now),bids:[],leases:{},net:{},round:0,changes:{},realEstateTreasury:{balance:0,history:[]}};
}
export const escrow=(choices:Choice[])=>choices.reduce((n,c)=>n+c.price,0);
export function submit(l:Ledger,owner:string,choices:Choice[],balance:number){
  if(!choices.length||choices.length>3||new Set(choices.map(c=>c.plot)).size!==choices.length||
    choices.some(c=>!c.plot||!Number.isSafeInteger(c.price)||c.price<10000||c.price>1e9))throw Error("서로 다른 부지와 1만~10억 원의 입찰가를 입력하세요.");
  if(l.bids.some(b=>b.owner===owner))throw Error("이번 달 입찰을 이미 마쳤어요.");
  if(balance<escrow(choices))throw Error("입찰금을 예치할 원화가 부족해요.");
  l.bids.push({owner,choices});l.net[owner]=(l.net[owner]??0)-escrow(choices);
}
export function settle(l:Ledger,now:number,test=false){
  if(!test&&now<l.deadline)return false;
  const at=test?now:l.deadline;
  // A displaced bidder resumes at the next choice. Earlier submission breaks ties.
  const queue=l.bids.map((_,i)=>i),next=queue.map(()=>0);
  const leaders=new Map<string,{index:number;price:number}>();
  for(const i of queue){
    const bid=l.bids[i];
    while(next[i]<bid.choices.length){
      const {plot,price}=bid.choices[next[i]++],old=l.leases[plot],lead=leaders.get(plot);
      if(price<10000||old&&price<old.price+Math.max(100,Math.ceil(old.price*.05))||lead&&(price<lead.price||price===lead.price&&i>lead.index))continue;
      if(lead)queue.push(lead.index);
      leaders.set(plot,{index:i,price});break;
    }
  }
  for(const b of l.bids)l.net[b.owner]+=escrow(b.choices);
  const prior=Object.entries(l.leases);
  const winners=new Map<string,string>();
  for(const [plot,{index,price}] of leaders){
    const {owner}=l.bids[index];
    winners.set(owner,plot);l.net[owner]-=price;
    const fund=l.realEstateTreasury;
    const events=Math.floor(price*7/10);
    fund.events=(fund.events??0)+events;
    fund.burned=(fund.burned??0)+price-events;
    fund.balance+=events;
    l.realEstateTreasury.history.push({at,owner,plot,price,test});
    l.leases[plot]={owner,price};
  }
  l.round++;
  for(const [plot,{owner}] of prior){
    if(l.leases[plot].owner!==owner||winners.has(owner)&&winners.get(owner)!==plot){
      if(l.leases[plot].owner===owner)delete l.leases[plot];
      l.changes[owner]={round:l.round,plot:"",lost:true};
    }
  }
  for(const [owner,plot] of winners){
    const lost=l.changes[owner]?.round===l.round;
    l.changes[owner]={round:l.round,plot,lost};
  }
  l.bids=[];l.deadline=nextMonth(now);return true;
}
