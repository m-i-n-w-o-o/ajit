// label, sell price, colour, weight in 1/10000
export const goods={
 weed:["잡초",3,"#88a44b",2264],stone:["돌맹이",8,"#989587",3000],bug:["일반 곤충",12,"#89654c",1100],
 brick:["빨간벽돌",25,"#cd7149",1800],ochre:["황토 벽돌",45,"#dba747",900],blue:["청색 벽돌",45,"#567b99",450],
 marble:["대리석 벽돌",120,"#bcbacb",200],glass:["유리 벽돌",200,"#85c6c8",100],crystal:["크리스탈 벽돌",500,"#ad85df",25],
 beetle:["장수풍뎅이",200,"#9c647b",30],stag:["사슴벌레",200,"#92595e",30],jewel:["비단벌레",200,"#468d8a",30],firefly:["반딧불이",200,"#7c9d33",30],
 goldStag:["황금 사슴벌레",900,"#de9c34",5],rainbow:["무지개 풍뎅이",900,"#b370db",5],
 ginseng:["희귀 풀 · 산삼",6000,"#dc9221",10],gold:["황금 원석",7500,"#ecac1e",10],legend:["전설의 황금 장수풍뎅이",9000,"#e89713",11]
} as const;
export type Kind=keyof typeof goods;
export const kinds=Object.keys(goods) as Kind[];
export const bricks:Kind[]=["brick","ochre","blue","marble","glass","crystal"];
export const expansionPrices=[5000,15000,35000];
export const won=(n:number)=>n.toLocaleString("ko-KR")+"원";
export const HITS_PER_HOUR=1575;
export const FIELD_PER_HOUR=.025;

export const insects:Kind[]=["beetle","stag","jewel","firefly","goldStag","rainbow","legend"];
export const recipes:Partial<Record<Kind|"insects",number>>[]=[
 {brick:150},{brick:100,ochre:100},{ochre:100,blue:100,bug:5},
 {blue:2,marble:2,glass:1,insects:1,ginseng:1},
 {crystal:2,gold:1,insects:2,ginseng:2}
];

// The fee covers the difference between low material counts and nominal reward value.
export const exchangeFees=[10000,25000,28000,51000,46000];
export const retail=(k:Kind)=>goods[k][1]*2;
export const bidStep=(n:number)=>Math.max(100,Math.ceil(n*.05));
export const tradeTTL=300000;
export const walletStart=(server:boolean,preview:boolean)=>!server&&preview?999_999_999:0;
