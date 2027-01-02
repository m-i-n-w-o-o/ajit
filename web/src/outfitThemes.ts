import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const cream="#fff4d5",gold="#eeb94e",navy="#192f52",leather="#70472e";
const sphere=new T.SphereGeometry(1,24,14),block=new RoundedBoxGeometry(1,1,1,2,.12);
const disc=new T.CylinderGeometry(1,1,1,36),peak=new T.ConeGeometry(1,1,20);
const materials=new Map<string,T.MeshStandardMaterial>();
function studio(parent:T.Group){
  return (shape:T.BufferGeometry,color:string,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0)=>{
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.84}));
    const m=new T.Mesh(shape,materials.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);
    m.rotation.z=tilt;parent.add(m);return m;
  };
}
export function hat(g:T.Group,n:number,color:string){
  const add=studio(g),c=n===7?navy:color;
  const oval=(ink:string,x:number,y:number,z:number,w:number,h:number,d:number,a=0)=>add(sphere,ink,x,y,z,w,h,d,a);
  const band=(ink:string,y:number,r:number,h:number)=>add(disc,ink,0,y,0,r,h,r);
  const emblem=(ink:string)=>oval(ink,0,.112,.538,.081,.083,.031);
  oval([3,5,16].includes(n)?"#e4be78":c,0,.07,0,.554,.34,.558);
  band(n>11?gold:cream,.014,.552,.054);
  switch(n){
    case 1:case 8:
      oval(c,-.05,.226,0,.599,.235,.555,.15);
      oval(n===1?leather:cream,-.28,.444,.17,.049,n===1?.066:.24,.054,.42);
      break;
    case 2:case 7: { // captain
      const captain=n===7;
      band(c,.182,.567,.232);band(cream,.312,.567,.045);
      oval(captain?"#202127":navy,0,.014,.44,.47,.036,.31);
      oval(gold,0,.099,.579,.058,.058,.026);
      if(captain){
        add(block,gold,0,.142,.59,.024,.167,.021);
        for(const s of [-1,1])add(block,gold,s*.052,.079,.59,.118,.024,.02,.47*s);
      }
      break;
    }
    case 3:case 5:case 16:
      band("#e6be7d",.02,n===5?.661:.756,.056);
      if(n===16)add(peak,"#e4bd71",0,.238,0,.78,.453,.78);
      else if(n===3)for(let i=0;i<5;i++)oval(cream,.32+.087*Math.sin(i*1.26),.119+.087*Math.cos(i*1.26),.49,.065,.065,.05);
      else band(leather,.123,.56,.088);
      break;
    case 4:
      band(cream,.176,.544,.3);
      for(let i=0;i<7;i++)oval(cream,.34*Math.cos(i*.898),.352,.34*Math.sin(i*.898),.253,.26,.253);
      break;
    case 6:case 19:
      for(const s of [-1,1])oval(c,s*.442,-.144,-.04,.157,.424,.412,-s*.26);
      oval(c,0,.26,-.14,.52,.249,.436);
      if(n===19)emblem(gold);
      break;
    case 9:case 17:
      add(peak,c,-.077,.345,0,.547,n===17?.845:.643,.54,.26);
      if(n===17)band(c,.052,.72,.062);
      oval(gold,-.171,n===17?.746:.64,0,.083,.093,.083);emblem(gold);break;
    case 10:for(let i=0;i<3;i++)band(cream,.095+i*.088,.561-.036*i,.066);break;
    case 11:for(const s of [-1,1]){
      oval(leather,s*.185,.182,.486,.182,.169,.085);
      oval("#93dbdb",s*.185,.182,.534,.134,.127,.06);
    }break;
    case 12:oval("#b94140",0,.47,0,.115,.17,.43);band(navy,.08,.565,.085);break;
    case 14:for(const s of [-1,1])oval("#eeb2df",s*.16,.395,.21,.18,.104,.105,s*.49);break;
    case 15:for(const s of [-1,1])add(peak,"#50cabb",s*.511,.235,0,.14,.42,.14,-s*.6);break;
    default:{
      const trim=n===13?"#c8f3ff":gold;
      for(let i=-2;i<=2;i++)add(peak,trim,.51*Math.sin(i*.534),.197,.51*Math.cos(i*.534),.116,.41-.078*Math.abs(i),.104,-i*.28);
      emblem(n===18?"#bb3a24":"#88e6fc");
      if(n>=19){
        const halo=add(disc,trim,0,.484,0,.384,.017,.384,.21);
        halo.geometry=orbit;
        if(n===20)oval("#9dfaff",.335,.55,0,.105,.105,.105);
      }
    }
  }
}
const orbit=new T.CylinderGeometry(1,1,1,48,1,true);
export function jacket(g:T.Group,n:number,c:string){
  const add=studio(g),trim=n>=12?gold:cream;
  add(block,c,0,0,.024,.628,.481,.461);
  for(const s of [-1,1]){
    add(sphere,c,s*.316,.131,0,.121,.151,.18);
    add(block,trim,.102*s,.132,.26,.073,.233,.042,-s*.59);
    if([1,3,4,10].includes(n))add(block,n===1?navy:cream,.168*s,.022,.256,.047,.41,.04);
    if(n>=12)add(block,trim,.312*s,.207,0,.225,.109,.385,-s*.26);
    if(n===2||n===7)for(let j=-1;j<=1;j++)add(sphere,gold,s*.109,j*.086-.07,.271,.023,.023,.019);
  }
  if([1,3,4,10].includes(n))add(block,n===1?navy:cream,0,-.124,.269,.468,.252,.047);
  if([5,8,11,16].includes(n))add(block,leather,0,0,.276,.067,.683,.043,.878);
  if(n===18){
    for(const s of [-1,1]){
      add(sphere,cream,s*.217,.208,.107,.208,.095,.164,-s*.42);
      for(let i=0;i<3;i++)add(block,gold,s*(.236+.035*i),.183-i*.035,.198,.083,.061,.139,-s*.4);
    }
  }
  if([6,19].includes(n))for(const s of [-1,1])add(sphere,c,s*.28,.143,-.043,.151,.184,.281);
  if(n===6||n>=12){
    add(block,n===18?"#ab3032":c,0,-.109,-.256,.684,.83,.111);
    for(let j=-2;j<=2;j++)add(block,trim,j*.085,-.065,.282,.032,.223-.053*Math.abs(j),.042,j*.35);
  }
  if(n>=17)for(let i=0;i<8;i++)add(sphere,cream,.252*Math.cos(i*.785),.148*Math.sin(i*.785),.303,.019,.019,.018);
}
export function satchel(g:T.Group,n:number,c:string){
  const add=studio(g);
  add(block,c,0,0,-.334,.53,.478,.23);
  add(block,n>=12?gold:leather,0,.092,-.457,.549,.137,.071);
  add(block,cream,0,.035,-.503,.086,.11,.027);
  if(n===1||n===5||n>=15)for(const s of [-1,1])add(disc,n>=15?gold:leather,.275*s,.087,-.334,.046,.506,.046,-s*.123);
}
