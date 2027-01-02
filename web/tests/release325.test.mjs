import {test,assert,src,methods} from './checks326.mjs';
import {audience,fences,boards,trees,loopView,gap} from '../src/grounds.ts';
import {stunt,trestles} from '../src/tracks.ts';
import {Box3,Ray,Vector3} from 'three';
test("325 rail and stand clearance, every seat sightline",()=>{
  const [board]=boards.slice(1);
  const structure=stunt.map(({p})=>({x:87+p.x,z:89+p.z,w:1.08,d:.4}));
  for(const {a,b,size} of trestles())structure.push({x:87+(a.x+b.x)/2,z:89+(a.z+b.z)/2,
    w:Math.abs(a.x-b.x)/2+size,d:Math.abs(a.z-b.z)/2+size});
  const stands=audience.map(({x})=>({x,z:loopView.z,w:.86,d:5.5}));
  for(const fence of fences)for(const r of [board,...stands,...structure])assert(gap(fence,r)>0,JSON.stringify([fence,r]));
  for(const s of stands)assert(gap(board,s)>0);
  const box=({x,z,w,d},y)=>new Box3(new Vector3(x-w,0,z-d),new Vector3(x+w,y,z+d));
  const obstacles=[box(board,5.4),...trees.map(([x,z])=>box({x,z,w:3,d:3},12)),...fences.map(f=>box(f,1.23))];
  const seats=audience.flatMap(row=>row.seats);
  assert.equal(seats.length,24);
  for(const {x,z,seatY,facing} of seats){
    const eye=new Vector3(x,seatY+1.1,z),delta=new Vector3().copy(loopView).sub(eye),distance=delta.length();
    const ray=new Ray(eye,delta.normalize());
    for(const obstacle of obstacles){
      const hit=ray.intersectBox(obstacle,new Vector3());
      assert(!hit||hit.distanceTo(eye)>distance);
    }
    delta.y=0;assert(delta.normalize().dot(new Vector3(Math.sin(facing),0,Math.cos(facing)))>=.99);
  }
});
