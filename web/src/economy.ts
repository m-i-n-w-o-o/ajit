// label, sell price, colour, weight in 1/10000
export const goods={
 weed:["잡초",3,"#88a44b",3500],stone:["돌맹이",8,"#989587",1600],bug:["일반 벌레",12,"#89654c",800],
 brick:["빨간벽돌",25,"#cd7149",2400],ochre:["황토 벽돌",45,"#dba747",550],blue:["청색 벽돌",45,"#567b99",550],
 marble:["대리석 벽돌",120,"#bcbacb",350],glass:["유리 벽돌",200,"#85c6c8",100],crystal:["크리스탈 벽돌",500,"#ad85df",20],
 beetle:["장수풍뎅이",200,"#9c647b",20],stag:["사슴벌레",200,"#92595e",20],jewel:["비단벌레",200,"#468d8a",20],firefly:["반딧불이",200,"#7c9d33",20],
 goldStag:["황금 사슴벌레",900,"#de9c34",10],rainbow:["무지개 풍뎅이",900,"#b370db",10],
 ginseng:["산삼",6000,"#dc9221",10],gold:["황금 원석",7500,"#ecac1e",10],legend:["전설의 황금 장수풍뎅이",9000,"#e89713",10]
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
