import {test,assert,src,methods} from './checks326.mjs';
import {flight,floorPlan,openings} from '../src/stairwell.ts';
import {editionIds} from '../src/furniture.ts';
import {price} from '../src/itemNames.ts';
test("313 owner permission, single purchase and aperture",()=>{
  const g=methods("main.ts","  private canArrange(","  private work=");
  Object.assign(g,{indoors:true,roomPlot:{id:"1"},family:{plot:{id:"1"},ownsPlot:()=>true,canBuild:true}});
  assert(g.canArrange());g.family.canBuild=false;assert(!g.canArrange());
  g.family.canBuild=true;g.roomPlot.id="2";assert(!g.canArrange());g.roomPlot.id="1";g.indoors=false;assert(!g.canArrange());
  assert.doesNotMatch(src("workshop.ts"),/계단 높이|20칸 구매|this.step\+\+/);
  for(const id of [10,11]){
    for(let t=0;t<=10;t++)assert(!editionIds(t).includes(id));
    assert.equal(price(id)*20,id===10?10000:20000);
    for(let i=0;i<5;i++){
      const run=flight(i,id),end=run[19];assert.equal(run.length,20);
      run.forEach(({x,z,step},j)=>{assert.equal(step,j+1);if(j)assert.equal(Math.abs(x-run[j-1].x)+Math.abs(z-run[j-1].z),1)});
      assert.equal(floorPlan({items:run},i).hole,(end.z+5)*11+end.x+5);
      assert(openings(run,1).length>0);
    }
  }
});
