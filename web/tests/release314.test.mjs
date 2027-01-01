import {test,assert,src,methods} from './checks326.mjs';
import {xpForLevel,levelForXp} from '../src/level.ts';
test("314 yearly progression",()=>{
  assert.equal(Math.round(xpForLevel(10)),755);
  assert.equal(levelForXp(754),9);assert.equal(levelForXp(755),10);
  assert.equal(xpForLevel(60),47250);assert.equal(xpForLevel(100),1197000);
  assert.equal((xpForLevel(100)-xpForLevel(60))/1575,730);
  assert.equal(levelForXp(1e9),100);
  assert.equal(xpForLevel(60)/1575,30);
  for(let l=1;l<=100;l++)assert.equal(levelForXp(xpForLevel(l)),l);
});
