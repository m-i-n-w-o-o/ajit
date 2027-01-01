import {test,assert,src,methods} from './checks326.mjs';
import {capacity,rubyPacks,readBag} from '../src/bag.ts';
test("321 expansion increments",()=>{
  assert(rubyPacks.every(p=>p.slots===10));
  const b=readBag();
  for(let step=0;step<=9;step++){
    assert.equal(capacity({...b,stage:Math.min(step,3),rubySteps:Math.max(0,step-3)}),30+10*step);
  }
  assert.match(src("main.ts"),/100\+10\*this.expansions/);
});
