# PR 3 서버 통합 로컬 검증

기준 커밋 `580b2dd`에서 시작했다. 검증 대상은 [⑦ 이관 SQL](../../../supabase/migrations/20270101000000_open_beta.sql), 네이버 UserInfo와 웹·iOS 어댑터, AI 공통 HTTP 처리, 팸 가입 대기와 면허 동기화다. [운영자 적용 순서와 합성 계정 점검표](../../../supabase/README.md#확장⑦-배포-준비)는 별도 문서에 있다.

## 재현

저장소 루트에서 Node 24.22.3, PGlite 0.6.4, Deno 2.9.10을 사용했다. 웹 의존성과 Deno npm 모듈은 로컬 캐시를 사용했다. 과거 이관 검사는 Git 객체 `39d5b36`을 읽는다.

```sh
npm ci --prefix supabase --offline --no-audit
node supabase/tests/beta.mjs
node supabase/tests/upgrade.mjs
node supabase/tests/draft241.mjs
deno check --no-lock --node-modules-dir=none supabase/functions/gm-ai/index.ts supabase/functions/user-ai/index.ts supabase/functions/naver-auth/index.ts
(cd web && node --test tests/*.test.mjs && npm run build)
(cd web && npm run verify:release)
git diff --check
```

`verify:release`는 이관 해시 검사부터 upgrade, draft241, beta, 전체 웹 테스트, 프로덕션 빌드까지 차례로 실행한다. 위 SQL 검증은 각 프로세스의 일회성 메모리 DB에서만 수행한다. 브라우저 OAuth·네이버·AI는 외부 HTTP 없이 테스트 대역으로 확인했다.

## 검사 내용

| 대상 | 확인 결과 |
|---|---|
| DB 설치 | public 테이블 23, RLS 23, 정책 13, authenticated 실행 함수 31, Realtime 6. 이전 6개 파일과 이관 해시 보존 |
| 호환성 | 전체 일치 241, 25개 true. 구버전 호환과 15개 결손 사례에서 선택 키 5개 false, schema_version null, 기본 기능별 판정 유지 |
| 가방 | 30칸 제한, 기존 스택·첫 티켓, 3만·8만·18만원 순차 과금, 재시도·직접 변경 차단. 합성 상품 두 개로 지급 중복 차단 및 120칸 확인. 실제 제품 행 0 |
| 우편·현금 | 가방이 찼을 때 신규 묶음만 보류, 현금과 기존 묶음 수령 가능. 입금·출금·금액 범위·중복·잔액·조회 검증. 21건에서 최신 20건 내림차순 확인 |
| 상점 | 도구 21종 슬롯 2와 가격 8천·4만8천·18만원 검증. 일반 계정 구매 차감·중복 거부, 소유 도구 장착, 미소유 장착과 일반 계정 기본 곡괭이 구매 거부 |
| 팸 | 5만·10만·20만원과 관리자 무료, 간판 등급, 입찰·점유·사칭·중복·소속·12시간 제한. 자유 가입과 신청 중복 방지, 팸장만 승인·거절 |
| 면허·묘기 | 이전 합격일 중 최솟값 이관, 재응시 시 보존, 이력 없는 관리자 시각 null. 74.9초 합격·75초 탈락, 59.9초 묘기 통과·60초 탈락. 오류 접촉 수·3회 탈락·구버전 생략 처리, 대여·소유·동승과 1시간 보상 제한, 관리자 무료 접수 잔액 불변 |
| 인증·AI | 네이버 키 조합과 오프라인, 클레임 허용 목록, 이메일 미합성, 정상 GET과 401·405·502 응답, 웹 리다이렉트 및 iOS PKCE 대역. 공통 CORS, JSON 400, 인증 401, 권한 403, 크기 413, 미지원 422, 키 누락 503. 세 함수 Deno 타입 검사 통과 |

은행 원장 부하 테스트에서 같은 시각에 두 건이 기록되면 순서가 바뀌는 현상을 발견했다. 프로필 잠금 아래 계정별 기록 시각이 최소 1마이크로초씩 증가하게 수정했다. 면허와 묘기 시간은 앱의 종료 조건과 지시문의 경계 테스트에 맞춰 제한에 도달한 시점부터 거부한다. 면허 이력 테이블 자체는 75,000ms까지 허용한다.

## 범위와 운영 인계

- 기존 클라이언트의 7인자 레이스 호출은 기본값으로 허용한다. 새 클라이언트가 보내는 `hits`는 ⑥ 서버에 없는 인자이므로 ⑦ 이관과 PostgREST 스키마 갱신을 먼저 확인한다. 서버가 접촉을 물리 재현하지는 않는다.
- 팸장 승인·거절 RPC와 대기 목록을 제공한다. 온라인 팸장 심사 화면, StoreKit 상품 지급 활성화는 범위 밖이다.
- 운영 DB 접속·이관, 함수 배포, 키 주입, 실제 OAuth·모델 호출과 실기기 검증을 수행하지 않았다. 피클이 백업과 리허설, ⑦ 적용, AI 두 함수와 네이버 프록시 배포, Auth 공급자 설정, 실제 복귀·재로그인과 합성 계정 점검을 진행해야 한다. TestFlight·Actions·Pages 실행은 제외했다.

## 메모리 DB의 ajit_capabilities() 전체 응답

```json
{
  "complete": true,
  "features": {
    "gm": true,
    "bank": true,
    "chat": true,
    "face": true,
    "open": true,
    "race": true,
    "skin": true,
    "craft": true,
    "equip": true,
    "guide": true,
    "market": true,
    "player": true,
    "rename": true,
    "profile": true,
    "cashBank": true,
    "commerce": true,
    "raceFree": true,
    "register": true,
    "workshop": true,
    "adminShop": true,
    "bagExpand": true,
    "toolTiers": true,
    "membership": true,
    "createFamily": true,
    "familyCharter": true
  },
  "protocol": 1,
  "schema_version": 241,
  "contract_version": 241
}
```


## 최종 로그 발췌

`npm run verify:release` 종료 코드 0. 웹 테스트 115개 통과, 실패·건너뜀 0개. Vite가 500kB 초과 청크 경고를 출력했다. 이관 파일 SHA-256은 `95d25e7a78217643757972b6498ddee4521eaa1c9b128b328a9767061c51c44f`다.

```text
Check supabase/functions/gm-ai/index.ts
Check supabase/functions/user-ai/index.ts
Check supabase/functions/naver-auth/index.ts
PASS: active session, forced asset loss, repeat refused, data identical
220 → 241 rehearsal: catalog preservation, guards, free admin purchase, user denials and rollback passed
PASS: current contract, anon denied, 15 partial schemas
PASS ⑦ bag limits, tickets, deposits and verified grants
PASS ⑦ cash journal, balances, idempotency and safe integers
PASS ⑦ tool prices and purchase restrictions
PASS ⑦ charter fee 50000
PASS ⑦ charter fee 100000
PASS ⑦ charter fee 200000
PASS ⑦ manual join, leader-only decisions and free admin charter
PASS ⑦ race time boundaries, contacts, first licence and free entry
RLS tables 23
Tables 23
Policies 13
Authenticated functions 31
Realtime 6
ℹ tests 115
ℹ suites 0
ℹ pass 115
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 31178.499409
✓ built in 8.27s
```
