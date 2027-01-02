# 2026-12-30 개발 기록

- supabase/migrations/20261230120000_game.sql을 로컬과 클라우드에 적용했다. 7개 테이블 RLS를 확인했다. 운영 DB에 테스트 행을 넣지 않았다.
- supabase/tests/game.sql은 로컬 전용 트랜잭션으로 계정 간 격리, 쓰기 차단, 정답 보호, 재전송과 중복 지급 차단, 예측 수정과 마감을 검사하고 롤백한다.
- lib/supabase, lib/auth-return.ts, app/auth, app/page.tsx에 클라이언트와 로그인 경로를 추가했다. 서버 세션 클라이언트는 쿠키 쓰기가 가능한 Route Handler에서 사용한다.
- lint, typecheck, build, Vitest 8건, Playwright 4건 통과. 취소 콜백에서 연습 세션 보존을 확인했다.
- 다음 단계는 Google 웹 OAuth 클라이언트 생성과 Supabase 등록이다. Google 리디렉션 URI는 Supabase Auth의 /auth/v1/callback, Supabase 허용 주소는 앱의 /auth/callback 경로다. 연결 후 GOOGLE_AUTH_ENABLED=true로 설정하고 다시 빌드한다.
- 실제 로그인 성공, 사용자 표시, 세션 갱신과 닉네임 등록은 미검증 또는 미구현이다. 점수 상한과 일괄 정산 트랜잭션, 공동 순위는 후속 게임 로직에서 구현한다.

## Google OAuth 로컬 연동 검증

- Supabase Google 제공자를 활성화하고 http://localhost:3000/auth/callback 을 허용했다. 로컬 .env.local의 GOOGLE_AUTH_ENABLED=true 설정으로 빌드했다.
- app/account.tsx와 app/page.tsx에 로그인 상태 표시와 현재 세션 로그아웃을 연결했다. 화면의 상태는 표시용이며 공식 참여 권한은 서버에서 검증해야 한다.
- lint, typecheck, build, Vitest 8건, Playwright 4건 통과. 학교 Google 계정으로 실제 콜백과 새로고침 후 로그인 유지를 확인했다. 로그아웃 후 새로고침에서 비회원 상태를 확인했고 원격 Auth 세션은 0개였다.
- 다음 단계는 닉네임 등록과 서버 인증 검사다. 장시간 세션 갱신, 만료 후 복귀, 배포 도메인과 일반 외부 사용자 로그인은 별도 검증이 필요하다.

## 닉네임 등록 및 서버 인증

- app/account.tsx와 app/api/me/profile/route.ts에서 본인 닉네임 조회와 최초 등록을 연결했다. 앞뒤 공백 제거와 NFC 정규화 후 1~24자로 제한한다. 대소문자는 구분한다. 동일 계정의 같은 이름 재요청은 성공 처리하며 변경은 지원하지 않는다.
- lib/player.ts에서 Supabase getUser와 Google 인증 정보를 확인한다. 공식전 API에서는 requirePlayer로 닉네임까지 확인한 뒤 서버가 반환한 ID를 사용한다.
- tests/profile.test.ts 포함 Vitest 13건, e2e/profile.spec.ts 포함 모바일·데스크톱 8건, lint, typecheck, build 통과. 로그인 상태의 폼은 모의 응답으로, 비로그인 거절은 실제 Route Handler로 확인했다. supabase/tests/profile.sql에서 로컬 DB 고유 제약과 권한을 확인하고 롤백했다.
- 실제 계정의 닉네임은 지정하지 않았다. 다음 검증은 Google 로그인 후 사용자가 정한 공개 이름의 저장과 재조회다. 이후 공식전 제출 경로에 requirePlayer를 적용한다.

## 2026-12-30 작업 종료 및 다음 시작점

- 사용자가 실제 닉네임 등록을 완료했다. 원격 DB 읽기 전용 조회에서 Google 인증과 연결된 닉네임 보유 프로필 1건을 확인했다. 실명, 이메일, 닉네임, 비밀값은 기록하지 않았다. 등록 후 새로고침 시 화면 표시는 실제 계정에서 별도 확인하지 않았다.
- GitHub main에는 bd9c730까지 반영했다. 닉네임 및 서버 인증 구현 948fb10과 이 인계 기록은 로컬에 커밋했다.
- 다음 작업은 GenRank_SPEC.md 3.2절과 6절을 기준으로 GenRank API v2의 실제 한국 전국 지수 응답을 확인하는 것이다. 질문과 대상 ID, 서비스별 추천 순서, 측정 주, 결측 처리부터 확인하고 로컬 DB에서 스냅샷 수집과 M1 집계 테스트를 진행한다. 아직 수집·채점·자동 정산은 구현하지 않았다.
- 공식전 API 구현 시 requirePlayer를 사용한다. 운영 배포 전 OAuth 복귀 주소와 외부 사용자 로그인, 세션 만료를 검증한다.

