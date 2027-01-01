import {readFileSync,readdirSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {runInNewContext} from "node:vm";
export {test} from "node:test";
export {default as assert} from "node:assert/strict";
const base=new URL("../src/",import.meta.url);
export const src=name=>name?readFileSync(new URL(name,base),"utf8"):
  readdirSync(base,{recursive:true}).filter(n=>/\.(ts|css)$/.test(n)).map(src).join("\n");
export function methods(file,start,end,scope={}){
  const text=src(file),a=text.indexOf(start),b=text.indexOf(end,a+1);
  if(a<0||b<0)throw Error(start+" or "+end);
  return runInNewContext(stripTypeScriptTypes("new (class {"+text.slice(a,b).replaceAll("import.meta.env.BASE_URL",'""')+"})()"),scope);
}
