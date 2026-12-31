import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {setMenu} from "../src/chatMenu.ts";
import {display} from "../src/board.ts";
import {permissions,shopNotice} from "../src/compatibility.ts";
import {license,stunt} from "../src/tracks.ts";

test("menu follows visual order and starts closed on every return",()=>{
  const template=readFileSync(new URL("../src/ui.ts",import.meta.url),"utf8").split('id="chat-controls"')[1].split('id="chat-show"')[0];
  assert.deepEqual([...template.matchAll(/<(?:button|select) id="([^"]+)"/g)].map(m=>m[1]),
    ["chat-room","chat-light","chat-hide","chat-dock-handle","fold-chat"]);
  assert.match(template,/id="fold-chat" aria-label="채팅 메뉴 펼치기" aria-expanded="false">▲/);
  const button={setAttribute(key,value){this[key]=value}};
  for(const open of [undefined,true,false,true,undefined]){
    setMenu(button,open);
    assert.equal(button.textContent,open?"▼":"▲");
    assert.equal(button["aria-expanded"],String(!!open));
  }
});

test("refresh uses current server features, never beta_ready or a stale grant",()=>{
  for(const [version,flag,allowed] of [[220,true,false],[236,true,true],[241,true,true],[241,false,false],[999,true,false],[null,true,false]]){
    const report={protocol:1,contract_version:version,schema_version:version,features:{adminShop:flag}};
    assert.equal(permissions(report,true).has("adminShop"),allowed);
  }
  assert.match(shopNotice(220),/서버 220 · 필요 241/);
  assert.match(shopNotice(null),/확인할 수 없어요/);
});

test("town-facing panels have rear posts and clear approach lanes",()=>{
  assert.equal(Math.cos(display.yaw),-1);
  assert.ok(display.postZ-.09>display.z);
  for(const [i,track] of [license,stunt].entries()){
    for(const offset of display.postOffsets)assert.ok(Math.abs(offset)<display.width/2);
    for(const f of [track[0],track.at(-1)]){
      assert.ok(Math.abs(f.p.x-display.centerX[i])>display.width/2+1.48);
    }
  }
});
