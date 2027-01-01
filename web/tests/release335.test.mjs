import {test,assert,src} from './checks326.mjs';
test('335 accessible two-way transition',()=>{
 assert.match(src("clay.css"),/transition:transform .28s/);
 assert(src("arena.ts").includes('this.hint.tabIndex=on?0:-1'));
 assert(!src("arena.ts").includes('hint.hidden'));
});
