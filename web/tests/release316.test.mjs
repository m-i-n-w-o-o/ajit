import {test,assert,src,methods} from './checks326.mjs';
import {tools,swingDuration} from '../src/tools.ts';
import {stats} from '../src/gear.ts';
test("316 global mining curve",()=>{
  assert.equal(tools.length,21);
  tools.forEach(({id,power,speed,price,grade,tier},i)=>{
    assert.deepEqual([power,speed,grade,tier],[i+1,i+1,7-Math.floor(i/3),i%3]);
    assert.equal(stats({selected:[0,0,id],equipped:[false,false,true]})[1],i+1);
    if(i)assert(price>tools[i-1].price&&swingDuration(id)<swingDuration(id-1));
  });
});
