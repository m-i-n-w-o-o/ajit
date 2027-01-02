# 아지트 #304–326 검증 기록

기준 커밋은 `448596f`입니다. 실행 위치는 `web/`입니다. `npm run build`는 preflight 해시 검사, TypeScript, Vite를 실행합니다. 전체 회귀 명령은 `node --test tests/*.test.mjs`입니다.

## 검증 방법과 범위

로컬 Chromium 터치 모의 환경에서 844×390, 좌우 안전 여백 52px, 하단 21px로 검사했습니다. 외부 요청과 소켓을 차단하고 로컬 세션을 사용했습니다. 캡처용 브라우저 안에서 게임 인스턴스를 노출해 렌더링을 프레임 단위로 제어했습니다. 구도 비교를 위해 카메라를 지정하고 안개와 그림자를 껐습니다. 계단 사진은 단별 위치를 지정했고 옥상 왕복은 실제 경계 판정과 지지 높이, 충돌 함수를 실행했습니다. 비행은 날개와 운영자 테스트 상태에서 패드를 터치하고 1/60초 간격 20회로 회전량을 계산했습니다. 기기 실측, 실서버 로그인, 결제나 실시간 동기화 시험은 포함하지 않습니다.

## 필수 게이트

1. **장애물과 시야** — release324와 release325에서 시험장 좌표와 트랙 프레임을 불러와 검사했습니다. 시험용 오토바이의 월드 위치는 마을 (-93, 88), 실기장 (-352.5, 6)입니다. 정의한 충돌 상자 최소 여유는 각각 1.867m, 1.930m입니다. 묘기장 4열 × 6좌석의 눈높이에서 루프 중심까지 전광판, 배치 대상 나무, 펜스와 시선 교차 0건, 정면 방향 내적 0.99 이상입니다. 관중석·전광판·트랙·트레슬과 펜스 겹침 0건입니다. 메시 삼각형 전수 교차 검사는 범위에 포함하지 않았습니다.
2. **루비 문구** — release320에서 src 하위 TypeScript와 CSS를 재귀 검색해 이전 결제 표현 0건을 확인했습니다.
3. **채팅** — 빈 로그로 시작합니다. release307에서 첫 송신 뒤 1줄을 확인했습니다. 브라우저 초기 메시지도 0줄입니다.
4. **층 이동** — release306과 release308_310에서 1층만 현관과 매트를 생성하는 조건을 검사했습니다. 두 계단 구성 × 1~5층에서 600단, 단차 0.2816m, 옥상 왕복 10회, 복귀 높이 불일치와 계단 충돌 0건입니다. 브라우저의 5층 모델하우스 복귀 y와 지지 높이는 모두 22.658m이며 수평 충돌 보정량은 0m입니다. 일반 건물 나가기 버튼 노출은 0개입니다.
5. **성장** — Lv.10 반올림 755 XP, 754→9, 755→10입니다. Lv.60 누적 47,250 XP(30시간), Lv.100 누적 1,197,000 XP(추가 730시간)이며 100개 레벨을 역산했습니다. 수면은 60초 2.625 XP, 1시간 157.5 XP입니다. 숨김, 오프라인, 기상 상태에서는 0입니다.
6. **도구** — 7등급 × 3단계로 채굴속도 +1~+21을 순서대로 확인했습니다. 가격과 효과 역전 0건, 도구 탭의 기존 곡괭이 0개입니다. 기존 release300은 행운 증가 단언을 채굴속도 증가와 행운 0으로 바꿨습니다.
7. **칸과 지갑** — 가방 30~120칸, 은행 100~130칸을 10칸 단위로 계산합니다. 첫 확장 29, 다음 확장 49, 캐릭터 및 팸 개명 33과 110루비입니다. 잔액 미달 시 차감하지 않습니다. 기존 20·40칸 영수증은 이미 지급된 권리 보존용으로만 해석합니다.
8. **빌드·회귀와 화면** — 아래 캡처 목록과 테스트 기록을 참고하세요. 기존 release303의 메뉴 기대값은 중복된 가방, 상점, 경매장, 랭킹, 지도를 제거하고 클레이 아이콘 개수를 검사하도록 수정했습니다. 다른 기존 테스트 변경은 release300 한 파일입니다.

## 브라우저에서 추가로 확인한 수치

- #304–305에서 비행 좌우 입력은 3.142→2.608→3.142 rad, 해제 후 두 축 0입니다. 세 손가락 입력 시 조이스틱 -1, 카메라 회전 +0.225rad, 비행 두 축 각각 0.707을 확인했습니다. 손을 떼면 활성 포인터와 세 축은 모두 0입니다. 드로어 폭은 278.5px이며 외부 탭으로 닫혔습니다.
- #312–313의 150종과 별도 변형 3종은 furniture.md에 정리했습니다. 기존 24~41번 중 5종은 신규 배치 시 원본 소품과 기능성 가구를 결합합니다. 예전 배치는 원본 모델을 유지합니다. 시안의 팔레트와 비율을 바탕으로 공통 모델을 재사용해 제작했으며 시안과 픽셀 단위 일치를 검증하지 않았습니다. 모델하우스는 계단이 기본 제공되고 팸은 층마다 20단을 구매합니다.
- #315–323에서 의상 40세트, 행운상자 5단계의 로컬 구성품 15·15·16·48·32개, 도감 654개를 확인했습니다. 분류·등급·획득처 첫 옵션 선택 시 각각 15·176·450개, 전체로 복귀 시 매번 654개입니다. 도감은 단품 계단 2개를 제외합니다. 개설 화면 부지 번호는 50개이며 나무 50,000원에서 네온 200,000원으로 바뀝니다.
- #326의 의회 기준점은 (-103, -101), 회전은 45°, 담장 높이는 1.2m입니다. 차단봉 중앙에서 닫힘 차단, 권한 허용 후 개방, 재차단을 확인했습니다. 정문 지지 높이는 2.16m입니다. 권한은 기존 councilAccess 결과에 의존합니다.

