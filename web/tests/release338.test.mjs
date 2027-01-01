import {test,assert,src} from './checks326.mjs';
import {outfits,mannequin} from '../src/setRack.ts';
import {completedSet,samples,stats,setSlots} from '../src/gear.ts';
test("338 320 pieces, independent slots, legacy IDs, captain and price curve",()=>{
 assert.equal(samples.length,447);assert.equal(outfits.length,40);
 assert.equal(new Set(outfits.flatMap(o=>o.ids)).size,320);
 assert.equal(new Set(outfits.map(o=>samples[o.ids[0]].style)).size,20);
 for(const [i,s] of outfits.entries()){
   assert.deepEqual(s.ids.map(id=>samples[id].slot),setSlots);
   assert(s.ids.every(id=>samples[id].theme===s.number&&samples[id].setId===s.setId));
   if(i>=2)assert(s.total>outfits[i-2].total);
   const w=mannequin(i);assert.equal(completedSet(w),s.setId);
   const base=stats(w);w.equipped[11]=false;
   assert(!completedSet(w));assert(stats(w).every((n,j)=>n<base[j]));
   w.selected[11]=outfits[i^1].ids[2];w.equipped[11]=true;assert(!completedSet(w));
 }
 for(let i=55;i<=374;i++)assert.equal(samples[i].slot,[0,1,2,3,4,7,8,9][(i-55)%8]);
 for(let i of [...Array(16).keys()].map(n=>377+n).concat([...Array(24).keys()].map(n=>423+n)))assert.equal(samples[i].slot,11);
 assert(src("outfitThemes.ts").includes("captain=n===7"));
});
