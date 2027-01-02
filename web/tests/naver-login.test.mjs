import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
import {naverAvailable} from '../src/oauth.ts';
import {naverClaims} from '../../supabase/functions/naver-auth/claims.ts';

test('Naver settings require a positive signal from Auth',()=>{
  for(const x of [{},{google:false},{naver:false,google:true},{naver:false,'custom:naver':false,apple:true}])
    assert.equal(naverAvailable(x),false);
  for(const x of [{email:true},{naver:true},{'custom:naver':true,naver:false}])
    assert.equal(naverAvailable(x),true);
});
test('Naver maps only consented claims and never invents email',()=>{
  const claims=response=>naverClaims({resultcode:'00',response});
  assert.deepEqual(claims({id:15,nickname:' 별 ',email:'  ',secret:'ignored'}),
    {sub:'15',nickname:'별',preferred_username:'별',name:'별'});
  assert.deepEqual(claims({id:' xy ',name:' 이름 ',email:' Me@Example.Org ',profile_image:' image '}),
    {sub:'xy',name:'이름',email:'me@example.org',email_verified:true,picture:'image'});
  for(const id of [null,undefined,' ',{},true,'a'.repeat(257)])assert.equal(claims({id}),undefined);
  assert.equal(naverClaims({resultcode:'99',response:{id:'1'}}),undefined);
  assert.equal(claims({id:'a',nickname:'가'.repeat(500)}).name.length,256);
});

// Run the real entry points with no outbound HTTP, JWT, secrets or model access.
function edge(file,env){
  let request;
  const source=readFileSync(new URL('../../supabase/functions/'+file,import.meta.url),'utf8')
    .replace(/^import .*$/gm,'').replace(/^export /gm,'');
  const api=runInNewContext(stripTypeScriptTypes(source)+(file.startsWith("_shared")?"\n;({serve,generate})":""),{Response,AbortSignal,TextEncoder,Error,naverClaims,
    Deno:{serve:f=>request=f,env:{get:()=>undefined}},...env});
  return request??{...api,request:()=>request};
}
test('Naver proxy accepts only GET Bearer, flattens success and redacts every failure',async()=>{
  let calls=0;
  const proxy=edge('naver-auth/index.ts',{fetch:async(url,opts)=>{
    assert.equal(url,'https://openapi.naver.com/v1/nid/me');
    assert.equal(opts.headers.Authorization,'Bearer synthetic');
    assert.equal(opts.redirect,'error');
    switch(++calls){
      case 1:return Response.json({resultcode:'00',response:{id:42},message:'private'});
      case 2:return new Response('private',{status:401});
      case 3:return new Response('private');
      case 4:return Response.json({message:'private'});
      default:throw Error('private');
    }
  }});
  const send=(authorization,method='GET')=>proxy(new Request('https://example.org',{method,headers:{authorization}}));
  assert.equal((await send('','POST')).status,405);
  for(const x of ['','Basic test','Bearer','Bearer one two','Bearer a,b'])assert.equal((await send(x)).status,401);
  assert.equal(calls,0);
  for(let i=0;i<5;i++){
    const res=await send('Bearer synthetic');
    assert.equal(res.status,i?502:200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(res.headers.get('content-type'),'application/json; charset=utf-8');
    assert.deepEqual(await res.json(),i?{error:'naver_userinfo_failed'}:{sub:'42'});
  }
});
test('AI transport checks bytes, auth, JSON, CORS and missing key without external calls',async()=>{
  let signedIn=false;
  const handle=edge('_shared/http.ts',{createClient:()=>({auth:{getUser:async()=>({data:{user:signedIn}})}})});
  // Shared module exports serve rather than invoking it.
  let listener;
  handle.serve(async(_,body)=>{if(body.code)throw Error(body.code);return handle.generate(body)});
  listener=handle.request();
  const send=(body,method='POST')=>listener(new Request('https://example.org',{body,method}));
  const cors=await send(undefined,'OPTIONS');
  assert.match(cors.headers.get('access-control-allow-headers'),/x-supabase-api-version/);
  assert.equal((await send('{}')).status,401);
  signedIn=true;
  for(const [body,status] of [['{',400],['null',400],['가'.repeat(342),413],['{}',503],
    ['{"code":"forbidden"}',403],['{"code":"unsupported"}',422],['{"code":"rpc"}',400]])
    assert.equal((await send(body)).status,status);
});

test('Web redirects through custom:naver and clears stale settings on network failure',async()=>{
  const source=['oauth','compatibility','online'].map(name=>readFileSync(new URL('../src/'+name+'.ts',import.meta.url),'utf8')
    .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
  const top={location:{href:''}},location={origin:'https://example.org',pathname:'/preview/',hash:'',search:''};
  let offline=false;
  const auth=runInNewContext(stripTypeScriptTypes(source)+'\n;auth',{
    document:new EventTarget(),window:{top},location,URLSearchParams,AbortSignal,
    Capacitor:{getPlatform:()=>'web'},previewAuth:{current:()=>null},
    fetch:async()=>{if(offline)throw Error();return {ok:true,json:async()=>({external:{'custom:naver':true}})}},
    createClient:()=>({auth:{
      getSession:async()=>({data:{}}),
      signInWithOAuth:async({provider,options})=>{
        assert.equal(provider,'custom:naver');assert.equal(options.redirectTo,'https://example.org/preview/');
        assert.equal(options.skipBrowserRedirect,true);
        return {data:{url:'https://example.org/authorize'}};
      }
    }})
  });
  await auth.current();await auth.signIn('naver');
  assert.equal(top.location.href,'https://example.org/authorize');
  offline=true;await auth.current();
  await assert.rejects(auth.signIn('naver'),/준비 중/);
});
