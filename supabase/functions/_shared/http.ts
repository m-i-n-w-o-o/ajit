import {createClient} from "npm:@supabase/supabase-js@2.89.0";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info, x-supabase-api-version","Access-Control-Allow-Methods":"POST, OPTIONS"};
export function serve(handler:(db:ReturnType<typeof client>,body:Record<string,unknown>)=>Promise<unknown>){
  Deno.serve(async req=>{
    if(req.method==="OPTIONS")return new Response(null,{headers});
    const json=(body:unknown,status=200)=>Response.json(body,{headers,status});
    try{
      if(req.method!=="POST")return json({},405);
      const db=client(req.headers.get("Authorization")??"");
      if(!(await db.auth.getUser()).data.user)return json({},401);
      const payload=await req.text();
      if(new TextEncoder().encode(payload).length>1024)return json({},413);
      let body;
      try{body=JSON.parse(payload)}catch{return json({},400)}
      if(!body||typeof body!=="object"||Array.isArray(body))return json({},400);
      return json(await handler(db,body));
    }catch(e){
      const message=e instanceof Error?e.message:"";
      const status=message==="forbidden"?403:message==="unsupported"?422:message==="rpc"?400:503;
      return json({error:"요청을 처리할 수 없어요."},status)
    }
  });
}
function client(token:string){
  return createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:token}},auth:{persistSession:false}});
}
export async function generate(body:object){
  const key=Deno.env.get("AJIT_GEMINI_API_KEY");
  if(!key)throw Error();
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent",{
    method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
    body:JSON.stringify(body),signal:AbortSignal.timeout(8000)
  });
  if(!response.ok)throw Error();
  return (await response.json()).candidates[0].content.parts[0];
}
