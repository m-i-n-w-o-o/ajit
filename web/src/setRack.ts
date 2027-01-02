import {sets,samples,catalogActive} from "./gear.ts";
import {records} from "./classification.ts";
export const outfits=sets.map(s=>{
  const ids=s.ids;
  return {...s,get ids(){return catalogActive?.()?s.legacyIds:ids},grade:records.get("i:"+ids[0])!.grade,total:ids.reduce((n,id)=>n+samples[id].price,0),
    label:s.theme+" 세트 ("+(s.gender==="male"?"남":"여")+")"};
});
export function mannequin(index:number){
  const gear={owned:outfits[index].ids,selected:[] as number[],equipped:[] as boolean[]};
  for(const id of gear.owned){
    const {slot}=samples[id];gear.selected[slot]=id;gear.equipped[slot]=true;
  }
  return gear;
}
