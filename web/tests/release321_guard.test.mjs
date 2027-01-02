import {test,assert,methods} from './checks326.mjs';
import {rubyRoom,rubyPacks,spendRuby,capacity} from '../src/bag.ts';
test('321 legacy expansions block ineffective debits',()=>{
 const game=methods('main.ts','  rubyUpgrade(','  localUpgrade(',{remote:{active:false},rubyRoom,rubyPacks,spendRuby,unavailable:'blocked'});
 game.savePosition=()=>true;game.updateUI=()=>{};
 for(const small of [true,false])for(const large of [true,false]){
   game.bag={small,large,stage:3};game.ruby=900;
   const steps=(60-20*small-40*large)/10;
   for(let i=0;i<steps;i++)game.rubyUpgrade(i);
   assert.equal(capacity(game.bag),120);
   const old=game.ruby;assert.throws(()=>game.rubyUpgrade(steps));assert.equal(game.ruby,old);
 }
});
