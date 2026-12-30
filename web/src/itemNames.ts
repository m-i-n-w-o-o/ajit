export const faceNames=["기본","웃음","반가움","사랑","쑥스러움","슬픔","분노","신남","놀람","졸림","윙크","고민"];
export const looks=[
 ["헤어스타일","숏컷","단발","웨이브"],["헤어색","밤색","검정","모래색"],["눈 모양","둥근 눈","반달 눈"],
 ["눈색","갈색","초록","파랑"],["입 모양","미소","오목입"],["피부톤","살구","꿀빛","구릿빛"]
];
export type EmoteName = "wave" | "heart" | "bow" | "cry" | "angry" | "dance" | "sit";
export type Gender = "male" | "female";

export const EMOTES: Array<{ id: EmoteName; label: string; icon: string }> = [
  { id: "wave", label: "손인사", icon: "👋" },
  { id: "heart", label: "손하트", icon: "🫶" },
  { id: "bow", label: "꾸벅", icon: "🙇" },
  { id: "cry", label: "울기", icon: "😭" },
  { id: "angry", label: "화내기", icon: "😠" },
  { id: "dance", label: "춤추기", icon: "💃" },
  { id: "sit", label: "앉기", icon: "🪑" },
];

export const names=["월넛 우드 4분할 창","크림 2짝 여닫이 창","세이지 아치 창","차콜 2짝 창","월넛 세로널 문","크림 유리 패널 문","세이지 아치 문","월넛 6분할 양문","청동 랜턴","크림 돔 벽등","나무 계단","대리석 계단","올리브 침대","크림 냉장고","원목 싱크대","올리브 소파","식탁","의자","책장","TV장","옷장","테라코타 러그","몬스테라","스탠드 조명"];
export const price=(id:number)=>[8000,9500,12000,11000,13000,16000,19000,21000,3500,3000,500,1000,17000,24000,18000,16000,9000,3500,11000,22000,14000,4000,3000,5200][id];
