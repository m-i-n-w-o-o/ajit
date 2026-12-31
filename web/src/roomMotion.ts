export interface Bounds {min:{x:number;z:number};max:{x:number;z:number}}
type Point={x:number;z:number};
const radius=.31;

// Project out of expanded solid footprints, then sweep each axis separately.
// Substeps keep a fast avatar from crossing even a thin object in one frame.
export function slideRoom(p:Point,dx:number,dz:number,boxes:Bounds[],hx:number,hz:number){
  const limit=(v:number,h:number)=>Math.max(.5-h,Math.min(h-.5,v));
  function axis(k:"x"|"z",d:number){
    const other=k==="x"?"z":"x",h=k==="x"?hx:hz;
    let v=limit(p[k]+d,h);
    for(const b of boxes){
      if(p[other]<=b.min[other]-radius||p[other]>=b.max[other]+radius)continue;
      const lo=b.min[k]-radius,hi=b.max[k]+radius;
      if(v>lo&&v<hi)v=p[k]<(lo+hi)/2?lo:hi;
    }
    p[k]=limit(v,h);
  }
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15));
  for(let i=0;i<steps;i++){axis("x",dx/steps);axis("z",dz/steps)}
}
