export const facing=(x:number,_z:number)=>-Math.sign(x)*Math.PI/2;
export function rotate(x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:c*x+s*z,z:c*z-s*x};
}
export function clearance(x:number,z:number,cx:number,cz:number,halfWidth:number,halfDepth:number){
  const p=rotate(x-cx,z-cz,-facing(cx,cz));
  return Math.hypot(Math.max(0,Math.abs(p.x)-halfWidth),Math.max(0,Math.abs(p.z)-halfDepth));
}

// Facades run parallel to the central avenue. Coordinates also drive collisions and NPCs.
export const sites={
  estate:[-27,-15],auction:[27,-15],shop:[-27,6],bank:[27,6],furniture:[-27,28],beauty:[27,28]
} as const;
export const pads=[[-28,-35],[-19,-35],[-10,-35],[10,-35],[19,-35],[28,-35]];
export const gardenRows=[-12,1,17,30];
export const gardenX=11;

export function seats(x:number,z:number,facing:number,width:number,seatY:number){
  const count=Math.max(1,Math.floor(width/.9));
  return Array.from({length:count},(_,i)=>{
    const d=width*((i+.5)/count-.5);
    return {x:x+d*Math.cos(facing),z:z-d*Math.sin(facing),facing,seatY};
  });
}