## GenRank API 수집과 M1 채점

- lib/genrank/api.ts에서 한국 전국 지수의 활성 질문과 지정 주 결과를 조회한다. 서비스별 정상 응답 중 role=answer인 대상만 추출하고 빈 배열과 누락을 구분한다. 일시적 장애는 최대 3회 요청한다.
- scripts/sync.ts는 로컬 Docker의 supabase_db_GenRankProject에만 저장한다. Docker Desktop 및 로컬 DB를 실행하고 .env.local에 GenRank 키를 설정한 상태에서 아래 명령을 사용한다.

```powershell
npm.cmd run sync:local -- products-food-coffee coffee-brands-ko 2026-12-27
```

- 기준 주와 7일 전을 조회한다. 인수를 모두 생략하면 같은 질문의 한국 시간 이번 일요일 시작 주를 쓴다. 유효 캐시를 우선하고 마지막에 --refresh를 붙이면 다시 조회한다. 동일 응답은 중복 저장하지 않는다. 누락된 서비스가 있으면 pending으로 보관한다.
- 12/20(7.2), 12/27(7.3) 모두 6개 서비스 응답을 저장했다. 재조회 시 두 건 모두 캐시 적중, 강제 갱신 후에도 각 1행이다. 독립 SQL 집계와 M1의 상위 네 후보 수가 각각 4·4·4·3, 4·3·3·3으로 일치했다.
- lib/genrank/m1.ts와 tests/genrank.test.ts에서 서비스별 중복 제거, 후보 동결, 주차 검증, 공동 적중과 무효, 보기 섞기, 제출 전 응답 분리를 검사했다. 전체 Vitest 20건, 기존 Playwright 8건, lint, typecheck, build 통과.
- 다음은 명세 4단계의 360px 비회원 퀴즈와 과거 체험이다. 현재 데이터와 채점 모듈은 화면에 연결되지 않았다. 서버에서 보기 순서를 세션에 저장하고 제출 후에만 출처·서비스별 근거·전주 차이를 반환한다. 운영 DB 동기화와 점수 지급은 별도 작업이다.

## 4단계 비회원 게임 화면

- 기존 세 커밋은 e9e4761까지 GitHub main에 반영했다. 이번 작업은 로컬용이다. 화면 이름은 픽로그(가칭)다.
- app/page.tsx, categories, quiz, results, replay, actions.ts와 lib/practice.ts에 실제 스냅샷 기반 연습 흐름을 구현했다. 서버에서 후보 순서와 답을 저장하고 최초 제출 후에만 결과를 보여준다. 별도 practice_runs 테이블에 24시간 보관하며 만료 후 다음 시작 시 정리한다.
- 로컬 Docker의 supabase_db_GenRankProject(127.0.0.1:54322)를 사용한다. 신규 환경은 로컬 마이그레이션 적용 후 .env.local의 PRACTICE_DB_PASSWORD에 로컬 DB 비밀번호를 설정한다. 운영용 비밀번호를 사용하지 않는다. Vercel에는 현재 연결하지 않는다.
- 재현 데이터는 아래 명령으로 준비한다. 12/27 한국 주간 데이터에서 커피·PC 게임·스마트폰은 단일 정답, 음악 두 문항은 동률로 과거 체험에서만 제공한다.

```powershell
npm.cmd run sync:local -- products-food-coffee coffee-brands-ko 2026-12-27
npm.cmd run sync:local -- products-food-coffee coffee-brands-ko 2026-12-13
npm.cmd run sync:local -- content-gaming-pc gaming-pc-best-general-2 2026-12-27
npm.cmd run sync:local -- products-electronics-phones electronics-phones-best-general-2 2026-12-27
npm.cmd run sync:local -- software-entertainment-musicstreaming music-streaming-apps-ko 2026-12-27
npm.cmd run sync:local -- software-entertainment-musicstreaming entertainment-musicstreaming-best-general-3 2026-12-27
```

