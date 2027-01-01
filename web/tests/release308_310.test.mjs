import {test,assert,src,methods} from './checks326.mjs';
import {STOREY,floorY} from '../src/grid.ts';
import {flight,floorPlan,treadHeight,landing} from '../src/stairwell.ts';
import {Vector3,Box3} from 'three';
test("308–310 continuous floors, roof return and landing clearance",()=>{
  const house=src("house.ts");
  assert.match(house,/if\(top\).*roofFrame/s);
  assert.doesNotMatch(src("main.ts"),/층 나가기/);
  for(const custom of [true,false])for(let count=1;count<=5;count++){
    const inert={add(){},remove(){}},origin=new Vector3(0,floorY,0);
    const game=methods("main.ts","  private support(","  private ropeRoute(",{
      floorY,STOREY,treadHeight,overlay:{classList:inert},document:{querySelector:()=>({classList:inert})}
    });
    const plans=Array.from({length:count},(_,i)=>floorPlan(custom?{items:flight(i,11)}:undefined,i));
    const p=new Vector3(0,floorY,0),door=landing(plans.at(-1),count-1);
    const plot={x:door.end.x-door.x,z:door.end.z-door.z};
    const h={origin,activate(i){origin.y=floorY+STOREY*i},resize(){},roomScene:inert};
    Object.assign(game,{world:{house:h},roomPlot:plot,indoors:true,grounded:true,roomFloors:count,plans,roomLevel:0,
      pitchCell:1,roofY:floorY+count*STOREY,roofDoor:door,playerPosition:p,work:{stop(){}},scene:inert,
      player:{root:{position:new Vector3()}},flightControls(){},canVisitHome:()=>true,roomData(){},showInterior(){}});
    for(const plan of plans)for(const s of plan.items){
      const y=game.support(s.x,s.z,p.y+.32);
      assert(y>p.y&&y-p.y<=.32);
      p.set(s.x,y,s.z);game.walkLandings();
    }
    for(const d of [.61,.48]){
      p.set(door.end.x+d*door.nx,game.roofY,door.end.z+d*door.nz);game.walkLandings();
      assert.equal(game.onRoof,d>.56);
    }
    assert.equal(game.roomLevel,count-1);
    assert.equal(game.support(p.x,p.z,p.y+.32),p.y);
    const body=new Box3().setFromCenterAndSize(p.clone().setY(p.y+1.05),new Vector3(.56,2.1,.56));
    for(const t of plans.at(-1).items){
      const riser=new Box3().setFromCenterAndSize(new Vector3(t.x,origin.y+t.step*STOREY/20-.27,t.z),new Vector3(.88,.54,.88));
      assert(!body.intersectsBox(riser));
    }
  }
});
