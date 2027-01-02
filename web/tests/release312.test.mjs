import {test,assert,src,methods} from './checks326.mjs';
import {records} from "../src/classification.ts";
import {editions,roster,variants} from '../src/furniture.ts';
import {names as legacy} from '../src/itemNames.ts';
import {decorate,names,price,valid} from '../src/decor.ts';
import {Group} from 'three';
test("312 all edition models, IDs and pricing",()=>{
  globalThis.document={createElement:()=>({getContext:()=>({translate(){},rotate(){},fillText(){},fillRect(){}})})};
  assert.equal(editions.length,10);
  assert.equal(variants.length,3);
  assert.equal(roster.filter(r=>r.e===4&&r.id<42).length,15);
  const beds=roster.filter(r=>r.k===0);
  assert(beds.every((r,i)=>!i||r.price>beds[i-1].price));
  assert.equal(new Set(roster.map(v=>v.id)).size,150);
  assert.equal(new Set(roster.map(v=>names[v.id])).size,150);
  assert.deepEqual(names.slice(12,42),legacy.slice(12));
  editions.forEach((_,i)=>assert.equal(roster.filter(v=>v.e===i).length,15));
  for(const {id,k,price:p} of roster){
    assert(records.get("d:"+id)?.sources.shop);
    const item={id,k,suite:true,x:0,z:0,step:0,turn:0},group=new Group();
    assert(valid(item));assert.equal(price(id),p);
    if(!k)assert(p>=170000);
    decorate(group,{items:[item]},10);assert(group.children.length);
  }
});
