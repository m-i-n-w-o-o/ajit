import {test,assert,src,methods} from './checks326.mjs';
import {flightPad} from '../src/input.ts';
test("304 direction, diagonals and release",()=>{
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[-1,1],[1,-1],[1,1],[-1,-1],[0,0]]){
    const {vertical,yawRate}=flightPad(x,y),d=Math.hypot(x,y)||1;
    assert(Math.abs(vertical+y/d)<1e-8&&Math.abs(yawRate-x/d)<1e-8);
  }
  assert.match(src("main.ts"),/if\(this.flying\)this.input.yaw\+=ui.yawRate/);
});
