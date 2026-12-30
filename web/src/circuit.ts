import type {Bike} from "./bikes.ts";
export const LOOP_ACCEL_MULTIPLIER=2.5,STUNT_PRIZE_TOTAL=100000;
export const STUNT_PRIZE_MODE:"split"|"winner"="split";
export const DUO_STUNT_REWARD=50000,DUO_STUNT_COOLDOWN_SEC=3600,DUO_STUNT_REQUIRE_BIKE="superbike",DUO_STUNT_REQUIRE_PASSENGERS=1;
export const ENTRY_FEE=1000,TURN_MS=15000;
export const arenas=[{name:"오토바이 면허 시험장",x:-87,z:89},{name:"88열차 묘기장",x:87,z:89}];
export const radius=5,lead=14,length=lead+2*Math.PI*radius+12,width=1.8;
export const course=[[0,0],[0,4],[-3,7],[-3,9],[3,13],[3,16],[-3,16],[-3,21],[2,25],[2,29]];
export function loop(t:number){
  const pitch=Math.min(2*Math.PI,Math.max(0,(t-lead)/radius));
  return {pitch,y:radius*(1-Math.cos(pitch)),z:-t+pitch*radius-radius*Math.sin(pitch)};
}
export function advance(t:number,speed:number,bike:Bike,gas:number,dt:number){
  const angle=loop(t).pitch;
  const accel=gas*bike.accel*LOOP_ACCEL_MULTIPLIER-15*Math.sin(angle)-3*(1-Math.cos(angle))-1;
  return Math.max(-10,Math.min(bike.maxSpeed*1.65,speed+dt*accel));
}
export const failed=(hits:number,ms:number)=>hits>=3||ms>=60000;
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
