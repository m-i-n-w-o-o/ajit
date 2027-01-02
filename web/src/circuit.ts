import type {Bike} from "./bikes.ts";
export const LOOP_ACCEL_MULTIPLIER=2.5,STUNT_PRIZE_TOTAL=100000;
export const STUNT_PRIZE_MODE:"split"|"winner"="split";
export const DUO_STUNT_REWARD=50000,DUO_STUNT_COOLDOWN_SEC=3600,DUO_STUNT_REQUIRE_BIKE="superbike",DUO_STUNT_REQUIRE_PASSENGERS=1;
export const ENTRY_FEE=1000,TURN_MS=15000;
export const arenas=[{name:"오토바이 면허 시험장",x:-87,z:89},{name:"88열차 묘기장",x:87,z:89}];
import {stuntFrameAt,width} from "./tracks.ts";
export {radius,lead,length,width,course,loop} from "./tracks.ts";
export function advance(t:number,speed:number,bike:Bike,gas:number,dt:number){
  const f=stuntFrameAt(t);
  const accel=gas*bike.accel*LOOP_ACCEL_MULTIPLIER-15*f.t.y-3*(1-f.n.y)-1;
  return Math.max(-10,Math.min(bike.maxSpeed*1.65,speed+dt*accel));
}
export const raceTime=(stunt:boolean)=>stunt?60000:75000;
export const failed=(hits:number,ms:number,stunt=false)=>hits>=3||ms>=raceTime(stunt);
export function veteranBuff(at?:number,now=Date.now()){
  const days=at&&at>0?(now-at)/86400000:0;
  return days>=30?.35:days>=7?.25:days>=1?.15:0;
}
export const fell=(x:number)=>Math.abs(x)>width/2;
export type Entry={id:string;name:string};
type RecordTime=Entry&{ms:number;at:number};
export function cutoff(now:number){
  const d=new Date(now+9*3600000);
  const sunday=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-d.getUTCDay(),11);
  return sunday+(now>=sunday?604800000:0);
}
export function journal(now:number){
  return {queue:[] as Entry[],turn:0,active:"",expires:0,records:[] as RecordTime[],deadline:cutoff(now),
    prize:{} as Record<string,number>,last:{} as Record<string,number>,message:""};
}
export type Journal=ReturnType<typeof journal>;
export function tick(b:Journal,now:number,stunt:boolean,mode:"split"|"winner"=STUNT_PRIZE_MODE){
  if(stunt&&now>=b.deadline){
    const n=mode==="winner"?1:b.records.length;
    let left=STUNT_PRIZE_TOTAL;
    b.records.slice(0,n).forEach(({id},i)=>{
      const amount=i===n-1?left:Math.floor(STUNT_PRIZE_TOTAL*(n-i)*2/(n*(n+1)));
      left-=amount;b.prize[id]=(b.prize[id]??0)+amount;
    });
    b.records=[];b.deadline=cutoff(now);b.message="";
  }
  if(b.active&&b.expires<=now)b.active="";
  if(b.active)return;
  if(b.turn&&b.turn<=now){b.queue.shift();b.turn=0}
  if(b.queue.length&&!b.turn)b.turn=now+TURN_MS;
}
export function finish(b:Journal,entry:RecordTime,bike?:Bike,passengers=0){
  if(!bike){b.records=[entry,...b.records].slice(0,10);return 0}
  b.records=[...b.records,entry].sort((a,b)=>a.ms-b.ms).filter((v,i,a)=>a.findIndex(p=>p.id===v.id)===i).slice(0,10);
  if(bike.id===DUO_STUNT_REQUIRE_BIKE&&passengers===DUO_STUNT_REQUIRE_PASSENGERS&&entry.at-(b.last[entry.id]??-Infinity)>=DUO_STUNT_COOLDOWN_SEC*1000){
    b.last[entry.id]=entry.at;b.message=entry.name+" · 2인 완주 +50,000원";return DUO_STUNT_REWARD;
  }
  return 0;
}

// Only the race uses uncapped wall time. Discard long background stalls.
export class RaceClock {
  private remainder=0;
  reset(){this.remainder=0}
  advance(seconds:number,run:(dt:number)=>number){
    const dt=1/60;
    this.remainder+=Math.min(.25,Math.max(0,seconds));
    let distance=0;
    while(this.remainder+1e-10>=dt){
      this.remainder-=dt;
      distance+=run(dt);
    }
    return distance;
  }
}

export function guideAssist(days:number){
  return days<=0?0:days<1?.1*days:days<7?.1+.15*(days-1)/6:.25+.2*Math.min(1,(days-7)/23);
}
