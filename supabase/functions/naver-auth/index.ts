import {naverClaims} from "./claims.ts";

const reply=(body:object,status:number)=>Response.json(body,{status,headers:{
  "Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"
}});
Deno.serve(async req=>{
  if(req.method!=="GET")return reply({error:"method_not_allowed"},405);
  const authorization=req.headers.get("Authorization")??"";
  if(!/^Bearer [a-z0-9._~+/-]+=*$/i.test(authorization))return reply({error:"unauthorized"},401);
  try{
    const res=await fetch("https://openapi.naver.com/v1/nid/me",{
      headers:{Authorization:authorization},redirect:"error",signal:AbortSignal.timeout(5000)
    });
    if(res.status===200){
      const claims=naverClaims(await res.json());
      if(claims)return reply(claims,200);
    }
  }catch{/* Do not forward upstream errors or request metadata. */}
  return reply({error:"naver_userinfo_failed"},502);
});
