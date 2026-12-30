import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {runInNewContext} from "node:vm";

// Exercise the adapter with a native bridge double, without opening a provider,
// issuing a real session or exposing a verifier in a screenshot.
test("Capacitor iOS PKCE session handoff and cold launch",async()=>{
  const code=["oauth","online"].map(n=>readFileSync(new URL("../src/"+n+".ts",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replace(/^export /gm,"")).join("\n");
  const cache=new Map(),events={},seen=[],providers=[];
  const listen=async(name,handler)=>{events[name]=handler};
  let reloads=0,launch;
  const bridge={
    URL,AbortSignal,Event,window:new EventTarget(),location:{reload:()=>reloads++},
    localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)},
    Capacitor:{getPlatform:()=>"ios"},App:{addListener:listen,getLaunchUrl:async()=>launch},
    Browser:{addListener:listen,open:async({url})=>providers.push(url),close:async()=>{}},
    previewAuth:{current:()=>null},
    fetch:async()=>({ok:true,json:async()=>({external:{kakao:true,apple:true,google:true}})}),
    createClient:(_url,_key,{auth})=>{
      assert.equal(auth.flowType,"pkce");assert.equal(auth.detectSessionInUrl,false);
      return {auth:{
        getSession:async()=>({data:{}}),
        signInWithOAuth:async({provider,options})=>{
          assert.equal(options.redirectTo,"kr.ajit.app://auth/callback");
          assert.equal(options.skipBrowserRedirect,true);return {data:{url:provider}};
        },
        exchangeCodeForSession:async c=>{seen.push(c);return {data:{session:{}}}}
      }};
    }
  };
  const start=()=>runInNewContext(stripTypeScriptTypes(code)+"\n;({auth,loginMessage})",{...bridge});
  const {auth,loginMessage}=start();
  await auth.current();
  await assert.rejects(auth.signIn("naver"),/준비 중/);
  await auth.signIn("kakao");events.browserFinished();assert.match(loginMessage(),/취소/);
  await auth.signIn("apple");
  const url="kr.ajit.app://auth/callback?";
  await events.appUrlOpen({url:url+"error=denied"});assert.match(loginMessage(),/취소/);
  await auth.signIn("google");
  await events.appUrlOpen({url:url+"code=warm"});
  await events.appUrlOpen({url:url+"code=warm"});
  const fresh=start();await fresh.auth.current();await fresh.auth.signIn("apple");
  launch={url:url+"code=cold"};await start().auth.current();
  assert.equal(reloads,2);assert.deepEqual(seen,["warm","cold"]);
  assert.deepEqual(providers,["kakao","apple","google","apple"]);
});
