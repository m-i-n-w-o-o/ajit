import {test,assert,src} from './checks326.mjs';
test('329/330 sheet centre, square intrinsic row heights, 8 and 5 columns',()=>{
 const css=src('storage.css');
 for(const key of ['position:fixed;inset:0;margin:auto','aspect-ratio:1/1','grid-auto-rows:max-content','repeat(8,','repeat(5,','scroll-padding-bottom:12px'])assert(css.includes(key));
});
