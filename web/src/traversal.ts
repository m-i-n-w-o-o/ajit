import {rotate} from "./frontage.ts";
export interface Surface {x:number;z:number;hx?:number;hz?:number;r?:number;top:number;yaw?:number;roof?:boolean}
export const slabHalf=5.86;
export const doorKey=(roofs:{id:string;top:number}[],own?:string)=>JSON.stringify([own,roofs.map(r=>[r.id,r.top])]);

function localOffset(s:Surface,x:number,z:number){
  return s.yaw?rotate(x-s.x,z-s.z,-s.yaw):{x:x-s.x,z:z-s.z};
}

export function covers(s:Surface,x:number,z:number){
  const p=localOffset(s,x,z);
  if(s.r!==undefined)return p.x*p.x+p.z*p.z<=s.r*s.r;
  return Math.abs(p.x)<=s.hx!&&Math.abs(p.z)<=s.hz!;
}

// Trim courses and the walkable roof use exactly the same extents.
export const courses=Array.from({length:9},(_,i)=>({hx:5.95-i*.42,hz:4.55-i*.41,top:4.72+i*.14}));
// InputController already normalizes the stick. Pitch rotates only the forward axis.
export function flightVelocity(moveX:number,moveZ:number,yaw:number,pitch:number,speed:number){
  const forward=moveZ*Math.cos(pitch),sin=Math.sin(yaw),cos=Math.cos(yaw);
  return {
    dx:(-cos*moveX+sin*forward)*speed,
    dy:Math.sin(pitch)*moveZ*speed,
    dz:(-sin*moveX-cos*forward)*speed
  };
}

export function flightBank(pitch:number,roll:number,vertical:number,strafe:number,yawDelta:number,dt:number,active:boolean){
  const turn=dt>0?Math.atan2(Math.sin(yawDelta),Math.cos(yawDelta))/dt:0;
  // Local +Z faces forward. Turning toward local +X lowers that shoulder with negative roll.
  const targetX=active?-.26*Math.max(-1,Math.min(1,vertical/9)):0;
  const targetZ=active?Math.max(-.38,Math.min(.38,.30*strafe-.09*turn)):0;
  const blend=1-Math.exp(-8*dt);
  const ease=(from:number,to:number)=>{
    const v=from+(to-from)*blend;
    return !active&&Math.abs(v)<.016?0:v;
  };
  return {pitch:ease(pitch,targetX),roll:ease(roll,targetZ)};
}

export function flightStep(y:number,target:number,floor:number,dt:number,pitchRate:number,held:boolean,down=false,strength=1){
  const min=Math.min(36,floor+(down?0:.38));
  const rate=down?-7*strength:held?Math.max(5,Math.min(9,7+pitchRate))*strength:pitchRate;
  const altitude=Math.min(36,Math.max(min,(down?Math.min(y,target):target)+rate*dt));
  const rise=Math.min(18*dt,Math.max(-18*dt,altitude-y));
  return {altitude,y:Math.min(36,Math.max(min,y+rise))};
}

export type Point={x:number;y:number;z:number};
export type Passage={high:Point;low:Point;down:boolean};
export function edge(s:Surface,p:Point,v=localOffset(s,p.x,p.z)){
  const yaw=s.yaw??0;
  const a=s.hx??s.r!,b=s.hz??s.r!;
  const clamp=(x:number,w:number)=>Math.max(-w,Math.min(w,x));
  const axis=Math.abs(v.x)-a>Math.abs(v.z)-b?"x":"z";
  const sign=Math.sign(v[axis])||1;
  function at(margin:number){
    const u={x:clamp(v.x,a*.94),z:clamp(v.z,b*.94)};
    if(s.r){
      const r=Math.hypot(v.x,v.z)||1;
      u.x=(s.r+margin)*v.x/r;u.z=(s.r+margin)*v.z/r;
    }else u[axis]=sign*((axis==="x"?a:b)+margin);
    const offset=rotate(u.x,u.z,yaw);
    return {x:s.x+offset.x,z:s.z+offset.z};
  }
  const rim=at(0);
  return {distance:Math.hypot(p.x-rim.x,p.z-rim.z),inside:at(-Math.min(.4,a,b)),outside:at(.64)};
}

export function ropePoint({low,high}:Passage,t:number){
  // First approach the wall, then go straight up, finally step over the lip.
  const u=Math.max(0,Math.min(1,(t-.85)/.15));
  return {x:low.x+(high.x-low.x)*u,z:low.z+(high.z-low.z)*u,y:low.y+(high.y-low.y)*Math.min(1,t/.85)};
}

export function roofGeometry({x,z,top}:PointXZ){
  return {solid:{x,z,w:5.55,d:5.55,finished:true,top},slab:{x,z,hx:slabHalf,hz:slabHalf,top,roof:true}};
}
type PointXZ={x:number;z:number;top:number};

export function routeToEdge(surfaces:Surface[],p:Point,world:{supportHeight:(x:number,z:number,max:number)=>number;blocked:(x:number,z:number,y:number)=>boolean}):Passage|undefined{
    let best:Passage|undefined,score=Infinity;
    for(const s of surfaces){
      if(s.top<.54||s.top<p.y-.05)continue;
      // Test the same local axes as the rim, including rotated rectangular eaves.
      const offset=localOffset(s,p.x,p.z);
      if(Math.abs(offset.x)>(s.hx??s.r!)+1.5||Math.abs(offset.z)>(s.hz??s.r!)+1.5)continue;
      const down=Math.abs(p.y-s.top)<.05&&covers(s,p.x,p.z);
      const e=edge(s,p,offset);
      if(e.distance>1.5||(!down&&(s.top-p.y<.5||covers(s,p.x,p.z))))continue;
      const hi=down?p:e.inside;
      const top=world.supportHeight(hi.x,hi.z,Infinity);
      if(Math.abs(top-s.top)>.32||world.blocked(hi.x,hi.z,top))continue;
      const low=down?e.outside:p;
      const base=down?world.supportHeight(low.x,low.z,top-.5):p.y;
      if(top-base<.5||world.blocked(low.x,low.z,base))continue;
      const rank=e.distance-(down?2:0);
      if(rank>=score)continue;
      score=rank;
      best={down,high:{x:hi.x,y:top,z:hi.z},low:{x:low.x,y:base,z:low.z}};
    }
    return best;
  }
