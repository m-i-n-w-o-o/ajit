import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {grades,tabs,records,craft,designs,ingredients,gmOnly,points,profileSlots,fees} from "../src/classification.ts";
import {defaults,items,boxReward,saveRules,pool,enabled} from "../src/itemDistribution.ts";
import {stats,sets,samples,slots,completedSet} from "../src/gear.ts";
import {Absence,BACKGROUND_TIMEOUT_MS} from "../src/absence.ts";
import {rotate,facing,clearance,sites,gardenRows,gardenX,pads} from "../src/frontage.ts";

test("classification, source flags, locked wings and box draws",()=>{
  const count=(key,names)=>names.map(n=>items.filter(i=>i[key]===n).length);
  assert.deepEqual(count("tab",tabs.slice(1)),[8,15,144,219,80,42,39,10]);
  assert.deepEqual(count("grade",grades),[10,165,121,126,61,46,19,9]);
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
test("40 sets, eight parts, mixed gender, independent trousers and legacy top",()=>{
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
    assert.deepEqual(stats(w),[2*p,p,2*p,2*p]);
    w.selected[11]=w.selected[1];w.equipped[11]=true;
    assert.equal(stats(w)[3],p);assert(!completedSet(w));w.selected[11]=set.ids[2];
    w.equipped[9]=false;assert(!completedSet(w));
    assert.deepEqual(stats(w),[p,0,p,p]);
    w.equipped[9]=true;w.selected[9]+=set.gender==="male"?8:-8;
    assert(!completedSet(w));
  }
});
test("S crafting commits only full six-part costs",()=>{
  assert.equal(designs.length,18);
  for(const d of designs){
    assert.deepEqual(d.craftRecipe,Object.fromEntries(ingredients));
    const inv={...d.craftRecipe};
    assert.equal(craft(d.key,{...inv,legend:2}),undefined);
    const delta=craft(d.key,inv);
    assert.equal(delta[d.key],1);
    assert.equal(Object.keys(delta).length,7);
    for(const [k,n] of ingredients){assert.equal(n,3);assert.equal(inv[k]+delta[k],0)}
  }
});
test("ten-minute boundary, first and subsequent fees, guide assets",()=>{
  const a=new Absence();
  assert.equal(BACKGROUND_TIMEOUT_MS,600000);
  a.change("app",true,0);assert.equal(a.change("app",false,599999),"resume");
  a.change("web",true,600000);assert.equal(a.change("web",false,1200000),"expire");
  assert.deepEqual(fees,{family:1000000,nickname:50000,paidFamily:11000,paidNickname:3300});
  assert.equal(items.find(i=>i.key==="rename").cost,1000000);
  assert.equal(items.find(i=>i.key==="family").cost,50000);
  const dir=new URL("../public/assets/guide/",import.meta.url);
  const guide=JSON.parse(readFileSync(new URL("guide-v1.json",dir)));
  assert.equal(guide.length,6);
  for(const g of guide)assert(existsSync(new URL(g.image,dir))&&g.loop>=3&&g.loop<=5);
});
test("plaza symmetry, inverse transform and clearance",()=>{
  for(const [x,z] of Object.values(sites)){
    const yaw=facing(x,z),d=rotate(0,Math.abs(x),yaw);
    assert(Math.hypot(x+d.x,d.z)<1e-8);
    assert.equal(facing(-x,z),-yaw);
    const p=rotate(0,8.5,yaw);
    assert(Math.abs(clearance(x+p.x,z+p.z,x,z,7.5,6)-2.5)<1e-8);
  }
});

test("plaza roofs, approaches and reserve rings leave pedestrian corridors",()=>{
  // Half-extents include roof, ramp, signs and canopy, also covering the bank fallback.
  const buildings=[[0,-24,12,4]];
  for(const [key,[x,z]] of Object.entries(sites)){
    buildings.push([x,z,...(["shop","bank"].includes(key)?[7.1,8.1]:[5.1,5.8])]);
  }
  const props=pads.map(([x,z])=>[x,z,2.58,2.75]);
  for(const s of [-1,1])for(const z of gardenRows){
    const x=s*gardenX;
    props.push([x,z,1,2],[x,z+5,.45,1.5],[x,z-4,.275,.275]);
  }
  const gap=([x,z,w,d],[a,b,u,v])=>Math.hypot(Math.max(0,Math.abs(x-a)-w-u),Math.max(0,Math.abs(z-b)-d-v));
  for(const a of buildings){
    for(const b of buildings)if(a!==b)assert(gap(a,b)>=6);
    for(const p of props)assert(gap(a,p)>=2.5);
  }
  for(const p of props)for(const q of props)if(p!==q)assert(gap(p,q)>=1);
});

test("registration-only items never enter distribution, stats or set bonuses",()=>{
  const basic=items.filter(i=>i.grade==="기본");
  assert.deepEqual(grades.map(points),[0,1,2,3,4,5,7,0]);
  assert.equal(basic.length,10);
  const rules=defaults();
  for(const row of basic){
    assert.equal(row.setBonus,0);assert(!row.setId&&!row.option.includes("풀세트"));
    assert(!row.craftRecipe&&!gmOnly(row.key)&&row.tier===0);
    for(const k in rules[row.key]){
      assert(!row.sources[k]);rules[row.key][k]=true;
    }
  }
  globalThis.localStorage={setItem(){}};
  saveRules(rules);
  for(const row of basic)for(const k in row.sources)assert(!enabled(row.key,k));
  for(let i=0;i<8;i++){
    const w={selected:[],equipped:[],owned:[396+(i&1),398+((i>>1)&1),400+(i>>2)]};
    w.owned.forEach((id,j)=>{
      const slot=[1,11,0][j];
      assert.equal(samples[id].slot,slot);assert(!samples[id].setId);
      w.selected[slot]=id;w.equipped[slot]=true;
    });
    assert(!completedSet(w));assert.deepEqual(stats(w),[0,0,0,0]);
  }
  saveRules(defaults());
});
