import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {Absence} from "../src/absence.ts";
import {items} from "../src/itemDistribution.ts";

test("duplicate and overlapping lifecycle events count once from first departure",()=>{
  const a=new Absence();
  assert.equal(a.change("web",true,0),"pause");
  assert.equal(a.change("web",true,100),undefined);
  assert.equal(a.change("web",false,299999),"resume");
  assert.equal(a.change("app",true,200000),"pause");
  assert.equal(a.change("web",true,200080),undefined);
  assert.equal(a.change("app",false,499999),undefined);
  assert.equal(a.change("web",false,500000),"expire");
  assert.equal(a.change("web",false,500001),undefined);
  assert.ok(a.paused);
});
test("each distribution item has a packaged image",()=>{
  for(const {key} of items)assert.ok(existsSync(new URL("../public/thumbs/"+key.replaceAll(":","-")+".webp",import.meta.url)),key);
});
