import {sets,samples} from "./gear.ts";
import {records} from "./classification.ts";
export const outfits=sets.map(s=>{
  const pants=377+sets.indexOf(s)-12;
  const ids=[...s.ids,...(pants>=377&&pants<=392?[pants]:[])];
  const order=[3,1,11,0,4,7,8,9,2];
  ids.sort((a,b)=>order.indexOf(samples[a].slot)-order.indexOf(samples[b].slot));
  return {...s,ids,grade:records.get("i:"+ids[0])!.grade,total:ids.reduce((n,id)=>n+samples[id].price,0),
    label:s.theme+" 세트 ("+(s.gender==="male"?"남":"여")+")"};
});
export function mannequin(index:number){
  const gear={owned:outfits[index].ids,selected:[] as number[],equipped:[] as boolean[]};
  for(const id of gear.owned){
    const {slot}=samples[id];gear.selected[slot]=id;gear.equipped[slot]=true;
  }
  return gear;
}
