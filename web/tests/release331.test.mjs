import {test,assert,src} from './checks326.mjs';
test('331 six fascia labels, filtering and relief',()=>{
 const file=src("shopSign.ts");
 for(const name of ["상점","은행","부동산","가구점","경매장","외모상점"])assert.equal(file.split('"'+name+'"').length,2);
 for(const s of ['2048','512','getMaxAnisotropy','roughness:.91','metalness:0','.08+.06','0,large?4.31:4.06,large?6.52:4.75'])assert(file.includes(s));
 assert.doesNotMatch(src('world.ts'),/labelSprite|나무결 가구|아지트 부동산/);
});
