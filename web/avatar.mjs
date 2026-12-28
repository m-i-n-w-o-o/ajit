// Build the two original articulated dolls with node avatar.mjs.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFileSync} from 'node:fs'
globalThis.FileReader=class {
 async readAsArrayBuffer(blob){ this.result=await blob.arrayBuffer(); this.onloadend() }
}
for(const girl of [false,true]){
 const root=new T.Group(), skin='#ffbf96', hair=girl?'#90472e':'#402b24', cloth=girl?'#ffe9b7':'#fff6de', pants=girl?'#527291':'#796455'
 const group=name=>{const g=new T.Group();g.name=name;root.add(g);return g}
 const head=group('head'),body=group('body'),bag=group('bag'),tool=group('tool')
 const mats=new Map()
 function mesh(g,geo,c,x,y,z){
  if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:c===hair?.47:.8}))
  const m=new T.Mesh(geo,mats.get(c));m.position.set(x,y,z);g.add(m);return m
 }
 function oval(g,c,x,y,z,a,b,d){
  const m=mesh(g,new T.SphereGeometry(1,24,16),c,x,y,z);m.scale.set(a,b,d);return m
 }
 function cord(g,c,r,...pts){
  return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),18,r,8),c,0,0,0)
 }
 function shape(g,c,rows,depth=1){
  const m=mesh(g,new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),40),c,0,0,0)
  m.scale.z=depth;return m
 }
 const face=oval(head,skin,0,0,0,.508,.49,.465);face.name='face'
 // Sweep the crown down over the nape, keeping the forehead clear.
 const cap=new T.SphereGeometry(1,48,24,0,Math.PI*2,0,Math.PI/2)
 const pos=cap.attributes.position
 for(let i=0;i<pos.count;i++){
  const a=Math.atan2(pos.getX(i),pos.getZ(i)),t=Math.acos(pos.getY(i))*2/Math.PI
  const b=t*(1.72-.63*Math.cos(a))
  pos.setXYZ(i,.55*Math.sin(a)*Math.sin(b),.57*Math.cos(b),.523*Math.cos(a)*Math.sin(b))
 }
 cap.computeVertexNormals();mesh(head,cap,hair,0,.023,-.022)
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10,front=Math.cos(a)>.58
  const lock=shape(head,hair,[[-.31,.002],[-.23,.069],[-.11,.117],[.03,.13],[.18,.095],[.31,.003]],.66)
  const length=front?.7:girl?1.38:.93
  lock.scale.y=length
  lock.position.set(.445*Math.sin(a),front?.375:girl?-.026:.186,.443*Math.cos(a)-.024)
  lock.rotation.set(front?.54:girl?.02:.44,a,front?(i<3?-.61:.63):.19,'YXZ')
 }
 if(!girl)for(const s of [-1,1])oval(head,hair,s*.075,.55,-.07,.056,.126,.045).rotation.z=s*.92
 for(const s of [-1,1]){
  oval(head,skin,s*.49,-.065,0,.084,.112,.065)
  oval(head,'#e38d72',s*.523,-.07,.047,.033,.056,.018)
  if(girl)oval(head,hair,s*.493,-.04,.14,.084,.356,.13).rotation.z=s*.08
 }
 oval(head,skin,0,-.135,.444,.031,.023,.025)
 shape(body,cloth,[[-.26,0],[-.259,.268],[-.225,.285],[.13,.229],[.195,.21],[.24,.139],[.24,0]],.82)
 oval(body,skin,0,.217,.01,.138,.108,.132)
 shape(body,pants,[[-.345,0],[-.31,.229],[-.2,.26],[-.18,0]],.8)
 for(const s of [-1,1]){
  const arm=group(s<0?'leftArm':'rightArm'),leg=group(s<0?'leftLeg':'rightLeg')
  oval(arm,skin,0,-.181,0,.085,.263,.086)
  oval(arm,skin,0,-.41,0,.087,.101,.076)
  oval(arm,skin,-s*.064,-.387,.048,.038,.055,.035)
  if(girl)shape(arm,cloth,[[-.155,0],[-.154,.115],[.01,.097],[.072,.047],[.08,0]])
  oval(leg,skin,0,-.245,0,.098,.227,.1)
  const h=girl?-.198:-.331
  shape(leg,pants,[[h,0],[h,.129],[h+.03,.14],[-.098,.147],[.02,.122],[.04,0]],1.14)
  oval(leg,skin,0,-.411,.038,.107,.074,.155)
  for(let k=0;k<4;k++)oval(leg,skin,s*(k*.042-.064),-.436,.169-k*.009,.029,.027,.039)
  cord(body,'#ad8762',.022,[s*.19,-.17,.171],[s*.195,.159,.111],[s*.185,.211,-.066],[s*.172,-.12,-.29])
 }
 const sack=shape(bag,'#dabb87',[[-.219,0],[-.21,.164],[-.18,.235],[-.12,.278],[0,.264],[.143,.171],[.188,.078],[.24,.132],[.25,0]],.68)
 sack.name='linen'
 for(const s of [-1,1])oval(bag,'#bf945d',s*.083,.185,-.061,.093,.046,.049).rotation.z=s*.36
 cord(tool,'#87522d',.029,[-.083,0,0],[.152,-.041,0],[.413,-.088,0])
 const blade=new T.BoxGeometry(.17,.236,.035)
 const p=blade.attributes.position
 for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setX(i,p.getX(i)*.49)
 mesh(tool,blade,'#494646',.413,-.182,0).rotation.z=.15
 oval(tool,'#655950',.407,-.083,0,.055,.063,.046)
 const data=await new GLTFExporter().parseAsync(root,{binary:true})
 writeFileSync(new URL('./public/assets/'+(girl?'bob':'crop')+'.glb',import.meta.url),new Uint8Array(data))
}