- lint, typecheck, build, 단위 20건, Playwright 12건 통과. 360px와 1280px에서 두 분야 선택, 보기 순서 복원, 제출과 결과 격리, 다음 문제, 과거 체험을 확인했다. 자동 검사는 e2e/practice.spec.ts 참고.
- 다음은 5단계 공식전 분리와 예측 저장이다. 연습에서 이미 본 문항은 공식 득점에서 제외해야 한다. 클라우드용 조회 경로와 운영 데이터 수집, 배포는 남아 있다.

## 5단계 공식전과 다음 주 예측

- 기존 4단계와 해설 수정은 GitHub main 64c75c2까지 반영했다. 신규 공식전은 로컬 개발용이다.
- /official, /predict, /me/predictions에서 로그인과 닉네임을 확인한다. 서버는 클라우드 Supabase로 인증하고 최초 제출 때 검증된 UUID와 닉네임만 로컬 Supabase의 참조 행으로 저장한다. 로그인 자격 증명을 복사하지 않는다. 답안과 점수는 로컬 전용이다.
- app/api/rounds, app/api/items, lib/official에 조회와 제출 처리를 구현했다. 계정 및 문항별 잠금, 요청 ID, 수정 버전, DB 접수 시각을 사용한다. 퀴즈와 원장 기록은 원자적으로 저장한다. 연습에서 공식 문항을 숨기고, 동일 세션에서 이미 본 결과는 득점을 막는다.
- 로컬 db push 이후 4단계 수집에 더해 아래 자료로 2026-12-27 기준 회차를 열었다. 회차 생성은 한국 시간 현재 주를 사용한다. 다음 주에는 새 자료를 먼저 수집한다.

```powershell
npm.cmd run sync:local -- products-food-coffee food-coffee-best-decaf-coffee 2026-12-27
npm.cmd run sync:local -- content-gaming-pc gaming-pc-best-general-5 2026-12-27
npm.cmd run sync:local -- products-electronics-phones electronics-phones-best-general-3 2026-12-27
npm.cmd run sync:local -- content-gaming-pc gaming-pc-best-general-2 2026-12-13
npm.cmd run sync:local -- products-electronics-phones electronics-phones-best-general-2 2026-12-13
npm.cmd run rounds:local
npm.cmd run test:official
```

- 기준 주 퀴즈 3개와 2027-01-03 대상 예측 3개를 생성했다. 재실행 시 동결 회차를 유지한다. 같은 후보로 최근 4주 중 3회 이상 관측되고 단독 선두가 바뀐 항목을 예측에 사용했다. 현지 1월 3일 00시 마감이다.
- lint, typecheck, build, 단위 22건, Playwright 16건, SQL 권한 검사와 공식전 트랜잭션 검증 통과. 게스트는 실제 API를 검증했다. 로그인 후 브라우저 검사는 요청을 테스트 계정의 로컬 트랜잭션에 연결하고 롤백했다. 실제 Google 계정으로 공식 답안을 제출하지 않았다.
- 다음 단계는 주간 자동 수집과 예측 정산 및 공동 순위다. 현재 예측은 즉시 지급되지 않는다. 운영용 데이터 경로와 마이그레이션, 실계정 제출, 장기 세션 및 배포는 별도 검증한다.

## 6단계 주간 수집, 예측 정산과 랭킹

- 로컬 DB에 20261231130000_weekly.sql 적용. 주별 작업 재개와 스냅샷 재사용, 마감 48시간 이내 자료로 정산, 무효 처리, 원장 중복 방지 및 결과 주별 종합·퀴즈·예측 공동 순위를 구현했다.
- 12월 13일과 20일 자료로 중단 및 재실행, 미수집과 49시간 후 수집을 검증했다. 테스트 순위는 1·1·3위로 동일했다. lint, typecheck, build, 단위 테스트, 공식전·주간 DB 검사와 Playwright 18건 통과.
- 로컬 인증 요청 성공. 기존 답안 6건, 원장 1건 유지. 2027-01-03 예측은 아직 마감 전이다. 운영 DB와 예약 작업은 미적용이며 배포 후 README 절차에 따라 검증한다. 다음 단계는 유사도 기능이다.

## 6단계 이후 중간 저장

