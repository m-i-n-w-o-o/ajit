import {test,assert,src,methods} from './checks326.mjs';
import {price} from '../src/itemNames.ts';
import {sleepXP} from '../src/level.ts';
test("311 visible online sleep only",()=>{
  assert.equal(price(12),170000);
  assert.equal(sleepXP(60,true,true,true),2.625);
  assert.equal(sleepXP(3600,true,true,true),157.5);
  for(let i=0;i<3;i++)assert.equal(sleepXP(60,i!==0,i!==1,i!==2),0);
});
