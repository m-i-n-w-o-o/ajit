export const facing=(x:number,z:number)=>Math.atan2(-x,-z);
export function rotate(x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:c*x+s*z,z:c*z-s*x};
}
export function clearance(x:number,z:number,cx:number,cz:number,halfWidth:number,halfDepth:number){
  const p=rotate(x-cx,z-cz,-facing(cx,cz));
  return Math.hypot(Math.max(0,Math.abs(p.x)-halfWidth),Math.max(0,Math.abs(p.z)-halfDepth));
}
