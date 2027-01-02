import {test,assert,src,methods} from './checks326.mjs';
import {merchants} from '../src/merchants.ts';
test("339 merchant, not facade, controls distance and selection",()=>{
 const profiles=Object.values(merchants);
 assert.equal(profiles.length,6);assert.equal(profiles.filter(p=>p[0]==="male").length,4);
 for(const key of [3,4,5])assert.equal(new Set(profiles.map(p=>p[key])).size,6);
 const world=methods("world.ts","  clerkDistance(","  highlight(");
 world.staff=[{service:"shop",npc:{position:{x:0,z:0}}}];
 for(const x of [3,7,8])assert.equal(world.clerkDistance("shop",{x,z:0})<=7,x<=7);
 assert.equal(world.clerkDistance("bank",{x:0,z:0}),Infinity);
 assert.doesNotMatch(src("main.ts"),/clerk\?\.service\?\?|for\(const name of this.world.facilities.keys/);
 assert(!src("ui.ts").includes("interaction-hint"));
});
