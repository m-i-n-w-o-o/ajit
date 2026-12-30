# 아지트 운영자 `/대화형 AI` 2단계 설계서 (v1 · 2026-12-30)

## 1. 기본 원칙
- **대상**: 운영자(`role === 'admin'`) 전용. 일반 유저에게는 명령창/버튼 자체가 노출되지 않으며, 서버에서도 `admin` 권한을 재검증한다.
- **모델**: Google **Gemini 2.5 Flash-Lite** (유료 티어 권장 · 월 1,000회 호출 기준 약 180원, API 키는 서버 전용 비밀 환경변수 `GEMINI_API_KEY`에만 보관).
- **프로젝트 / 키 준비 상태**:
  - Google AI Studio 프로젝트: `ajit-gm-ai` (프로젝트 번호 `1018613383577`)
  - API 키 이름: `ajit-gm-ai-key` (끝자리 `...W9wQ`, **현재 무료 등급** → 실서버 연동 시 Google Cloud 결제 계정 연결로 유료 티어 전환 권장)
  - 보안 보관: Vault `AJIT_GEMINI_API_KEY` (채팅·저장소·클라이언트 번들 노출 절대 금지)

## 2. 처리 흐름 (4단계)
1. 운영자가 채팅 또는 운영자 패널에 자연어 입력:
   예) `"/1번 팸부지에 빨간벽돌 1층건물 만들어줘"`
2. 클라이언트 → 서버 엔드포인트(`/api/gm-ai` 또는 Supabase Edge Function `gm-ai`):
   - 세션/토큰으로 `role === 'admin'` 확인
   - Gemini `function_calling`으로 허용된 함수(JSON) + 인자만 추출
   - **즉시 실행 금지** — 실행 계획(`planId`, 변경 예정 요약, 예상 영향)을 클라이언트에 반환
3. 클라이언트 **실행 전 확인 팝업**:
   - 예: `"1번 부지에 빨간벽돌 1층(3,674장) 생성"` + `[적용]` / `[취소]`
4. `[적용]` 클릭 시 서버 실행:
   - 트랜잭션으로 상태 변경 + **감사 로그 DB 기록**(운영자 ID, 원문 명령, 호출 함수·인자, 변경 전 스냅샷, 시각)
   - 성공 시 **`[되돌리기]`** 버튼 제공(스냅샷 기반 롤백)

## 3. 허용 함수 화이트리스트 (1차)
| 함수명 | 인자 | 동작 |
| --- | --- | --- |
| `buildHouse` | `plot: 1..50, brick: "red"\|"yellow"\|"blue"\|"marble"\|"glass"\|"crystal", floors: 1..5` | 지정 부지에 해당 재질·층수 건물 생성 |
| `clearPlot` | `plot: 1..50` | 지정 부지 건물 철거(기존 벽돌 창고 반환 옵션) |
| `grantMoney` | `userId: string, amount: number` | 유저 원화 지급/차감 |
| `grantItem` | `userId: string, itemId: string, qty: number` | 유저 아이템 지급(운영자 전용 포함) |
| `setItemDistribution` | `itemId: string, flags: {shop, mining, luckyBox, admin, event}` | `#174` 도감 체크박스 상태 변경 |
| `closeAuction` | `dryRun?: boolean` | 월간 부지 경매 즉시 마감/정산 |
| `sendNotice` | `title: string, body: string, durationHours?: number` | 채널/전체 공지 발송 |

## 4. 안전 규칙
- 허용 목록 밖의 SQL·코드 실행·임의 파일 수정 금지.
- 금액(`grantMoney`)·대량 지급(`grantItem`) 등 위험 인자는 상한선 가드 적용 + 팝업에 빨간 경고 배지 표시.
- 클라이언트 번들에는 API 키·시스템 프롬프트·`admin` 우회 코드 절대 포함 금지.
- 프리뷰(서버 연동 전) 단계에서는 **UI/팝업/함수 호출 스텁 + 감사 로그 구조**만 먼저 구현하고, 실서버 오픈 시 Edge Function에 Vault `AJIT_GEMINI_API_KEY`를 주입한다.
