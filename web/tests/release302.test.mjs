import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("302 retain council and residential guards, remove only commercial rails",()=>{
  const source=readFileSync(new URL("../src/world.ts",import.meta.url),"utf8");
  const method=name=>source.split("private "+name+"(")[1].split("\n  private ")[0];
  for(const name of ["addFacility","officeRoof"])assert.doesNotMatch(method(name),/guard\s*\(/);
  assert.match(method("addFacility"),/roof\(8\.05[\s\S]+roof\(7\.725[\s\S]+obstacles\.push/);
  assert.match(method("officeRoof"),/this\.block\([\s\S]+for\(const c of courses\)this\.surfaces\.push/);
  assert.equal(source.match(/this\.guard\s*\(/g).length,2);
  assert.match(source,/const council=councilExterior\(\)[\s\S]*?this\.guard\(\{x:site\.x/);
  assert.match(source,/syncDoors\(plots:[\s\S]*?this\.guard\(slab,true\)/);
});