- 6단계 구현은 92d7230, 과거 회차 풀이 완료 표시는 7b22379에 저장했다. 로컬 DB에 20261231150000_replay.sql을 적용했다.
- /replay에서 로그인한 계정별로 같은 주차·카테고리의 모든 문제를 제출하면 정오와 관계없이 완료 표시를 한다. 임시 세션이 만료돼도 기록은 유지된다. 계정 정보가 없던 기존 풀이와 게스트 기록은 소급하지 않는다.
- lint, typecheck, build, Playwright 18건 통과. DB 트랜잭션에서 2문제 중 1개 제출 시 미완료, 전체 제출 후 임시 기록 삭제 시 완료 유지 확인. 실제 로그인 계정의 체크 표시와 재로그인 후 유지는 별도 확인이 필요하다.
- 다음 작업은 7단계 AI 유사도 기능이다. 운영 DB 마이그레이션과 Cron 활성화는 배포 검증 후 진행한다.

## 7단계 나와 닮은 AI

- /me/similarity 및 GET /api/me/similarity 구현. 로그인 계정의 최근 12주를 기본으로 4·8·12주, 분야와 모드별 조회를 지원한다. 결과 주 기준으로 가장 최근 유효 답안의 서비스 그룹을 사용한다.
- 공식 퀴즈, 정산된 예측의 최종 선택, 로그인 후 시작하고 제출한 이번 주 분야별 퀴즈의 최초 선택을 집계한다. 통합은 질문과 결과 주별 최초 유효 답안만 센다. 과거 체험·비회원 답안은 포함하지 않는다. 기존 분야별 연습에는 사용자 정보가 없어 소급하지 않는다.
- 10건부터 공동 최고 표시. 보기 내 첫 추천 동률, 순서 누락, 추천 없음, 전원 동일 추천 등 제외 사유와 AI별 최근 일치·불일치 사례, 원문과 같은 분야 링크를 제공한다.
- 로컬에 20261231160000_similarity.sql 적용. practice_runs의 replay_user를 player_id로 변경하므로 운영 시 서버 코드와 함께 적용한다. 운영 배포와 GitHub 푸시는 대기 중이다.
- 단위 26건(T11~13 포함), Playwright 22건, lint, typecheck, build 통과. 로컬 DB에서 공식 퀴즈 3건 중 2건 비교 가능, 1건 보기 내 추천 없음 확인. 임시 트랜잭션에서 최초 선택 보존과 과거 회차·원장 분리 확인. 로그인 리포트 UI는 모의 API로 검증해 실제 Google 세션 확인은 남아 있다.
- 다음은 8단계 화면 문구와 조작 통일, 정답 공개·순위 이동 효과, 키보드 및 동작 줄이기 접근성 검증이다.

## 8단계 UI 통일, 애니메이션과 접근성

- 7단계 e6bd0a2까지 GitHub main 반영. 주요 메뉴의 현재 화면 표시, 본문 바로가기, 터치 영역, 문제 진행률과 랭킹 표의 접근성 이름을 정리했다.
- 공식전과 연습의 선택·정오답 아이콘을 통일하고 제출 후 결과, 문제 이동 후 제목으로 초점을 이동한다. 랭킹 조회 중 표를 유지하며 같은 닉네임의 행이 새 위치로 이동한다. 동작 줄이기에서는 결과 공개와 순위 이동 효과를 생략한다.
- lint, typecheck, build, 단위 26건, Playwright 28건 통과. 360px 모바일과 데스크톱에서 키보드로 본문 이동·보기 변경·제출, 공식전 제출 초점, 동작 줄이기를 확인했다. 랭킹 이동은 두 참가자의 순위가 바뀌는 모의 응답으로 검증했다. 실제 보조기기 점검은 별도다.
- 다음은 9단계 공개 기록·SEO, 오류 처리, Vercel 배포와 운영 점검이다. 운영 DB와 Cron은 아직 적용하지 않았다.

## 9단계 운영 배포와 점검

