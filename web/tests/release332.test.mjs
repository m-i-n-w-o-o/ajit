import {test,assert,src,methods} from './checks326.mjs';
import {routeToEdge} from '../src/traversal.ts';
test('332 mining only, no household or plaza rope',()=>{
 const w=methods('world.ts','  ropeAllowed(','  nearestBench(',{routeToEdge});
 w.miningNodes=[{position:{x:114,z:-45}}];w.surfaces=[{x:109.8,z:27,r:1.22,top:.62}];
 w.blocked=()=>false;w.supportHeight=()=>.62;
 for(const [x,z] of [[108,27],[109.8,27],[114,-45]])assert(w.ropeAllowed({x,z}));
 assert(w.ropeRoute({x:108,z:27,y:.04}));
 for(const [x,z] of [[27,6],[-27,6],[0,66],[0,0],[-97,-94]])assert(!w.ropeAllowed({x,z}));
 assert.match(src('main.ts'),/ropeRoute\(\)\{\s*if\(this.onRoof\)return/);
});
