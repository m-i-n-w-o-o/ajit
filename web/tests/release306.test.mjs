import {test,assert,src,methods} from './checks326.mjs';
test("306 entrance and mat are ground floor only",()=>{
  const code=src("cozy.ts");
  assert.match(code,/if\(ground\)plank\("#7a985a"/);
  assert.match(code,/gap=ground&&i===2\?1:0/);
  assert.match(src("house.ts"),/cozyRoom\(.*index===0/);
});
