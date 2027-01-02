export type Release={bundle:string;version:string;build?:number;minimumBuild?:Partial<Record<"ios"|"android",string>>;notes:string};
type Device={platform:"ios"|"android";build:string;version:string};
function older(a:string,b:string){
  if(!/^\d+(\.\d+)*$/.test(a)||!/^\d+(\.\d+)*$/.test(b))return false;
  const x=a.split(".").map(Number),y=b.split(".").map(Number);
  for(let i=0;i<Math.max(x.length,y.length);i++){
    const diff=(x[i]??0)-(y[i]??0);
    if(diff)return diff<0;
  }
  return false;
}
export function updateKey(current:Release,next:Release,device?:Device){
  if(!next?.bundle||!next.version)return "";
  const minimum=device&&next.minimumBuild?.[device.platform];
  const required=device&&minimum&&!older(next.version,device.version)&&older(device.build,minimum);
  const newer=Number.isSafeInteger(next.build)&&Number.isSafeInteger(current.build)&&
    next.build!>current.build!&&next.bundle!==current.bundle;
  return required||newer?"ajit.update."+next.bundle+"."+String(next.build??"legacy")+(required?".required."+minimum:""):"";
}
