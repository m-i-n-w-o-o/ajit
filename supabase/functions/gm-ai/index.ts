import {serve,generate} from "../_shared/http.ts";
const str={type:"STRING"},num={type:"INTEGER"},bool={type:"BOOLEAN"};
const specs={
  buildHouse:{plot:num,brick:{...str,enum:["red","yellow","blue","marble","glass","crystal"]},floors:num},
  clearPlot:{plot:num},grantMoney:{userId:str,amount:num},grantItem:{userId:str,itemId:str,qty:num},
  setItemDistribution:{itemId:str,flags:{type:"OBJECT",properties:{shop:bool,mining:bool,luckyBox:bool,admin:bool,event:bool}}},
  closeAuction:{},sendNotice:{body:str}
};
serve(async(db,{action,raw,id})=>{
  const {data:user}=await db.rpc("my_profile");
  if(!user?.id||user.role!=="admin")throw Error("forbidden");
  let args={},text="";
  if(action==="plan"){
    text=String(raw??"").trim().slice(0,120);
    const functionDeclarations=Object.entries(specs).map(([name,properties])=>({name,...(Object.keys(properties).length?
      {parameters:{type:"OBJECT",properties,required:Object.keys(properties)}}:{})}));
    const {functionCall:c}=await generate({contents:[{role:"user",parts:[{text}]}],
      systemInstruction:{parts:[{text:"아지트 운영 계획 하나만 제안. userId는 닉네임, 나는 "+user.nickname+". 지원하지 않으면 거절. 지급 양수, 차감 음수."}]},
      tools:[{functionDeclarations}]});
    if(!c||!Object.hasOwn(specs,c.name))throw Error("unsupported");
    args={...c.args,fn:c.name};
  }
  const {data,error}=await db.rpc("gm_task",{op:action,task:id??null,params:args,prompt:text});
  if(error)throw Error(error.message==="forbidden"?"forbidden":"rpc");
  return data;
});
