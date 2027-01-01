export function xpForLevel(level:number){
  const l=Math.max(1,Math.min(100,level));
  return l<=60?47250*((l-1)/59)**2.2:47250+1149750*((l-60)/40)**2.8;
}
export function levelForXp(xp:number){
  let lo=1,hi=100;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(xp>=xpForLevel(mid))lo=mid;else hi=mid-1;
  }
  return lo;
}
export function levelProgress(total:number){
  const level=levelForXp(total),start=xpForLevel(level),need=xpForLevel(level+1)-start,into=total-start;
  return {level,percent:need?100*into/need:100,into,need,total};
}
export function sleepXP(seconds:number,lying:boolean,online:boolean,visible:boolean){
  return lying&&online&&visible?seconds*.04375:0;
}