- 8단계 99fd4fc GitHub 반영. Vercel genrankproject를 GitHub에 연결하고 0255f5b를 CLI로 운영 배포했다. https://genrankproject.vercel.app 에서 확인할 수 있다.
- 지난 문제 해설 /archive 및 /category/{key}, /question/{slug}, /entity/{id} 서버 렌더링, 고유 주소와 공유 이미지, 사이트맵, 개인 페이지 색인 제외, 오류 안내를 구현했다. 운영 DB 연결은 Supabase 인증서를 검증하며 미리보기에서 차단한다.
- 운영 Supabase에 미적용 마이그레이션 5개 적용. 로컬 사용자 데이터는 제외하고 2026-12-06~27 실제 응답 22건으로 주간 작업을 한 차례 실행해 퀴즈 3개와 예측 3개를 개설했다. 운영 Google 복귀 주소와 사이트 URL을 반영하고 로컬 복귀 주소도 유지했다.
- 로컬 lint, 타입 검사, 빌드, 단위 26건, Playwright 30건, 공식전과 주간 정산 DB 검사, profile.sql 및 game.sql 통과. game.sql은 중복 점수 방지 트리거 오류를 명시적으로 검증하고 점수 불변도 확인하도록 수정했다.
- 운영에서 360px JS 비활성 공개 기록 3종, 링크와 측정 주, 공유 이미지, 사이트맵, 비인증 요청 거절, Google 인증 리디렉션과 취소 복귀를 확인했다. GenRank 원문 직접 자동 요청은 429를 반환했다. 운영 게스트 제출은 자동 승인 검토가 차단해 로컬로만 검증했다.
- 후속 확인은 운영 로그인 성공 복귀, 인증된 주간 작업 2회 재실행 및 예약 실행 여부 결정이다. 운영 자동 실행은 아직 꺼져 있다. Vercel Hobby에서 개인 비상업 용도로 운영한다. 제출 전 공개 GitHub 커밋과 배포본을 맞추고 시연 영상을 준비한다.

### 운영 주간 작업 재실행 확인

- 2027-01-01 한국 시간 기준 운영 작업 6건 모두 준비 완료, 마감 회차 없음 확인 후 인증된 운영 API를 2회 호출했다. 두 요청 모두 200이고 fetched, waiting, authIssues, roundsChecked는 전부 0이었다. 회차 2개, 문항 6개, 원장 0건, 스냅샷 22건이 유지됐다. 실제 중복 지급 검증은 로컬 테스트에서 수행했다.
- 추가 청구 없는 범위만 허용된다. Vercel Hobby 확인. 운영 로그인 복귀 성공이 확인되지 않았고 Supabase의 현행 결제 상태와 향후 외부 API 초과 과금 차단도 직접 확인하지 못해 Cron은 비활성 상태다. 자동 개설과 정산은 예약 활성화 전까지 실행되지 않는다.

### 2027-01-01 운영 자동화 활성화

- 사용자 확인과 운영 Auth의 최근 Google 로그인 기록을 대조했다. Supabase 대시보드 Free, Vercel CLI Hobby를 확인했다. GenRank는 한도 소진 시 429로 거절한다. 유료 서비스나 추가 결제 옵션은 신청하지 않았다.
- 운영 Vault에 weekly_url, weekly_secret을 등록하고 genrank-weekly를 30분 간격으로 활성화했다. 새 주차, 재시도, 마감 정산 또는 회차 개설이 필요한 경우에만 Vercel로 요청한다. 예약 등록과 Vault 일치, 운영 요청 조건 0건을 확인했다. 로컬 롤백 검사에서 재시도 조건은 1건이었다.
- 첫 예약 이력과 1월 3일 이후 실제 결과 수집·정산 성공은 아직 확인 전이다. cron.job_run_details와 net._http_response, public.weekly_jobs를 함께 확인한다. 유료 전환 전에는 예약 실행과 비용 조건을 재검토한다.

## 10단계 운영 검증과 디자인 개선 (로컬 검토용)

