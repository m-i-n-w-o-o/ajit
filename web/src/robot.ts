import * as T from "three";
export class Capsule{
  root=new T.Group();
  private body=new T.Group();
  constructor(){
    const body=this.body;
    this.root.add(body);
    const clay=(color:string)=>new T.MeshStandardMaterial({color,roughness:.76});
    const light=new T.MeshBasicMaterial({color:0xd0ffff,toneMapped:false});
    const shell=clay("#fff3d9"),pad=clay("#829072"),rim=clay("#b5a789");
    function add(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
      const part=new T.Mesh(g,m);part.position.set(x,y,z);body.add(part);return part;
    }
    add(new T.CapsuleGeometry(.4,.44,12,36),shell,0,0,0).scale.set(1,1,.95);
    const visor=add(new T.SphereGeometry(1,48,32),new T.MeshStandardMaterial({color:0x20292c,roughness:.32}),0,.186,.24);
    visor.scale.set(.343,.181,.184);
    for(const side of [-1,1]){
      add(new T.CylinderGeometry(.183,.183,.096,40),pad,side*.395,.16,0).rotation.z=Math.PI/2;
      add(new T.SphereGeometry(.145,32,20),pad,side*.438,.16,0).scale.x=.2;
      const pts=Array.from({length:13},(_,i)=>{
        const x=side*.132+(i-6)*.011,y=.17+.047*Math.sin(i*Math.PI/12);
        return new T.Vector3(x,y,.244+.184*Math.sqrt(1-(x/.343)**2-((y-.186)/.181)**2));
      });
      add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,.013,8,false),light,0,0,0);
    }
    add(new T.SphereGeometry(.028),light,0,-.18,.38);
    add(new T.TorusGeometry(.213,.027,10,48),rim,0,-.68,0).rotation.x=Math.PI/2;
    const shadow=add(new T.CircleGeometry(.36,40),new T.MeshBasicMaterial({color:0x4a3926,transparent:true,opacity:.19,depthWrite:false}),0,.015,0);
    shadow.rotation.x=-Math.PI/2;this.root.add(shadow);this.update(0);
  }
  update(now:number){this.body.position.y=.835+.05*Math.sin(now*Math.PI*2/3000)}
}
