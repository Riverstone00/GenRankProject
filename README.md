# 픽로그 · GenRank 주간 예측 게임

[기능 명세 v0.3](GenRank_SPEC.md) · [공모전](https://www.genrank.com/ko-kr/contest) · [API v2](https://www.genrank.com/data/api)

[픽로그 시작하기](https://genrankproject.vercel.app) · [지난 문제 해설](https://genrankproject.vercel.app/archive) · [주간 랭킹](https://genrankproject.vercel.app/leaderboard)

GenRank가 측정한 국내 AI 추천 기록으로 이번 주 퀴즈를 풀고 다음 주 결과를 예측한다. 분야별 연습과 과거 회차 체험은 공식 점수에 반영되지 않는다.

## Windows PowerShell

Node.js 24와 npm을 사용한다. 새로 복제한 환경에서 아래 명령을 실행한다.

```powershell
npm.cmd ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd run dev
```

http://localhost:3000 에서 확인한다. 빈 키로 홈 점검이 가능하다.
NEXT_PUBLIC_ 변수에는 Supabase URL과 게시 가능 키만 둔다.
GenRank 키, DB 관리 키, Cron 비밀값은 서버 전용이다. Google OAuth 비밀값은 Supabase Auth에서 관리한다.
운영 DB와 서버 전용 환경변수는 Vercel Production에서만 사용한다. 미리보기에서는 운영 데이터에 접근할 수 없다. 운영 DB 연결은 인증서 검증이 가능한 Supabase 풀러 주소를 사용한다.

## 검증

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run e2e
```

Playwright는 Windows의 Edge로 데스크톱과 모바일 화면을 검사한다. 다른 OS에서는 npx playwright install chromium을 먼저 실행한다.
E2E는 빌드 결과와 로컬 포트 3137을 사용한다.

## 로컬 DB

Docker Desktop 실행 후 DB만 필요하면 npx supabase db start를 사용한다.
전체 로컬 서비스는 npm.cmd run db:start, 종료는 npm.cmd run db:stop을 사용한다.
CLI 출력에 포함된 키는 공유하지 않는다. 스키마와 RLS는 supabase/migrations에서 관리한다.

## 제출 점검

2027년 1월 11일 23시 59분(KST) 이전에 작품명과 설명, 공개 배포 주소, 공개 GitHub 커밋, 공개 시연 영상을 제출한다.
실제 GenRank API 데이터에 측정 주와 원문 링크를 붙이고 출처를 표시한다.
등록 계정의 한도는 분당 30건, 일 1,000건, 월 10,000건이며 일요일은 기본 한도다. 회차별 스냅샷을 재사용한다.

## 주간 수집과 정산

- 로컬 DB에 마이그레이션과 초기 스냅샷을 적용한 후 `npm run weekly:local`로 수집과 정산을 실행한다. 남은 작업은 다음 실행에 이어진다. `npm run test:weekly`는 2026-12-06, 13, 20의 coffee-brands-ko 자료를 사용하고 테스트 변경을 롤백한다.
- 운영 서버에 GAME_DATABASE_URL, GENRANK_API_KEY, 32자 이상의 무작위 CRON_SECRET을 설정한다. 클라이언트와 Git에 비밀값을 노출하지 않는다.
- 운영 마이그레이션, 배포 URL과 로그인 확인 후 /api/internal/weekly에 Bearer 인증으로 POST 요청을 보내 결과를 확인한다. Supabase Vault의 weekly_url에 해당 HTTPS 엔드포인트 전체 주소를, weekly_secret에 CRON_SECRET과 같은 값을 저장한다.
- 검증 후에만 supabase/operations/weekly.sql을 실행해 30분 간격의 예약 작업을 활성화한다. public.weekly_jobs의 state, issue, retry_at과 pg_net 응답을 확인한다. 중지하려면 SQL에서 `select cron.unschedule('genrank-weekly');`를 실행한다.
