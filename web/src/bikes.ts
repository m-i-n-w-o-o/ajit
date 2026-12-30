export const BIKES=[
 {id:"city",name:"시티 스쿠터",grade:"입문",price:150000,maxSpeed:10,accel:5,steerRate:4,steerStability:.91,seatPose:0,handGripOffset:[.245,1.02,.275],footPos:.16,paint:0xe36c49},
 {id:"cruiser",name:"아메리칸 크루저",grade:"중급",price:260000,maxSpeed:13,accel:7,steerRate:5,steerStability:.96,seatPose:-.1,handGripOffset:[.32,1.14,.25],footPos:.24,paint:0x347e79},
 {id:"street",name:"네이키드 스트리트",grade:"고급",price:420000,maxSpeed:16,accel:9,steerRate:7,steerStability:.985,seatPose:.22,handGripOffset:[.28,1.045,.335],footPos:.075,paint:0x4575b3},
 {id:"superbike",name:"슈퍼바이크",grade:"최고사양",price:750000,maxSpeed:20,accel:12,steerRate:10,steerStability:1,seatPose:.46,handGripOffset:[.24,.965,.37],footPos:-.045,paint:0xbc3434}
] as const;
// The exam always loans city style 1; stunt entry uses a real equipped vehicle.
export function courseVehicle(stunt:boolean,equipped:number){
  return stunt?{style:equipped,sku:["","i:54","i:393","i:394","i:395"][equipped]||null,loan:false}
    :{style:1,sku:null,loan:true};
}
export type Bike=typeof BIKES[number];
export const licensed=(style:number,license:boolean)=>style===0||license;
