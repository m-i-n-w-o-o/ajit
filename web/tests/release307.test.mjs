import {test,assert,src,methods} from './checks326.mjs';
test("307 clean chat then first delivery",()=>{
  assert(!src().includes("이곳은 로컬 미리보기 채팅입니다."));
  assert.match(src("ui.ts"),/messages: ChatEntry\[\] = \[\]/);
  const ui=methods("ui.ts","  addChat(","  private renderChat(",{remote:{active:false}});
  Object.assign(ui,{messages:[],renderChat(){},room:"전체"});
  ui.addChat("나","첫 인사",true);
  assert.equal(ui.messages.length,1);assert.equal(ui.messages[0].text,"첫 인사");
});
