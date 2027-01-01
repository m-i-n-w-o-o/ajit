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
export function signPose(p:{x:number;z:number}){
  const side=Math.abs(p.x)>Math.abs(p.z);
  const x=p.x-(side?Math.sign(p.x)*7.26:4.2),z=p.z-(side?4.2:Math.sign(p.z)*7.26);
  return {x,z,yaw:Math.atan2(-x,-z)};
}
export const signFees=[0,50000,150000];
export const charterPrice=(tier:number,ticket=false)=>(ticket?0:50000)+signFees[tier];
