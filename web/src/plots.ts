export function plotPositions(){
    const positions: Array<{x:number;z:number}>=[];
    for(const side of [-1,1])for(const x of [-64,-46,-28,-10,10,28,46,64]){
      positions.push({x,z:side*66},{x:side*66,z:x});
    }
    // Corners belong to the north/south rows.
    for(let i=positions.length-1;i>=0;i--)if(Math.abs(positions[i].x)===66 && Math.abs(positions[i].z)===64)positions.splice(i,1);
    for(const side of [-1,1]){
      for(const x of [-63,-45,-27,27,45,63])positions.push({x,z:side*94});
      for(const z of [-54,-36,-18,18,36])positions.push({x:side*94,z});
    }
    // Keep ownership keys attached to their original coordinates across upgrades.
    const ordered=positions.map((position,index)=>({...position,index}))
      .sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z||a.index-b.index);
  return ordered;
}
export type Footprint={hx:number;hz:number};
export function signPose(p:{x:number;z:number},footprint?:Footprint){
  const r=Math.hypot(p.x,p.z),ux=-p.x/r,uz=-p.z/r;
  let t=footprint?Math.min(footprint.hx/Math.abs(ux),footprint.hz/Math.abs(uz))+1.25:5.9;
  if(footprint){
    // Separating axes of the footprint and the rotated sign including both
    // end posts. Extend only when the 1.25 m centre clearance is insufficient.
    const a=Math.abs(ux),b=Math.abs(uz),{hx,hz}=footprint;
    const clear=Math.min((hx+1.66*b)/a,(hz+1.66*a)/b,hx*a+hz*b)+.14;
    t=Math.max(t,clear);
  }
  const x=p.x+ux*t,z=p.z+uz*t;
  return {x,z,yaw:Math.atan2(-x,-z)};
}
export function signPosts(scale:number){
  return [-1,1].map(s=>({x:s*(.76*scale+.07),z:-.06,width:.13,height:1.6}));
}
export const signFees=[0,50000,150000];
export const charterPrice=(tier:number,ticket=false)=>(ticket?0:50000)+signFees[tier];
