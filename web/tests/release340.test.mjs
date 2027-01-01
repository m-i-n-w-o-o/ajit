import {test,assert,src} from './checks326.mjs';
import {sites,pads} from '../src/frontage.ts';
import {wardrobe} from '../src/wardrobe.ts';
test("340 plaza symmetry, seven sections and local persistence",()=>{
 assert.deepEqual(sites.beauty,[27,28]);assert(!pads.some(([x,z])=>x===27&&z===28));
 for(const label of ["눈 모양","눈 색","헤어 모양","헤어 색","입 모양","표정/얼굴형","피부색"])assert(src('main.ts').includes(label));
 assert(!src('folderIcons.ts').includes('꾸미기·외형'));assert(!src('wardrobe.ts').includes('appearance-shop'));
 assert.equal(src('map.ts').split("외모상점").length,2);
 const look={eyes:1,eyeColor:2,hairStyle:2,hairColor:2,mouth:1,faceShape:1,face:4,skin:3};
 const restored=wardrobe(JSON.parse(JSON.stringify({...wardrobe(),...look})));
 for(const [k,v] of Object.entries(look))assert.equal(restored[k],v);
});
