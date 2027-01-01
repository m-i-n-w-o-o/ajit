import {test,assert,src,methods} from './checks326.mjs';
import {checkpoint,boom,bikes,tires,boards,gap,examSigns,yardWall} from '../src/grounds.ts';
test("324 clearance around parked bikes and open entrance",()=>{
  const model=examSigns.map(s=>({x:-100.34+s.x*.315,z:79.8+s.z*.45,w:s.w*.315,d:s.d*.45}));
  const hazards=[[...model,boards[0],...tires,checkpoint,boom],
    [...examSigns,...yardWall,{x:-4,z:-.9,w:1.1,d:1},{x:-1.76,z:-.85,w:1.33,d:.055}]];
  hazards.forEach((list,i)=>{
    const clearance=Math.min(...list.map(h=>gap(h,bikes[i])));
    console.log("bike",i,clearance);assert(clearance>=1.5);
  });
  for(const [walls,x,z] of [[tires,-87,92],[yardWall,0,17]]){
    assert(walls.every(w=>gap(w,{x,z,w:1.4,d:.1})>0));
  }
  assert.match(src("arena.ts"),/group.position.set.*scene.add\(group\);\s*if\(!i\)parkBike/);
  assert.match(src("groundsMesh.ts"),/TorusGeometry/);
  assert.match(src("arena.ts"),/strip\(road.*strip\(yellow.*#c65641.*row\+n/s);
});
