export const iosReturn="kr.ajit.app://auth/callback";
export const cancelled="로그인이 취소되었어요. 다시 시도해 주세요.";
export function oauthReturn(exchange:(code:string)=>Promise<boolean>){
  let busy=false,done=false;
  return async(raw:string)=>{
    if(done||busy)return;
    let u:URL;
    try{u=new URL(raw)}catch{return}
    if(u.protocol!=="kr.ajit.app:"||u.host!=="auth"||u.pathname!=="/callback"||u.username||u.password)return;
    const q=u.searchParams,code=q.get("code");
    if(!code||q.getAll("code").length!==1||q.has("error")||q.has("error_description"))return cancelled;
    busy=true;
    try{if(await exchange(code)){done=true;return "ok"}}
    catch{/* Never echo the callback or provider details. */}
    finally{busy=false}
    return "로그인을 완료하지 못했어요. 다시 시도해 주세요.";
  };
}

export function naverAvailable(external:Record<string,boolean>){
  if(external["custom:naver"]===true||external.naver===true)return true;
  return !("custom:naver" in external)&&!("naver" in external)&&Object.values(external).some(v=>v===true);
}
