# 아지트 온라인 베타

빈 프로젝트를 대상으로 한다. 기존 실데이터가 있는 환경에서는 별도의 이관 검토가 필요하다. 이전 단계의 호환되지 않는 스키마는 legacy에 보관한다. `supabase/legacy/*`와 `docs/design/ajit-prod-schema-v1.sql` 초안은 실행 금지다.

1. 빈 프로젝트 SQL Editor에서 migrations 안의 여섯 파일을 아래 순서대로 이어 붙여 한 번 실행한다. 전체를 한 트랜잭션으로 적용해 중간 오류 시 모두 롤백한다. 개별 실행 시에도 순서를 지킨다. 첫 두 단계에서는 서비스 접속을 열지 않는다.
   1. `20261230000000_beta.sql` 계정, 소지품, 가입 장비, 마켓, 상자·제작, 레이스 및 지급 이력을 만든다.
   2. `20261230000001_services.sql` 닉네임 직접 수정 권한을 회수하고 상점 플래그, 정산, 은행, AI와 운영자 기능을 설정한다.
   3. `20261230000002_membership.sql` 팸 소속·탈퇴 대기, 권한 확인과 준비 검사를 적용한다.
   4. `20261230000003_compatibility.sql` 로그인 후 읽기 전용으로 검사하는 `ajit_capabilities()`를 추가한다.
   5. `20261230000004_commerce.sql` 운영자 구매, 우편, 구매 희망과 3시간 경매를 적용한다.
   6. `20261230000005_license.sql` 유효 면허 판정, 서버 로프 구매·소모 및 계약 241을 적용한다.
2. Auth 이메일 인증과 공급자별 OAuth 콜백 및 실제 미리보기 URL과 복구 경로를 허용한다. 네이버는 별도 공급자 연결 전까지 준비 중으로 표시한다. 지정 Google 계정은 검증된 이메일과 Google identity가 일치해야 신규 등록 시 운영자가 된다.
3. Edge Functions에만 AJIT_GEMINI_API_KEY를 주입한다. gm-ai와 user-ai를 각각 배포한다. 두 핸들러 모두 사용자 JWT를 Auth로 검증한다. 사용자 안내는 정해진 답변만 표시한다. 분류 모델 호출은 1인 하루 40회, 1.5초 간격, 전체 월 10,000회로 제한한다. 금액 예산은 모델 공급자에서도 제한한다.
4. 기능 검사에서 profile을 사용할 수 없고 기존 계정 연결도 불가능하면 별도의 로컬 미리보기를 제공한다. 공개 프로젝트 URL과 게시용 키는 web/src/online.ts에 있다. 실제 계정 두 개로 가입, 재로그인, 권한 분리, 채팅·거래·탑승, 은행 및 프로필 복원을 점검한다.

## 설치 확인

⑤ 적용 후 구매 희망과 우편을 포함해 18개다. 공개 스키마에 별도 확장을 설치했다면 수량에 차이가 날 수 있다.

```sql
select public.beta_ready(); -- 이전 클라이언트용. 신규 기능의 준비 상태를 보장하지 않는다.
select public.ajit_capabilities(); -- ④ 이후 authenticated 계정으로 실행한다.
select count(*), count(*) filter(where rowsecurity) from pg_tables where schemaname='public'; -- 18, 18
select count(*) from pg_policies where schemaname='public'; -- 13
select count(*) from pg_proc where pronamespace='public'::regnamespace
  and has_function_privilege('authenticated',oid,'EXECUTE'); -- 17 이상
select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'; -- 6
```

## 검증 범위

- 저장소 루트에서 `npm ci --prefix supabase` 후 Node 24로 `node supabase/tests/beta.mjs`를 실행한다. 인증 계정과 역할은 메모리 DB 대역이다. 병렬 요청은 단일 연결에서 직렬 처리되므로 실제 다중 세션 경합 검증은 별도로 필요하다.
- 주행 중 세션 UUID와 순서·시간 검사를 통과한 네 구간을 기록한다. 동승 계정은 첫 구간 전에 직접 확인을 시작하고 2초 안에 갱신해야 한다. 브로드캐스트에 담긴 동승 여부만으로는 보상을 지급하지 않는다. 서버는 경로 물리를 재시뮬레이션하지 않는다.
- 제작 RPC는 서쪽 상점 외벽·점원 반경 7m를 검사한다. 좌표는 클라이언트가 제출하므로 독립적인 위치 증명은 제공하지 않는다.
- 월간 부지 정산은 다음 달 첫 거래 조회 또는 접속 중 주기적 갱신 때 실행한다. 운영자 강제 정산은 이미 발생한 환불·권리 이전 때문에 되돌리기를 제공하지 않는다. 일반 운영 작업은 5분 내 후속 변경이 없을 때 취소할 수 있다.

## 배포 전 호환성 검사

Node 24, 전체 Git 이력(39d5b36 포함)과 로컬 메모리 PostgreSQL을 사용한다. 운영 키나 네트워크 DB가 필요 없다.

```sh
npm ci --prefix supabase
npm ci --prefix web
npm run verify:release --prefix web
```

