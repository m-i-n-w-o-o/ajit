// Protocol describes the response shape. Schema is the contract understood by this client.
// beta_ready alone never authorizes a #220 write.
export const protocol=1, schemaVersion=241;
export const features=["profile","register","equip","rename","createFamily","race","craft","open","workshop","gm",
  "bank","player","market","membership","chat","face","skin","guide","commerce","adminShop"] as const;
export type Feature=typeof features[number]|"bagExpand"|"cashBank"|"raceFree"|"toolTiers"|"familyCharter";
const legacy=new Set<Feature>(["profile","bank","player","market","membership","chat","face","skin","guide"]);
export const unavailable="서버 업데이트 준비 중이에요. 이 기능은 잠시 이용할 수 없어요.";

export function permissions(report:unknown,beta:boolean){
  const data=report as {protocol?:unknown;contract_version?:unknown;schema_version?:unknown;features?:Partial<Record<Feature,unknown>>}|null;
  const previous=data?.contract_version===220;
  const known=data?.protocol===protocol&&(previous||data.contract_version===236||data.contract_version===schemaVersion)&&
    (data.schema_version===data.contract_version||data.schema_version===null)&&
    data.features&&typeof data.features==="object"&&!Array.isArray(data.features);
  const allowed=new Set<Feature>(features.filter(k=>known?
    (!previous||k!=="commerce"&&k!=="adminShop")&&data.features![k]===true:beta&&legacy.has(k)));
  // Optional extension. A complete 241 deployment need not implement bag purchases.
  if(known&&data.schema_version===schemaVersion&&data.features!.bagExpand===true)allowed.add("bagExpand");
  for(const key of ["cashBank","raceFree","toolTiers","familyCharter"] as const)
    if(known&&data.schema_version===schemaVersion&&data.features![key]===true)allowed.add(key);
  return allowed;
}

const routes:Record<string,Feature>={
  create_charter:"familyCharter",cash_bank:"cashBank",admin_race:"raceFree",expand_bag:"bagExpand",shop_stock:"commerce",commerce_action:"commerce",my_profile:"profile",register_player:"register",name_available:"register",equip_player:"equip",
  rename_player:"rename",race_action:"race",bank_move:"bank",player_action:"player",
  family_action:"membership",family_status:"membership",say:"chat",set_face:"face",skin_ticket:"skin",
  gm_task:"gm",consume_ai:"guide"
};
export function featureFor(name:string,op?:unknown):Feature|undefined{
  if(name==="box_action")return op==="craft"||op==="open"||op==="workshop"?op:undefined;
  if(name==="market_action")return op==="family"?"createFamily":"market";
  return Object.hasOwn(routes,name)?routes[name]:undefined;
}

export class CapabilityGate{
  allowed=new Set<Feature>();
  require(feature:Feature|undefined){
    if(!feature||!this.allowed.has(feature))throw Error(unavailable);
  }
  async send<T>(name:string,args:Record<string,unknown>,request:()=>PromiseLike<T & {error:{code:string}|null}>){
    const feature=featureFor(name,args.op);
    this.require(feature);
    const result=await request();
    if(result.error&&["42703","42883","42P01","PGRST202","PGRST203","PGRST204","PGRST205"].includes(result.error.code)){
      this.allowed.delete(feature!);
      throw Error(unavailable);
    }
    return result;
  }
}

export function shopNotice(version:number|null){
  if(version===null)return "상점 서버 상태를 확인할 수 없어요. 연결 후 다시 확인해 주세요.";
  return (version<schemaVersion?"상점 서버 스키마가 아직 최신이 아니에요.":"상점 서버의 무료 구매 기능이 준비되지 않았어요.")+
    " (서버 "+version+" · 필요 "+schemaVersion+") 운영 DB 업데이트 후 무료 구매가 열려요.";
}
