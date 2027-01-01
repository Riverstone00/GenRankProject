# 픽로그 · GenRank 주간 예측 게임

[기능 명세 v0.3](GenRank_SPEC.md) · [공모전](https://www.genrank.com/ko-kr/contest) · [API v2](https://www.genrank.com/data/api)

[픽로그 시작하기](https://genrankproject.vercel.app) · [지난 문제 해설](https://genrankproject.vercel.app/archive) · [주간 랭킹](https://genrankproject.vercel.app/leaderboard)

GenRank가 측정한 국내 AI 추천 기록으로 이번 주 퀴즈를 풀고 다음 주 결과를 예측한다. 분야별 연습과 과거 회차 체험은 공식 점수에 반영되지 않는다.

## 한 문제로 보는 픽로그

[연습 퀴즈](https://genrankproject.vercel.app/categories)에서 커피를 고르고 답을 제출한다. 2026.12.27의 ‘가장 좋은 커피 브랜드는?’에서 블루보틀은 6곳 중 4곳이 언급해 정답이다. 그런데 보기 안에서 블루보틀을 **가장 먼저 추천한 AI**는 순서를 비교할 수 있는 4곳 중 2곳이었다. 답변을 펼치면 이 차이를 직접 확인할 수 있다.

| 로그인 없이 시작 | 정답과 첫 추천 비교 |
| --- | --- |
| ![연습 퀴즈와 주간 도전](docs/home.png) | ![커피 문제의 언급 수, 일치한 AI와 출처](docs/result.png) |

- [과거 회차](https://genrankproject.vercel.app/replay)에서 다음 주 1위를 예측하면 기다리지 않고 실제 결과를 확인할 수 있다.
- 로그인 후 공식 퀴즈 정답은 10점, 다음 주 예측 적중은 20점이다. 각 모드의 주간 상한은 100점이다. 점수 원장은 결과 주 기준이며 동점자는 같은 순위다.
- 한 AI가 같은 보기를 여러 번 언급해도 한 표다. 퀴즈는 단독 1위가 있는 문제를 쓰고, 예측은 네 보기 중 다음 주 최다 언급이 공동이면 모두 인정한다. 게임 집계는 GenRank 공식 순위와 다를 수 있다.
- [나와 닮은 AI](https://genrankproject.vercel.app/me/similarity)는 최근 12주 동안 질문과 결과 주가 같은 기록의 첫 선택을 비교한다. AI별 일치율은 첫 추천이 같은 횟수를 비교 가능 문항 수로 나눈 값이다. 서비스 구성이 다르거나 순서가 불명확한 문항, 모든 AI의 첫 추천이 같은 문항은 제외한다. 10문항 미만이거나 전부 동률이면 대표 AI를 선정하지 않는다.

## 데이터가 게임이 되는 과정

서버가 `https://www.genrank.com/api/v2`에 Bearer 인증으로 요청한다. 브라우저에서 키를 사용하지 않는다.

| GET 경로 | 쓰임 |
| --- | --- |
| `/categories/{key}/questions?language=ko` | 분야별 활성 질문 확인 |
| `/questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 한국 기준 일요일의 AI별 응답, 추천 대상과 순서 수집 |

```mermaid
flowchart LR
  API[GenRank API] --> W[주간 수집]
  W --> DB[(Supabase PostgreSQL)]
  DB --> Q[문제 생성과 채점]
  Q --> R[Next.js 결과와 해설]
  Q --> L[정산 원장과 랭킹]
  DB --> S[첫 추천 비교]
  S --> R
```

질문과 주차별 스냅샷을 재사용한다. 공개 해설은 지난 기록만 서버에서 렌더링한다. 공유 문구에는 닉네임, 선택한 보기, 개인 결과 주소를 넣지 않는다. 미리보기에는 나눔고딕 ExtraBold를 사용한다(NHN, SIL OFL 1.1).

개발 과정에서 Codex를 구현, 테스트, 문서 작성에 활용했다. 게임에서 AI의 응답과 추천 순서는 GenRank 측정값을 사용하며 채점과 비교는 TypeScript와 SQL 규칙으로 수행한다.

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

로컬 DB 비밀번호를 `PRACTICE_DB_PASSWORD`에, 발급받은 API 키를 `GENRANK_API_KEY`에 설정한다. 아래 예시는 커피 질문과 각 기준일의 직전 주까지 가져온다. 캐시가 없으면 API 요청량이 발생한다.

```powershell
npm.cmd run sync:local -- products-food-coffee coffee-brands-ko 2026-12-20
npm.cmd run sync:local -- products-food-coffee coffee-brands-ko 2026-12-27
```

공식전과 전체 E2E에는 여러 분야의 자료가 필요하다. `npm.cmd run weekly:local`로 수집 상태를 확인하며 남은 작업을 이어서 실행한다. 로컬 공식전과 정산 검사는 각각 `npm.cmd run test:official`, `npm.cmd run test:weekly`를 사용한다.

## 제출 점검

2027년 1월 11일 23시 59분(KST) 이전에 작품명과 설명, 공개 배포 주소, 공개 GitHub 커밋, 공개 시연 영상을 제출한다.
실제 GenRank API 데이터에 측정 주와 원문 링크를 붙이고 출처를 표시한다.
등록 계정의 한도는 분당 30건, 일 1,000건, 월 10,000건이며 일요일은 기본 한도다. 회차별 스냅샷을 재사용한다.

## 주간 수집과 정산

- 로컬 DB에 마이그레이션과 초기 스냅샷을 적용한 후 `npm run weekly:local`로 수집과 정산을 실행한다. 남은 작업은 다음 실행에 이어진다. `npm run test:weekly`는 2026-12-06, 13, 20의 coffee-brands-ko 자료를 사용하고 테스트 변경을 롤백한다.
- 운영 서버에 GAME_DATABASE_URL, GENRANK_API_KEY, 32자 이상의 무작위 CRON_SECRET을 설정한다. 클라이언트와 Git에 비밀값을 노출하지 않는다.
- 운영 마이그레이션, 배포 URL과 로그인 확인 후 /api/internal/weekly에 Bearer 인증으로 POST 요청을 보내 결과를 확인한다. Supabase Vault의 weekly_url에 해당 HTTPS 엔드포인트 전체 주소를, weekly_secret에 CRON_SECRET과 같은 값을 저장한다.
- 검증 후에만 supabase/operations/weekly.sql을 실행해 30분 간격의 예약 작업을 활성화한다. public.weekly_jobs의 state, issue, retry_at과 pg_net 응답을 확인한다. 중지하려면 SQL에서 `select cron.unschedule('genrank-weekly');`를 실행한다.