- 일반 웹 및 네이티브 빌드의 prebuild가 migration-lock.json의 파일 목록·SHA-256과 앱의 계약 버전을 대조한다. 배포된 SQL은 그대로 두고 새 SQL을 추가한다. 계약을 변경할 때는 최신 검사 함수를 새 이관 파일에 포함하고 신규 해시만 추가한다.
- verify:release는 구버전에서의 이관·강제 실패 복구, 새 설치·부분 적용, 기능별 권한, 통합 회귀, 웹 빌드 순서로 검사한다. 하나라도 실패하면 배포를 중단한다. 이 결과는 로컬에서 실행한 SQL에 한정된다.
- 앱은 로그인과 화면 복귀 시 protocol 1, contract_version 241을 비교한다. 236의 기존 기능은 유지하며 220에서는 commerce와 adminShop을 허용하지 않는다. schema_version 241은 전체 일치 시에만 반환한다. 부분 적용이면 null이며 각 기능의 명시적인 true만 사용한다. beta_ready가 false라도 유효한 기능 보고서가 우선한다.
- 검사 RPC가 없거나 버전을 해석할 수 없을 때 beta_ready가 true이면 기존 9개 기능 그룹만 허용한다. 신규 캐릭터 생성·장비 변경·닉네임 변경·팸 개설·공식 레이스·상자 교환·개봉·S급 제작·운영자 작업은 확인 전 차단한다. 정상 기능도 증거가 없으면 제한될 수 있다. 로컬 체험은 별도다. 클라이언트 차단은 서버 권한 정책을 대체하지 않는다.
- 이관은 자동 실행하지 않는다. 승인 후 별도 복제본에서 먼저 검증한다. 진단 SQL ④만으로도 구버전에서 기능별 확인이 가능하다. 기존 ①~③을 재실행하지 않는다. upgrades/39d5b36-to-1a61379.sql은 정확한 이전 기준에서만 검토할 증분 SQL이다. 다른 버전이나 부분 적용은 별도 차이 분석이 필요하다.
- 증분 SQL은 쓰기 중지와 백업 후 검토한다. 진행 중 레이스나 예상 밖 함수가 있으면 거부한다. 회원·재산 등 12개 테이블의 기존 행을 동일 트랜잭션에서 양방향 EXCEPT ALL로 비교한다. 새로 추가된 레이스 열은 제외한다. 불일치하면 COMMIT 전에 중단한다. 직접 실행 시 오류 후 ROLLBACK한다. 실제 배포에는 PostgREST 캐시와 실계정 권한 검증이 별도로 필요하다.

### 236 배포 전 확인

운영 적용은 별도 승인 대상이다. 기존 220 전체 일치 환경은 백업과 복제본 테스트 후 ⑤만 검토한다. 기존 경매는 원래 마감 시각을 유지하며 새 경매부터 3시간이다. 기존 앱은 새 경매 쓰기 형식을 지원하지 않으므로 배포 순서와 이전 클라이언트의 차단 안내를 점검한다. ⑤ 적용 전에는 새 앱에서 무료 구매와 우편 거래를 열지 않는다.

1. 격리 환경에서 `web`의 `npm run verify:release`와 루트의 `deno check --no-lock --node-modules-dir=none supabase/functions/gm-ai/index.ts supabase/functions/user-ai/index.ts`를 실행한다.
2. 대상 프로젝트를 확인하고 Functions의 기본 환경 변수 `SUPABASE_URL`, `SUPABASE_ANON_KEY`와 별도 보안 저장소에서 주입하는 `AJIT_GEMINI_API_KEY`의 등록 여부를 확인한다. 값은 출력하지 않는다. 클라이언트와 함수 모두 service role 키가 필요 없다.
3. 승인된 대상에만 `supabase functions deploy gm-ai --project-ref <승인된 프로젝트>`, `supabase functions deploy user-ai --project-ref <승인된 프로젝트>`를 각각 실행한다. 사용자 인증을 끄지 않는다.
4. 합성 계정으로 무인증 401, 일반 사용자의 GM 접근 403, 지원 외 계획 422와 정상 계획 미리보기를 검사한다. 적용 전후에 my_profile, 감사 기록, 재시도 차단을 점검한다. user-ai는 허용된 안내 주제와 일일 제한을 확인한다. 404는 함수 주소와 배포 이력, 503은 모델 설정과 가용성을 확인한다.
5. 권한이 다른 계정으로 ajit_capabilities, 본인 우편 조회, 일반 구매·운영자 무료 구매 및 정산을 확인한다. 온라인 클라이언트의 주기적 refresh가 정산을 요청한다. 접속자가 없어도 정시 발송이 필요하면 운영 승인 전에 별도 서버 스케줄러를 설계한다.


### 241 배포 준비

- 운영 프로젝트 변경 전 백업, 복제본 검증, 별도 승인이 필요하다. 236 일치 환경에는 ⑥만 추가한다. 기존 220 환경은 ⑤부터 순서대로 검토한다. `drafts/plot-merges.sql`은 자동 이관에서 제외한 별도 설계다.
- `my_profile`의 면허는 실제 합격 또는 현재 운영자 역할로 계산한다. 역할 회수 시 실제 합격 이력만 남는다. 일반 응시자의 시험용 대여는 유지한다. 묘기장에는 면허 외에 보유 기종과 접수비도 필요하다.
- 로프는 서버 소지품 `s:rope`로 결제·소모한다. 236 이전 클라이언트의 로컬 소지 수량은 신뢰하지 않고 자동 이관하지 않는다. 새 서버 적용 전 온라인 로프 주문은 실패할 수 있다. ⑥ 적용 후 실제 환경의 역할별로 잔액, 로프 소모, 재접속, 묘기장 입장과 권한 회수를 확인한다.
- 합병 초안은 두 임대권 정책과 건축 쓰기 RPC 도입 전 배포할 수 없다. 경매 소유자가 바뀌거나 건물을 지우면 연결을 삭제한다. 기존 plot JSON에 도로 셀을 섞는 요청을 차단한다. 인증 사용자 직접 쓰기 권한은 없다.