- 운영 사이트에서는 사용자 답안을 쓰지 않고 공식전, 예측, 내역, 랭킹, 유사도와 새로고침 뒤 세션 유지를 확인했다. 운영 DB의 주간 작업 6건 준비 완료, 인증·한도 오류와 원장 불일치 0건. Supabase Free 사용량은 DB 28/500MB, 월간 활성 사용자 1/50,000, 전송량 표시 0.00/5GB였으며 Vercel Hobby에서 프로젝트별 표시 항목은 모두 1% 미만이었다.
- 로컬 홈은 이번 주 제출 수와 획득 점수, 예측 마감과 제출 완료를 표시한다. 계정 전용 /api/me/week는 서버에서 인증하고 점수 원장을 합산한다. 기존 연습 기록 전체를 읽던 홈 조회는 공개 가능한 측정 주만 조회한다. 로컬 게임 DB와 운영 DB는 서로 달라 진행도도 다르다.
- 홈과 아이콘, 랭킹·리포트 이동 경로와 진행률 대비, 4주 예측 추이, 저장된 선택과 임시 변경 표시를 개선했다. 제출 응답을 잃으면 재전송하기 전에 개별 답안을 조회한다.
- 새 주 데이터 수집과 공식전 개설 사이에는 퀴즈 후보가 연습에 노출되지 않도록 차단했다. 이전 회차를 이번 주 공식전으로 표시하지 않는다. 음악 스트리밍 연습용 질문 2개도 수집 대상으로 추가하고 이들의 지연은 공식전 개설을 막지 않도록 분리했다. 다음 배포 이후 신규 주에 적용된다.
- lint, 타입 검사, 빌드, 단위 26건, Playwright 32건, 공식전·주간 롤백 검사 통과. 응답 유실 복구, 다른 사용자의 제출 수 분리, 수집 중 퀴즈 보호 및 음악 지연을 검증했다. Edge에서 비로그인 8개 경로를 360~1440px의 9개 너비로 점검해 가로 넘침이 없었다. 실제 휴대폰 기기 검사는 별도다.
- supabase/operations/health.sql은 Cron 설치 후 읽기 전용으로 실행한다. last_status는 예약 SQL의 실행 결과만 나타낸다. 외부 요청이 생긴 경우 net._http_response의 상태 코드 및 주간 수집·회차·원장 결과도 대조한다.
- 사용자 요청으로 GitHub 푸시와 배포를 보류했다. 1월 3일 마감과 실제 새 주 수집·예측 정산은 아직 검증 전이다.
- 2027-01-01 04:00 KST 운영 genrank-weekly 첫 실행 succeeded, 0 rows. 실행 전후 대기 요청과 HTTP 응답 수가 모두 0이었으며 처리할 작업이 없어 외부 호출을 건너뛰었다. 원장 불일치 0건.
## 11단계 · 심사 기준 최적화 (2027-01-01)

- 10단계 6404af8은 main에 푸시하고 운영 배포를 확인했다. 홈 200, 비로그인 /api/me/week 401.
- 홈에서 바로 연습을 시작하고 채점 후 AI별 첫 추천을 비교한다. 단일 문제의 비교 가능 수와 누적 리포트의 공통 표본은 다르다. 공유 미리보기와 수동 복사 대체 경로를 추가했다.
- 예측 추이의 주별 출처, 공개 기록별 OG 이미지와 설명, 사이트맵을 개선했다. README에 실제 모바일 화면, API 경로, 산식, 개발 도구와 실행 예시를 기록했다.
- 빌드, 타입, lint, 단위 27건, 공식전·정산 롤백 검사 통과. Edge 병렬 실행에서 랭킹 이동 감지 2건이 실패했다. 접근성 단독 6건과 전체 순차 실행 32건은 통과했다. 실기기 공유 창과 외부 서비스의 카드 캐시는 미검증이다.
- 로컬 검토 후 푸시할 차례다. 1월 3일 운영 전환과 정산 확인, 12단계 시연 영상과 홍보·제출이 남았다.

## 빈칸리뷰 · feature/blank-review

- 34b58c9에서 분기했다. 명세는 docs/blank-review.md, 원시 응답을 제외한 조사 집계는 docs/review-sample.csv에 있다. npm run dev 후 /review 에서 확인한다. 운영 전환 전에는 기존 홈과 정산을 유지한다.
- 2026-12-27 한국어 지역 응답 84건에서 생성한 lib/review/sample.json을 빌드에 사용한다. 617개 후보 중 82개는 이름과 소재 표현이 같은 줄에 등장한다. 이는 질문 정렬에만 사용한다. 매장별 사실 확인이나 의미 분석을 보장하지 않는다.
- 오프라인 재집계는 npx tsx scripts/review-snapshot.ts YYYY-MM-DD <자료폴더> 로 실행한다. 파일명은 질문 slug.json이다. 폴더를 생략하면 GENRANK_API_KEY로 14개 질문을 요청하며 할당량이 차감된다. 모든 지역 집계가 성공해야 기존 파일을 교체한다. 결과를 검토하고 재빌드한다. 현재 참조 표본 검사는 12월 27일 기준이다.
- npm run e2e -- blank-review --workers=1 로 신규 화면을 검사한다. 다음 작업은 고정 테스트 자료와 운영 데이터 분리, 주간 갱신 및 오류 안내, 모바일 편집 개선과 공개 SEO다. 픽로그 운영 DB와 Cron은 변경하지 않았다.
