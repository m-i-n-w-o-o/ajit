import {test,assert,src,methods} from './checks326.mjs';
import {records} from '../src/classification.ts';
import {description} from '../src/gear.ts';
test("319 bicycle in metres per second",()=>{
  for(const label of [description(53),records.get("i:53").option])assert.match(label,/5\.6m\/s/);
});
