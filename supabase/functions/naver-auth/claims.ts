const clean=(v:unknown)=>typeof v==="string"?v.trim().slice(0,256):"";

export function naverClaims(body:unknown):Record<string,unknown>|undefined{
  if(!body||typeof body!=="object"||!("resultcode" in body)||body.resultcode!=="00"||
    !("response" in body)||!body.response||typeof body.response!=="object")return;
  const r=body.response as Record<string,unknown>;
  // Reject oversized or lossy identifiers instead of merging distinct identities.
  const sub=typeof r.id==="string"?r.id.trim():Number.isSafeInteger(r.id)?String(r.id):"";
  if(!sub||sub.length>256)return;
  const nickname=clean(r.nickname),name=clean(r.name)||nickname,picture=clean(r.profile_image);
  const email=typeof r.email==="string"?r.email.trim().toLowerCase():"";
  if(email.length>256)return;
  return {sub,...(email&&{email,email_verified:true}),...(name&&{name}),
    ...(nickname&&{nickname,preferred_username:nickname}),...(picture&&{picture})};
}
