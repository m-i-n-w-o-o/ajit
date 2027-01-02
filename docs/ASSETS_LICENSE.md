# AJIT 미리보기 자산

|파일 또는 자산|출처|라이선스|
|---|---|---|
|tree_default.glb, tree_pineRoundC.glb|[Kenney Nature Kit 2.1](https://kenney.nl/assets/nature-kit), Models/GLTF format, 배포본 License.txt 확인|[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)|
|ajit-spruce.glb|자체 생성 tools/generate_nature.mjs|CC0 1.0|
|잔디와 보도 타일|자체 Canvas 텍스처 web/src/world.ts|CC0 1.0|
|crop.glb, bob.glb|자체 제작 web/avatar.mjs (web에서 node avatar.mjs)|프로젝트 원본|
|loading-bg.webp|위 캐릭터와 수목을 배치한 Three.js 자체 렌더|프로젝트 원본|
|얼굴, 봇짐, 도로, 돌결|character.ts 및 world.ts에서 절차적으로 생성|프로젝트 원본|

## 모델 교체

web/public/assets/에 아래 이름으로 자체 포함된 GLB를 넣고 web에서 npm run build 후 다시 배포합니다. Vite 실행 중 추가했다면 재시작합니다. 파일 목록을 빌드 시점에 읽고, 누락·잘못된 파일·필수 캐릭터 그룹 누락 시 기존 모델을 표시합니다. 키아트는 loading-bg.webp 교체로 변경합니다.

- 좌표는 미터 단위, +Y 위, +Z 정면, +X 캐릭터의 도구 쪽입니다. 원점은 지면 중앙이며 루트 회전과 스케일은 적용한 상태입니다.
- char_male.glb, char_female.glb는 키 약 2.1m입니다. 현재는 분리된 메시 그룹을 회전합니다. 각 그룹의 원점은 해당 관절이고 그룹 안에 자식 메시를 둡니다. 단일 스킨의 본만으로는 호환되지 않습니다. 그룹명과 월드 기준 피벗(x,y,z)은 head (0,1.475,0), body (0,.76,0), leftArm (-.267,.928,0), rightArm (.267,.928,0), leftLeg (-.138,.49,0), rightLeg (.138,.49,0), bag (0,.742,-.292)입니다. tool은 오른팔 피벗 기준 (0,-.407,.035)입니다. 예시는 avatar.mjs입니다.
- shop_tools.glb, bank_plaza.glb는 폭 15m, 깊이 12m, 전면 중앙 출입구 폭 5m입니다. 고정 충돌 영역에 맞춰 카운터는 z=-2.1m, 후면 선반은 z=-4.95m에 둡니다.
- tree_pine.glb, tree_broadleaf.glb는 밑동 원점, 높이 5~7m, 밑동 반지름 약 .48m의 정적 메시입니다. 인스턴스로 배치합니다.


## 전담 직원 슬롯

- 상점 직원은 npc_shop.glb (앞치마·캡), 은행 직원은 npc_bank.glb (정장 조끼·넥타이)입니다. web/public/assets/에 배치하고 다시 빌드합니다.
- 각각 완성된 정적 포즈의 독립 모델이며 +Z 정면, +Y 위, 발바닥 원점, 키 약 2.1m입니다. 시설 중심 기준 (0, 0.66, -3.46)에 배치합니다. 건물 모델에 직원은 포함하지 않습니다.
- 누락 또는 로드 실패 시 기존 SD 캐릭터에 각 복장을 덧붙여 표시합니다.


## v3.2 코어 GLB 팩 (Tripo Studio 생성)

| 파일 | 출처 | 라이선스 |
|---|---|---|
| char_male.glb, char_female.glb, char_female_rigged.glb | Tripo Studio (Tripo Pro) H3.5 생성·리토폴로지·자동리깅 | 프로젝트 원본 |
| shop_tools.glb, bank_plaza.glb | Tripo Studio (Tripo Pro) H3.5 생성·리토폴로지 | 프로젝트 원본 |
| tree_pine.glb, tree_broadleaf.glb | Tripo Studio (Tripo Pro) H3.5 생성·리토폴로지 | 프로젝트 원본 |
| npc_shop.glb, npc_bank.glb | 미제공 시 기존 여성 캐릭터 + 앞치마·모자/조끼·넥타이 오버레이 폴백 | 프로젝트 원본 |

- 내보내기 원본은 키 1.0 기준이며, 로드 시 `web/src/character.ts`·`world.ts`에서 캐릭터 2.1m, 건물 15×12m(상점 4.9m·은행 4.4m 높이), 나무 5.2~7m로 정규화합니다.
- 건물 GLB는 정면 출입구가 모델 -X 방향이라 +90° 회전해 광장(+Z)을 향하게 하고, 받침은 기존 `y=0.22` 슬래브 위에 `Box3`로 정확히 내립니다.
- 텍스처는 모바일 메모리를 위해 로드 시 최대 1024px로 줄입니다(`web/src/assets.ts`).
- 로드 실패 시 기존 절차적 건물·캐릭터·나무 폴백을 그대로 표시합니다.
