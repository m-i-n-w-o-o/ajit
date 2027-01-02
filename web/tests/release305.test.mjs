import {test,assert,src,methods} from './checks326.mjs';
test("305 drawer and dedicated destinations",()=>{
  const css=src("oak.css");
  assert.match(css,/width:min\(33vw,380px\)/);
  assert.match(css,/home-menu\[open\]::backdrop\{background:transparent/);
  const f=src("family.ts").split('menu(tab="메뉴"){').at(-1).split('private confirmLeave')[0];
  assert.doesNotMatch(f,/data-fam="(bag|shop|auction|bank|map|rank)"/);
  assert.match(src("ui.ts"),/id="mini-map"/);
});
