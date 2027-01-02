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

export type Step={x:number;z:number;step:number};
// Each tread has a wall edge and a room edge. At a bend, leave both
// connecting faces open. The inside guard follows the actual rail centre.
export function stairBounds(steps:Step[],d:number,rise:number,hx:number,hz:number){
  return steps.flatMap(v=>{
    const faces=[];
    for(const k of ["x","z"] as const){
      if(Math.abs(v[k])!==5)continue;
      const s=Math.sign(v[k]),along=k==="x"?"z":"x",c=v[along]*d;
      const interval=(a:number,b:number):Bounds=>{
        const lo=Math.min(s*a,s*b),hi=Math.max(s*a,s*b);
        return k==="x"?{min:{x:lo,z:c-d/2},max:{x:hi,z:c+d/2}}:
          {min:{z:lo,x:c-d/2},max:{z:hi,x:c+d/2}};
      };
      const level=v.step*rise;
      const gap=interval(5.5*d+.25,(k==="x"?hx:hz)+1);
      const connects=steps.some(t=>t[along]===v[along]&&t[k]===v[k]-s&&Math.abs(v.step-t.step)===1);
      const rail=connects||v.step===1?undefined:interval(4.565*d-.05,4.565*d+.05);
      faces.push({gap,rail,level,top:level+.92});
    }
    return faces;
  });
}
export function activeGuards(bounds:ReturnType<typeof stairBounds>,y:number,jumping:boolean){
  const solids:Bounds[]=[];
  for(const b of bounds){
    solids.push(b.gap);
    if(b.rail&&y>=b.level-.33&&!(jumping&&y>=b.top-.07))solids.push(b.rail);
  }
  return solids;
}
export function doorReached(x:number,z:number,oldZ:number,y:number,dx:number,dz:number){
  return Math.abs(x)<=.85&&y>=-.25&&y<=.5&&z>=5.44&&z<=6.42&&oldZ>=5.44&&dz<0&&Math.abs(dx)<-dz*3;
}
