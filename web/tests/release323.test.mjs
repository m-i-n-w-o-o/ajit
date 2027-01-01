import {test,assert,src,methods} from './checks326.mjs';
import {plotPositions,charterPrice} from '../src/plots.ts';
test("323 charter lot selection and fee",()=>{
  const positions=plotPositions();
  assert.equal(new Set(positions.map(v=>v.x+","+v.z)).size,50);
  const text=src("charter.ts");
  for(const name of ["상점","가구점","은행","경매장","의회"])assert.equal(text.split('"'+name+'"').length,2);
  assert(!text.includes("상첨"));
  assert.match(text,/lots.map.*b.disabled=!!p.owner.*String\(p.number\)/s);
  assert.deepEqual([0,1,2].map(i=>charterPrice(i)),[50000,100000,200000]);
  assert.equal(charterPrice(2,true),150000);
});
