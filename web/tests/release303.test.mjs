import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {runInNewContext} from "node:vm";

const read=name=>readFileSync(new URL("../src/"+name,import.meta.url),"utf8");
const source=read("family.ts");
const helpers=source.match(/^const (?:btn|escapeText)=.*$/gm).join("\n");
const methods=source.slice(source.indexOf('  menu(tab="메뉴"){'),source.indexOf("  private confirmLeave("))+
  source.slice(source.indexOf("  private async click("),source.indexOf("  testBuilding("));
const code=stripTypeScriptTypes(helpers+"\nclass Family{\n"+methods+"\n}\nFamily");
const destinations={
  "idx-프로필":"프로필",catalog:"도감","idx-도감":"도감",
  "idx-팸":"팸","idx-친구":"친구","idx-우편함":"우편함",
  "idx-설정":"설정",notice:"공지","idx-운영자":"운영자"
};
for(const online of [false,true])for(const admin of [false,true]){
  test("303 menu rendering and actions online="+online+" admin="+admin,async()=>{
    let html="",badges=0;
    const calls=[],record=value=>calls.push(value);
    const Family=runInNewContext(code,{
      clay:n=>"<svg class=clay>"+n+"</svg>",isAdmin:()=>admin,remote:{active:online},icon:n=>"<svg>"+n+"</svg>",
      mailBadge:()=>badges++,won:n=>n+"원",exchange:record,
      document:{querySelector:selector=>{assert.equal(selector,"#mini-map");return {click:()=>record("map")}}}
    });
    const f=Object.assign(new Family(),{
      nickname:"<마을>",state:{},remember(){},page(title,body){html=body},
      hooks:{level:()=>5,balance:()=>1000,rank:()=>record("rank"),exchange:record,openPanel:record},
      dialog:{classList:{add(){}},querySelector:()=>html.includes("idx-우편함")?{}:null,close(){}}
    });
    f.menu("메뉴");
    const ids=Array.from(html.matchAll(/data-fam="([^"]+)"/g),m=>m[1]);
    assert.deepEqual(ids,Object.keys(destinations).filter(id=>(online||id!=="idx-우편함")&&(admin||id!=="idx-운영자")));
    assert.equal(html.match(/class=clay/g).length,ids.length);
    assert.equal(badges,Number(online));
    assert.match(html,/&lt;마을&gt; · Lv.5/);
    assert.equal(html.match(/<svg>next<\/svg>/g).length,ids.length);
    assert.doesNotMatch(html+read("oak.css"),/launcher/);
    f.menu=f.page=record;
    for(const id of ids)await f.click(id,{});
    assert.deepEqual(calls,ids.map(id=>destinations[id]));
  });
}
