import {Vector3} from "three";
import type {AjitWorld} from "./world";

// Search on the ground, then remove grid turns only along clear sight lines.
export function miningRoute(world:AjitWorld,start:Vector3,target:Vector3,exact=false){
  const limit=world.limit, size=2*limit+1;
  const id=(x:number,z:number)=>(z+limit)*size+x+limit;
  const point=(i:number)=>new Vector3(i%size-limit,0,Math.floor(i/size)-limit);
  const clear=(a:Vector3,b:Vector3)=>{
    const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.15);
    for(let k=1;k<=n;k++){
      if(world.blocked(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n,0,.35))return false;
    }
    return true;
  };
  const prev=new Int32Array(size*size).fill(-1);
  // Visit cells nearest the selected cliff first. Keep the remaining
  // frontier so a dead end can still be escaped without a new search.
  const queue:number[]=[];
  const rank=new Float32Array(size*size);
  function enqueue(i:number){
    rank[i]=point(i).distanceToSquared(target);
    let pos=queue.length;
    while(pos>0&&rank[queue[pos-1]]<rank[i]){
      queue[pos]=queue[pos-1];
      pos--;
    }
    queue[pos]=i;
  }
  for(let x=Math.floor(start.x)-1;x<=Math.ceil(start.x)+1;x++)
    for(let z=Math.floor(start.z)-1;z<=Math.ceil(start.z)+1;z++){
      if(world.blocked(x,z,0,.46)||!clear(start,new Vector3(x,0,z)))continue;
      prev[id(x,z)]=-2;
      enqueue(id(x,z));
    }
  while(queue.length){
    const i=queue.pop()!,p=point(i);
    if(exact ? p.distanceTo(target)<1.6&&clear(p,target) : p.distanceTo(target)<=3.4){
      const path:Vector3[]=[];
      for(let j=i;j>=0;j=prev[j])path.push(point(j));
      const result:Vector3[]=[];
      let from=start;
      for(let j=path.length-1;j>=0;){
        let next=j;
        while(next>0&&clear(from,path[next-1]))next--;
        from=path[next];
        result.push(from);
        j=next-1;
      }
      if(exact)result.push(target.clone());
      return result;
    }
    for(const j of [i-1,i+1,i-size,i+size]){
      if(prev[j]!==-1)continue;
      const q=point(j);
      if(Math.abs(q.x-p.x)>1)continue;
      if(world.blocked(q.x,q.z,0,.46)){prev[j]=-2;continue}
      if(!clear(p,q))continue;
      prev[j]=i;
      enqueue(j);
    }
  }
  return [];
}
