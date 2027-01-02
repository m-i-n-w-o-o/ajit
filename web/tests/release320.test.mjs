import {test,assert,src,methods} from './checks326.mjs';
import {rubyPacks,spendRuby} from '../src/bag.ts';
test("320 ruby display and insufficient balance",()=>{
  assert(!src().includes("인앱"));
  assert.deepEqual(rubyPacks.map(p=>p.price),[29,49]);
  assert(src("profile.ts").includes("33루비")&&src("main.ts").includes("110루비"));
  assert.equal(spendRuby(78,29),49);assert.throws(()=>spendRuby(28,29));
});
