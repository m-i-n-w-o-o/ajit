import type {Service} from "./plaza";
import type {Gender} from "./itemNames";
export const merchants={
  shop:["female",0,3,1,"#df6940","basket"],
  bank:["male",1,1,0,"#355d50","key"],
  estate:["male",2,0,4,"#2c4362","deed"],
  auction:["male",3,1,11,"#58314c","gavel"],
  furniture:["male",0,2,10,"#a36539","mallet"],
  beauty:["female",0,3,2,"#b285bf","mirror"]
} as const satisfies Record<Service,readonly [Gender,number,number,number,string,string]>;
