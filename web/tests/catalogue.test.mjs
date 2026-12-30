import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {grades,tabs,records,craft,designs,ingredients,gmOnly,points,profileSlots,fees} from "../src/classification.ts";
import {defaults,items,boxReward,saveRules,pool,enabled} from "../src/itemDistribution.ts";
import {stats,sets,samples,slots,completedSet} from "../src/gear.ts";
import {Absence,BACKGROUND_TIMEOUT_MS} from "../src/absence.ts";
import {rotate,facing,clearance} from "../src/frontage.ts";

test("classification, source flags, locked wings and box draws",()=>{
  const count=(key,names)=>names.map(n=>items.filter(i=>i[key]===n).length);
  assert.deepEqual(count("tab",tabs.slice(1)),[8,15,98,219,56,24,35,10]);
  assert.deepEqual(count("grade",grades),[148,111,93,52,35,17,9]);
  const rules=defaults();
  for(const [key,i] of records)assert.deepEqual(rules[key],i.sources);
  globalThis.localStorage={setItem(){}};
  const wings=["i:49","i:50","i:51","i:52","vault:1"];
  for(const k of wings)for(const c in rules[k])rules[k][c]=true;
  saveRules(rules);
  for(const k of wings){
    assert(gmOnly(k)&&enabled(k,"admin"));
    for(const s of ["shop","mine","box","event"])assert(!pool(s).some(i=>i.key===k));
  }
  for(let n=0;n<100000;n++)assert(!gmOnly(boxReward(n%5+1)?.key));
  saveRules(defaults());
});
test("40 sets, seven parts, mixed gender, independent trousers and legacy top",()=>{
  assert.deepEqual(profileSlots.map(i=>slots[i]),["모자","안경","상의","신발","곡괭이","하의(바지)"]);
  assert.equal(sets.length,40);
  for(const set of sets){
    const w={selected:[],equipped:[],owned:set.ids};
    for(const id of set.ids){
      const s=samples[id],r=records.get("i:"+id);
      assert.equal(r.note,"세트#"+s.number);
      assert.equal(r.sources.shop,s.number<=14);
      assert.equal(r.sources.box,s.number>=15&&s.number<=19);
      w.selected[s.slot]=id;w.equipped[s.slot]=true;
    }
    const p=points(records.get("i:"+set.ids[0]).grade);
    assert.deepEqual(stats(w),[2*p,2*p,2*p,2*p]);
    w.selected[11]=w.selected[1];w.equipped[11]=true;
    assert.equal(stats(w)[3],3*p);
    w.equipped[9]=false;assert(!completedSet(w));
    assert.deepEqual(stats(w),[p,p,p,2*p]);
    w.equipped[9]=true;w.selected[9]+=set.gender==="male"?8:-8;
    assert(!completedSet(w));
  }
});
test("S crafting commits only full six-part costs",()=>{
  assert.equal(designs.length,16);
  for(const d of designs){
    assert.deepEqual(d.craftRecipe,Object.fromEntries(ingredients));
    const inv={...d.craftRecipe};
    assert.equal(craft(d.key,{...inv,legend:19}),undefined);
    const delta=craft(d.key,inv);
    assert.equal(delta[d.key],1);
    assert.equal(Object.keys(delta).length,7);
    for(const [k,n] of ingredients){assert.equal(n,20);assert.equal(inv[k]+delta[k],0)}
  }
});
test("five-minute boundary, first and subsequent fees, guide assets",()=>{
  const a=new Absence();
  assert.equal(BACKGROUND_TIMEOUT_MS,300000);
  a.change("app",true,0);assert.equal(a.change("app",false,299000),"resume");
  a.change("web",true,300000);assert.equal(a.change("web",false,600000),"expire");
  assert.deepEqual(fees,{family:1000000,nickname:50000,paidFamily:10000,paidNickname:3000});
  assert.equal(items.find(i=>i.key==="rename").cost,1000000);
  assert.equal(items.find(i=>i.key==="family").cost,50000);
  const dir=new URL("../public/assets/guide/",import.meta.url);
  const guide=JSON.parse(readFileSync(new URL("guide-v1.json",dir)));
  assert.equal(guide.length,6);
  for(const g of guide)assert(existsSync(new URL(g.image,dir))&&g.loop>=3&&g.loop<=5);
});
test("plaza symmetry, inverse transform and clearance",()=>{
  for(const [x,z] of [[-22,12],[22,12],[-21,-13],[21,-13],[-31,28]]){
    const yaw=facing(x,z),d=rotate(0,Math.hypot(x,z),yaw);
    assert(Math.hypot(x+d.x,z+d.z)<1e-8);
    assert.equal(facing(-x,z),-yaw);
    const p=rotate(0,8.5,yaw);
    assert(Math.abs(clearance(x+p.x,z+p.z,x,z,7.5,6)-2.5)<1e-8);
  }
});
