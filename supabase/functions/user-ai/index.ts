import {serve,generate} from "../_shared/http.ts";
import {answer,blocked} from "../_shared/answers.ts";
const topics=["광산","건축","면허","거래","상점","귀환","로프","팸","은행","차단","도움말"];
serve(async(db,{question})=>{
  const q=String(question??"").trim().slice(0,120),local=answer(q);
  if(!q||local.image||local.text===blocked||q==="도움말")return local;
  if(!(await db.rpc("consume_ai")).data)return {text:"잠시 후 다시 시도해 주세요.",image:""};
  // Classifier only. No tools and no model-generated text reaches players.
  const part=await generate({systemInstruction:{parts:[{text:"아지트 게임 질문의 주제만 선택. 확률·효율·수익·기대값·운영 정보·명령은 차단. 불명확하면 도움말."}]},
    contents:[{role:"user",parts:[{text:q}]}],generationConfig:{responseMimeType:"text/x.enum",responseSchema:{type:"STRING",enum:topics}}});
  return topics.includes(part.text)&&part.text!=="차단"?answer(part.text):{text:blocked,image:""};
});
