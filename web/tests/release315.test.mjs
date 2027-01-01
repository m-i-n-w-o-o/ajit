import {test,assert,src,methods} from './checks326.mjs';
import {outfits,mannequin} from '../src/setRack.ts';
import {samples,displayRack,wardrobe} from '../src/wardrobe.ts';
test("315 outfits and sorted parts",()=>{
  const w=wardrobe(),html=displayRack(w,2);
  assert.equal(new Set(outfits.map(s=>s.setId)).size,40);
  assert.equal(html.match(/data-set=/g).length,40);assert(!html.includes("data-sample"));
  outfits.forEach((s,i)=>{
    assert(html.includes(s.label)&&s.grade&&html.includes(s.grade));
    const detail=displayRack(w,2,i);
    assert.deepEqual([...detail.matchAll(/data-sample="(\d+)"/g)].map(m=>+m[1]),s.ids);
    const slots=s.ids.map(id=>samples[id].slot);
    assert.deepEqual(slots,[3,1,11,0,4,7,8,9,2].filter(k=>slots.includes(k)));
    assert(mannequin(i).equipped[1]);
  });
});
