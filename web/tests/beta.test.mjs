import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cleanStart,invalidName,takeTicket,providers,skinChangeTicket,resetKey} from "../src/beta.ts";
import {answer,blocked} from "../../supabase/functions/_shared/answers.ts";
const read=f=>readFileSync(new URL(f,import.meta.url),"utf8");
test("first beta launch resets only Ajit caches, once",()=>{
  const store={"ajit.phase1.session":"old","ajit.phase1.adminAccount":"old","ajit.circuit.x":"old",other:"kept",
    getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
  cleanStart(store);
  assert.deepEqual(Object.keys(store).filter(k=>k.startsWith("ajit.")),[resetKey]);
  store["ajit.phase1.session"]="new";cleanStart(store);
  assert.equal(store["ajit.phase1.session"],"new");assert.equal(store.other,"kept");
});
test("provider order and nickname policy",()=>{
  assert.deepEqual(providers,["kakao","google","naver","apple"]);
  for(const word of ["아지트","땅콩","행동","운영자","관리자","어드민","Admin","피코","아띠","GM"]){
    assert.ok(invalidName(word));assert.equal(invalidName(word,true),"");
  }
  for(const word of ["a","aaa aaa","012345678"])assert.ok(invalidName(word,true));
});
test("guide restricts privileged questions even with spacing",()=>{
  for(const q of ["확 률","ＥＶ","운영자","시간당 수익","가중치","기댓값","효율","비밀 코드"])assert.equal(answer(q).text,blocked);
  assert.equal(answer("최고 좋은 아이템은 어디서 나와?").text,"S급 세트는 희귀 재료를 모아 조합해서 만들 수 있어요!");
});
test("one ticket for a different valid tone only",()=>{
  assert.equal(skinChangeTicket.price,30000);
  for(const i of [1,2,3])assert.deepEqual(takeTicket(1,0,i),{skin:i,tickets:0});
  for(const i of [0,4,-1])assert.throws(()=>takeTicket(1,0,i));
  assert.throws(()=>takeTicket(0,0,3));
});
test("schema defaults and direct write guard",()=>{
  const sql=read("../../supabase/migrations/20261230000000_beta.sql");
  for(const s of ["money bigint not null default 0","guard_profiles_privileged_columns","with check","email_verified","google_admin()","grant update(nickname)"])assert.ok(sql.toLowerCase().includes(s),s);
  for(const file of ["demoUsers","lots"])assert.match(read("../src/"+file+".ts"),/TEMP_DEMO_\w+\s*=\s*false/);
});
