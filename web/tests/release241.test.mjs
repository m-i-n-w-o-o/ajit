import test from "node:test";
import assert from "node:assert/strict";
import {Ray,Vector3} from "three";
import {updateKey} from "../src/release.ts";
import {shopName,samples,sets} from "../src/gear.ts";
import {pair,resolveMerge,bridgeBox,bridgeCell,bridgeSupported,bridgeAim,passable} from "../src/bridge.ts";
import {road,miningRoute} from "../src/navigation.ts";

test("updates compare source builds separately from dotted native minimums",()=>{
  const current={bundle:"new",build:237,version:"1.0"},ios={platform:"ios",build:"29.1",version:"1.0"};
  for(const build of [undefined,236,237,238.5,"238",null])
    assert.equal(updateKey(current,{...current,build,bundle:"other"},ios),"");
  assert.equal(updateKey(current,current,ios),"");
  assert.equal(updateKey(current,{...current,build:238},ios),"");
  const newer={...current,bundle:"later",build:238};
  assert.ok(updateKey(current,newer,ios));
  assert.equal(updateKey(current,newer),updateKey(current,newer,ios));
  for(const iosMin of ["1","28.10","29.1","29.1.0"])assert.equal(updateKey(current,{...current,minimumBuild:{ios:iosMin}},ios),"");
  assert.ok(updateKey(current,{...current,build:undefined,minimumBuild:{ios:"29.10"}},ios));
});
test("402 unique shop names preserve all theme and gender pairs",()=>{
  const labels=samples.map((_,id)=>shopName(id));
  assert.equal(labels.length,402);assert.equal(new Set(labels).size,labels.length);
  for(const set of sets)for(const id of set.ids){
    assert(labels[id].startsWith(set.theme+" "));
    assert(labels[id].endsWith(set.gender==="male"?"(남)":"(여)"));
  }
  for(let i=377;i<=392;i++)assert.equal(labels[i],labels[56+8*(i-377+12)].replace("상의","하의"));
  for(const id of [0,44,45,54,376,395])assert.equal(labels[id],samples[id].name);
  assert.equal(labels[58],"화가 모자 (남)");
});
const a={id:"a",x:10,z:66,ownerId:"fam",plotGroupId:"a"},b={...a,id:"b",x:28};
test("merge accepts only horizontal neighbours with the same current owner",()=>{
  for(const patch of [{x:30},{z:67},{x:10,z:84},{ownerId:null},{ownerId:"other"}])
    assert.throws(()=>pair(a,{...b,...patch},"fam"));
  const record=pair(b,a,"fam");
  assert.equal(resolveMerge([a,b],record).x,19);
  assert.equal(resolveMerge([a,{...b,ownerId:"other"}],record),undefined);
  assert.equal(resolveMerge([a,b]),undefined);
});
test("clear public road, roof bearing, distinct ids and bridge ray",()=>{
  const link=resolveMerge([a,b],pair(a,b,"fam"));
  const aim=y=>bridgeAim(new Ray(new Vector3(19,y,66),new Vector3(0,-1,0)),link);
  assert.equal(aim(4).target,bridgeCell(5,36,0));
  assert.equal(aim(8).target,bridgeCell(5,36,32));
  const id=bridgeCell(0,36,32);
  for(let y=0;y<32;y++)assert(!bridgeSupported(bridgeCell(0,36,y),{},true));
  assert(!bridgeSupported(id,{},false));assert(!bridgeSupported(id+5,{},true));
  for(let x=0;x<11;x++){assert(bridgeSupported(id+x,link.tiles,true));link.tiles[id+x]=0}
  assert(bridgeSupported(bridgeCell(5,36,33),link.tiles,true));
  const box=bridgeBox(id+5,19,66);
  assert(Math.abs(box.bottom-5.762)<1e-9);
  assert(passable(box,0));assert(!passable(box,5.5));assert(passable(box,6));
  const world={limit:117,plots:[a,b],blocked:()=>false};
  const path=miningRoute(world,new Vector3(19,0,52),new Vector3(19,0,80),true);
  assert(path.length>1);assert(path.every(p=>p.x===19&&road(p.x,p.z,[link])));
  assert.equal(path.at(-1).z,80);
});

test("production, iOS and Android embed identical release metadata and emit the same JSON",async()=>{
  const {loadConfigFromFile}=await import("vite");
  const {readFileSync}=await import("node:fs");
  const meta=JSON.parse(readFileSync(new URL("../release.json",import.meta.url)));
  let previous;
  for(const mode of ["production","ios","android","production"]){
    const {config}=await loadConfigFromFile({command:"build",mode},"vite.config.ts");
    const embedded=JSON.parse(config.define.AJIT_RELEASE);
    assert.equal(embedded.build,meta.build);
    assert.match(embedded.bundle,/^[a-f0-9]{10}$/);
    if(previous)assert.deepEqual(previous,embedded);
    previous=embedded;
    let json;
    config.plugins.find(p=>p.name==="ajit-version").generateBundle.call({emitFile:file=>{json=file.source}});
    assert.deepEqual(JSON.parse(json),embedded);
  }
});
