// label, sell price, colour, weight in 1/10000
export const goods={
 weed:["잡초",3,"#88a44b",2421],stone:["돌맹이",8,"#989587",3000],bug:["일반 곤충",12,"#89654c",1100],
 brick:["빨간벽돌",25,"#cd7149",1800],ochre:["황토 벽돌",45,"#dba747",900],blue:["청색 벽돌",45,"#567b99",450],
 marble:["대리석 벽돌",120,"#bcbacb",200],glass:["유리 벽돌",200,"#85c6c8",100],crystal:["크리스탈 벽돌",500,"#ad85df",25],
 beetle:["장수풍뎅이",200,"#9c647b",0],stag:["사슴벌레",200,"#92595e",0],jewel:["비단벌레",200,"#468d8a",0],firefly:["반딧불이",200,"#7c9d33",0],
 goldStag:["황금 사슴벌레",900,"#de9c34",0],rainbow:["무지개 풍뎅이",900,"#b370db",0],
 ginseng:["희귀 풀 · 산삼",6000,"#dc9221",0],gold:["황금 원석",7500,"#ecac1e",4],legend:["전설의 황금 장수풍뎅이",9000,"#e89713",0]
} as const;
export type Kind=keyof typeof goods;
export const kinds=Object.keys(goods) as Kind[];
export const bricks:Kind[]=["brick","ochre","blue","marble","glass","crystal"];
export const expansionPrices=[5000,15000,35000];
export const won=(n:number)=>n.toLocaleString("ko-KR")+"원";
export function drop():Kind {
 let roll=Math.floor(Math.random()*10000);
 for(const kind of kinds){
   roll-=goods[kind][3];
   if(roll<0)return kind;
 }
 throw Error("드롭 확률표 합계 오류");
}

export const HITS_PER_HOUR=1000;
export const FIELD_PER_HOUR=.4;
export const WING_RATE=.0004;
export const insects:Kind[]=["beetle","stag","jewel","firefly","goldStag","rainbow","legend"];
export const recipes:Partial<Record<Kind|"insects",number>>[]=[
 {brick:20},{brick:20,ochre:20},{ochre:20,blue:20,bug:5},
 {blue:20,marble:20,glass:10,insects:5,ginseng:5},
 {crystal:20,gold:10,insects:15,ginseng:15}
];
