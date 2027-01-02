import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fees,renameProducts} from "../src/classification.ts";
import {clock,lockout,departure} from "../src/membership.ts";
import {oauthReturn,cancelled,iosReturn} from "../src/oauth.ts";
test("ASC price, product and catalogue identifiers",()=>{
  assert.deepEqual([fees.paidNickname,fees.paidFamily],[3300,11000]);
  assert.equal(renameProducts.family.id,"kr.ajit.app.rename.family");
  assert.equal(renameProducts.nickname.id,"kr.ajit.app.rename.nickname");
  assert.deepEqual([renameProducts.nickname.asc,renameProducts.family.asc],["6854075726","6854076707"]);
});
test("leave, succession, disband, second precision and unblock",()=>{
  assert.deepEqual([departure(false,1),departure(true,2),departure(true,0)],["leave","leave","dissolve"]);
  assert.deepEqual([lockout,lockout-18000,10,0,-1].map(clock),["12:00:00","11:59:42","00:00:01","00:00:00","00:00:00"]);
});
test("iOS callback exact allowlist, rejection, retry, cold/warm duplicates",async()=>{
  let calls=[];
  const accept=oauthReturn(async code=>{calls.push(code);return code==="valid"});
  for(const prefix of ["https://auth/callback","kr.ajit.app://other/callback",iosReturn+"/extra"])
    assert.equal(await accept(prefix+"?code=valid"),undefined);
  assert.equal(await accept(iosReturn+"?error=access_denied"),cancelled);
  assert.equal(await accept(iosReturn+"?code=a&code=b"),cancelled);
  assert.match(await accept(iosReturn+"?code=bad"),/다시/);
  const ok=()=>accept(iosReturn+"?code=valid");
  assert.deepEqual(await Promise.all([ok(),ok()]),["ok",undefined]);await ok();
  assert.deepEqual(calls,["bad","valid"]);
  const source=readFileSync(new URL("../src/online.ts",import.meta.url),"utf8");
  for(const str of ['App.addListener("appUrlOpen",returned)','exchangeCodeForSession(code)','App.getLaunchUrl()','flowType:"pkce"','Browser.open'])assert(source.includes(str));
});
