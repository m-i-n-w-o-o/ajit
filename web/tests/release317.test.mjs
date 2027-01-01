import {test,assert,src,methods} from './checks326.mjs';
import {tools} from '../src/tools.ts';
import {wardrobe,displayRack} from '../src/wardrobe.ts';
test("317 shop tool IDs, brick and supply paths",()=>{
  const html=displayRack(wardrobe(),1);
  assert.deepEqual([...html.matchAll(/data-sample="(\d+)"/g)].map(m=>+m[1]),tools.map(t=>t.id));
  assert(!src().includes("스윙"));
  assert.match(src("main.ts"),/category===4\)return game.market.shop/);
  assert.match(src("folderIcons.ts"),/벽돌.*기타/);
  assert.match(src("main.ts"),/this.money-=2000;this.ropes\+=10/);
});
