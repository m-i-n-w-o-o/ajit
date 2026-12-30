# 아지트 온라인 베타

빈 프로젝트를 대상으로 한다. 기존 실데이터가 있는 환경에서는 별도의 이관 검토가 필요하다. 이전 단계의 호환되지 않는 스키마는 legacy에 보관한다. `supabase/legacy/*`와 `docs/design/ajit-prod-schema-v1.sql` 초안은 실행 금지다.

1. 빈 프로젝트 SQL Editor에서 migrations 안의 세 파일을 아래 순서대로 이어 붙여 한 번 실행한다. 전체를 한 트랜잭션으로 적용해 중간 오류 시 모두 롤백한다. 개별 실행 시에도 순서를 지킨다. 첫 두 단계에서는 서비스 접속을 열지 않는다.
   1. `20261230000000_beta.sql` 계정, 소지품, 가입 장비, 마켓, 상자·제작, 레이스 및 지급 이력을 만든다.
   2. `20261230000001_services.sql` 닉네임 직접 수정 권한을 회수하고 상점 플래그, 정산, 은행, AI와 운영자 기능을 설정한다.
   3. `20261230000002_membership.sql` 팸 소속·탈퇴 대기, 권한 확인과 준비 검사를 적용한다.
2. Auth 이메일 인증과 공급자별 OAuth 콜백 및 실제 미리보기 URL과 복구 경로를 허용한다. 네이버는 별도 공급자 연결 전까지 준비 중으로 표시한다. 지정 Google 계정은 검증된 이메일과 Google identity가 일치해야 신규 등록 시 운영자가 된다.
3. Edge Functions에만 AJIT_GEMINI_API_KEY를 주입한다. gm-ai와 user-ai를 각각 배포한다. 두 핸들러 모두 사용자 JWT를 Auth로 검증한다. 사용자 안내는 정해진 답변만 표시한다. 분류 모델 호출은 1인 하루 40회, 1.5초 간격, 전체 월 10,000회로 제한한다. 금액 예산은 모델 공급자에서도 제한한다.
4. beta_ready 호출이 실패하거나 false이면 별도의 로컬 미리보기를 제공한다. 공개 프로젝트 URL과 게시용 키는 web/src/online.ts에 있다. 실제 계정 두 개로 가입, 재로그인, 권한 분리, 채팅·거래·탑승, 은행 및 프로필 복원을 점검한다.

## 설치 확인

기존 15개 테이블과 지급 이력 1개를 합쳐 16개다. 공개 스키마에 별도 확장을 설치했다면 수량에 차이가 날 수 있다.

```sql
select public.beta_ready(); -- ① false, ①② false, ①②③ true
select count(*), count(*) filter(where rowsecurity) from pg_tables where schemaname='public'; -- 16, 16
select count(*) from pg_policies where schemaname='public'; -- 11
select count(*) from pg_proc where pronamespace='public'::regnamespace
  and has_function_privilege('authenticated',oid,'EXECUTE'); -- 17 이상
select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'; -- 6
```

## 검증 범위

- 저장소 루트에서 `npm install --prefix supabase/tests --no-save --package-lock=false @electric-sql/pglite@0.6.4` 후 Node 24로 `node supabase/tests/beta.mjs`를 실행한다. 인증 계정과 역할은 메모리 DB 대역이다. 병렬 요청은 단일 연결에서 직렬 처리되므로 실제 다중 세션 경합 검증은 별도로 필요하다.
- 주행 중 세션 UUID와 순서·시간 검사를 통과한 네 구간을 기록한다. 동승 계정은 첫 구간 전에 직접 확인을 시작하고 2초 안에 갱신해야 한다. 브로드캐스트에 담긴 동승 여부만으로는 보상을 지급하지 않는다. 서버는 경로 물리를 재시뮬레이션하지 않는다.
- 제작 RPC는 서쪽 상점 외벽·점원 반경 7m를 검사한다. 좌표는 클라이언트가 제출하므로 독립적인 위치 증명은 제공하지 않는다.
- 월간 부지 정산은 다음 달 첫 거래 조회 또는 접속 중 주기적 갱신 때 실행한다. 운영자 강제 정산은 이미 발생한 환불·권리 이전 때문에 되돌리기를 제공하지 않는다. 일반 운영 작업은 5분 내 후속 변경이 없을 때 취소할 수 있다.