## 별도 서버 작업

- #311과 #314 수면 적립 및 레벨 곡선을 서버 검증과 저장에도 맞춰야 합니다. 클라이언트의 적립 시험으로 운영 서버의 지속성을 보장할 수 없습니다.
- #312–313 새 가구 ID·가격·조합 모델, 팸 권한 검증과 층별 배치, 계단 20단 원자적 결제 및 저장 계약이 필요합니다. 기존 533개 배포 규칙 인터페이스는 호환성을 유지했습니다.
- #316–318 서버 도구 수치, 2,000원당 로프 10개 묶음 구매 RPC, 상자 풀과 실제 확률의 일치 확인이 필요합니다. 로프 단건 결제를 대신 호출하지 않습니다.
- #320–321 서버 루비 지갑과 충전·차감 RPC, 영수증 검증과 ASC 상품 매핑, 10칸 확장 단계 및 이전 구매권 이관이 필요합니다. 운영 결제와 서버 확장 계약은 변경하지 않았습니다.
- #326 실제 팸 임원 명단을 제공하는 서버 권한 연동이 필요합니다. 로컬에서 임원 권한을 추정하지 않습니다.

## 캡처 색인

파일은 이 디렉터리의 `이름-844.jpg` 형식입니다.

|항목|이름|확인 내용|
|---|---|---|
|304|left, right|좌회전·우회전 터치 중 패드|
|305, 307, 314|drawer, outside|드로어와 바깥 닫기, 프로필|
|306, 308–310|stairs, floor2, door, return|연속 계단, 2층, 옥상문, 복귀|
|312|cozy, gold, gold-bed|가구점 2개 에디션 및 골드 가구 배치|
|315–317|sets, outfit, tools|세트와 부위, 도구|
|318, 322|boxes, contents, catalog|레시피, 상자 구성, 도감|
|323|charter, charter-neon|개설 기본값과 네온 선택|
|324|license, bike, entrance|면허장 전경, 주차, 입구|
|325|loop|관중석에서 본 루프|
|326|council, gate-false, gate-true|배치와 검문소 닫힘·열림|

## 실행 결과

- 빌드 성공. preflight 해시 확인, TypeScript, Vite 173개 모듈을 통과했습니다. main-BaY7ScSZ.js 1,292.95 kB로 청크 크기 경고가 있습니다.
- 전체 테스트 48개 파일 중 48개 통과, 실패 0, 건너뜀 0입니다. 기존 27개와 신규 21개입니다.
- JPG 26장 모두 844×390입니다. 마지막 CSS 및 팝업 보정 후 재촬영한 비행 패드와 상자 상세를 포함합니다. 상자 5단계의 목록 높이는 각 302px, 행 높이는 66px이며 세로로 스크롤됩니다.
- 보호 경로 변경 0건입니다. 운영 DB, TestFlight, Actions, Pages 작업은 실행하지 않았습니다.

## 변경 코드 및 테스트 파일

```
web/src/arena.ts
web/src/bag.ts
web/src/bagDialog.ts
web/src/character.ts
web/src/charter.css
web/src/charter.ts
web/src/classification.ts
web/src/clay.ts
web/src/collectionBook.ts
web/src/council.ts
web/src/cozy.ts
web/src/decor.ts
web/src/exchange.ts
web/src/family.ts
web/src/folderIcons.ts
web/src/furniture.ts
web/src/furniturePreview.ts
web/src/gear.ts
web/src/grounds.ts
web/src/groundsMesh.ts
web/src/house.ts
web/src/input.ts
web/src/inventory.ts
web/src/itemDistribution.ts
web/src/itemNames.ts
web/src/level.ts
web/src/localFinance.ts
web/src/main.ts
web/src/map.ts
web/src/market.ts
web/src/navigation.ts
web/src/oak.css
web/src/profile.ts
web/src/session.ts
web/src/setRack.ts
web/src/storage.css
web/src/tools.ts
web/src/traversal.ts
web/src/types.ts
web/src/ui.ts
web/src/wardrobe.ts
web/src/workshop.css
web/src/workshop.ts
web/src/world.ts
web/tests/checks326.mjs
web/tests/release300.test.mjs
web/tests/release303.test.mjs
web/tests/release304.test.mjs
web/tests/release305.test.mjs
web/tests/release306.test.mjs
web/tests/release307.test.mjs
web/tests/release308_310.test.mjs
web/tests/release311.test.mjs
web/tests/release312.test.mjs
web/tests/release313.test.mjs
web/tests/release314.test.mjs
web/tests/release315.test.mjs
web/tests/release316.test.mjs
web/tests/release317.test.mjs
web/tests/release318.test.mjs
web/tests/release319.test.mjs
web/tests/release320.test.mjs
web/tests/release321.test.mjs
web/tests/release322.test.mjs
web/tests/release323.test.mjs
web/tests/release324.test.mjs
web/tests/release325.test.mjs
web/tests/release326.test.mjs
```
