import {thumbFor} from "../src/collectionBook.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {Absence} from "../src/absence.ts";
import {items} from "../src/itemDistribution.ts";

test("duplicate and overlapping lifecycle events count once from first departure",()=>{
  const a=new Absence();
  assert.equal(a.change("web",true,0),"pause");
  assert.equal(a.change("web",true,100),undefined);
  assert.equal(a.change("web",false,599999),"resume");
  assert.equal(a.change("app",true,700000),"pause");
  assert.equal(a.change("web",true,700080),undefined);
  assert.equal(a.change("app",false,1299999),undefined);
  assert.equal(a.change("web",false,1300000),"expire");
  assert.equal(a.change("web",false,1300001),undefined);
  assert.ok(a.paused);
});
test("each distribution item has a packaged image",()=>{
  for(const {key} of items)assert.ok(existsSync(new URL("../public/thumbs/"+thumbFor(key),import.meta.url)),key);
});
