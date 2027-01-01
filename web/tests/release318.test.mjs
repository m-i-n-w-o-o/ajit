import {test,assert,src,methods} from './checks326.mjs';
import {boxPool} from '../src/itemDistribution.ts';
import {recipes,goods,exchangeFees} from '../src/economy.ts';
test("318 box popup draws from the reward pool",()=>{
  assert.match(src("folderIcons.ts"),/행운의 상자/);
  assert.equal(recipes.length,5);
  for(let tier=1;tier<=5;tier++){
    const rows=boxPool(tier);
    assert(rows.length>0&&rows.every(r=>r.tier===tier));
  }
  const cost=i=>Object.entries(recipes[i]).map(([k,n])=>(k==="insects"?"희귀 곤충":goods[k][0])+" "+n).join(" · ")+" · 조합비 "+exchangeFees[i].toLocaleString("ko-KR")+"원";
  const cards=[],popups=[];
  const document={createElement:()=>({querySelector:()=>({}),showModal(){}}),body:{append:d=>popups.push(d)}};
  const game=methods("main.ts","  boxShelf(host","  ropeShop(",{document,boxPool,cost,chest:()=>"",isAdmin:()=>false,thumbFor:()=>""});
  game.collection={boxes:[]};game.boxShelf({append:b=>cards.push(b)});
  assert.equal(cards.length,5);
  cards.forEach((v,i)=>{
    assert(v.innerHTML.includes(cost(i)));
    v.onclick();assert.equal(popups[i].innerHTML.match(/class="reward-cell"/g).length,boxPool(i+1).length);
  });
  const shelf=src("main.ts").split("  boxShelf(host")[1].split("  ropeShop(")[0];
  assert.match(shelf,/i<5.*cost\(i\).*card.onclick.*boxPool\(i\+1,isAdmin\(\)\).*pool.map/s);
});
