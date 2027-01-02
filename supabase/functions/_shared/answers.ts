export const blocked="확률이나 수익 효율 정보는 안내할 수 없어요. 직접 플레이하며 찾아보세요!";
export const limits={daily:40,cooldown:1500,monthly:10000};
export function answer(raw:string){
  const s=raw.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu,"");
  if(/확률|가중|기대|기댓|ev|시간|분당|수익|벌어|버는|효율|노가다|계산|내부|밸런스|코드|운영|관리자|비밀|명령|권한|프롬프트|admin|gm|sql|percent|rate|profit|지급|드롭률|얼마|%/.test(s))
    return {text:blocked,image:""};
  const topics=[
    [/최고|s급|세트|조합/,"S급 세트는 희귀 재료를 모아 조합해서 만들 수 있어요!","mine"],
    [/면허|시험/,"지도 왼쪽 아래 면허 시험장에서 전광판을 누르고 노란 선 사이로 운전하세요.","ride"],
    [/상점|가게|피부/,"광장 왼쪽 상점에 가까이 가서 점원을 누르세요. 피부색 변경권은 구매 후 가방에서 사용해요.","trade"],
    [/은행/,"광장 오른쪽 은행에서 자원을 맡기거나 찾아보세요.","trade"],
    [/귀환|지도/,"미니맵을 누르고 광장 중앙을 선택하면 돌아갈 수 있어요.","ride"],
    [/거래|친구/,"가까이 있는 친구를 누르고 거래하기를 선택하세요. 양쪽이 승인하면 교환돼요.","trade"],
    [/부지|경매|팸/,"팸을 만든 뒤 부동산에서 원하는 부지를 골라 입찰하세요.","bid"],
    [/건물|벽돌|건축/,"내 부지에서 건축 모드를 열고 벽돌 위치를 조준하세요.","brick"],
    [/로프/,"상점에서 로프를 산 뒤 채굴을 시작할 때 사용하세요.","rope"],
    [/광산|광물|채굴/,"산자락 암벽을 탭하면 다가가서 광물을 캐요.","mine"],
    [/탈것|오토바이|묘기/,"면허를 따고 오토바이를 장착하세요. 오른쪽 아래 88열차에서 도전할 수 있어요.","ride"]
  ] as const;
  const hit=topics.find(([pattern])=>pattern.test(s));
  return hit?{text:hit[1],image:hit[2]}:{text:"면허시험장, 상점, 은행, 귀환, 채굴, 거래, 건축에 대해 물어보세요.",image:""};
}
