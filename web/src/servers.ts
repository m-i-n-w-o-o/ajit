import type {Region} from "./regions";
import type {Profile} from "./session";

// Keep the original archive key, including the province for homonymous districts.
export const districtCode=(r:Region)=>r.province+"/"+r.city;
const independent=new Set<string>((import.meta.env.VITE_AJIT_DISTRICTS??"").split(",").filter(Boolean));
export function serverFor(r:Region,opened:ReadonlySet<string>=independent){
  const home=districtCode(r);
  return opened.has(home)?home:r.province;
}
export function routeProfile(profile:Profile,opened:ReadonlySet<string>=independent){
  const homeDistrictCode=districtCode(profile);
  const from=profile.serverId??homeDistrictCode,to=serverFor(profile,opened);
  return {from,to,homeDistrictCode,profile:{...profile,serverId:to,homeDistrictCode}};
}

export const plotPrefix=(server:string)=>"ajit.phase1.plots."+server+".";
// Move the plot index only. The character snapshot, XP and building stay
// together in their original district slot, including during a later split.
export function transferPlot(plan:ReturnType<typeof routeProfile>,owner:string,plots:string[]){
  const state=plan.profile.family;
  if(!state?.plot||plan.from===plan.to)return;
  const dest=plotPrefix(plan.to),old=plotPrefix(plan.from)+state.plot;
  const available=(p:string)=>!localStorage.getItem(dest+p)||localStorage.getItem(dest+p)===owner;
  const target=available(state.plot)?state.plot:plots.find(available);
  if(!target)throw Error("이전 가능한 빈 부지가 없어요");
  localStorage.setItem(dest+target,owner);
  if(localStorage.getItem(old)===owner)localStorage.removeItem(old);
  state.plot=target;
}
