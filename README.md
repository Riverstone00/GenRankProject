# GenRank 주간 예측 게임

[기능 명세 v0.3](GenRank_SPEC.md) · [공모전](https://www.genrank.com/ko-kr/contest) · [API v2](https://www.genrank.com/data/api)

현재 홈은 개발 환경 점검용이다. 실제 데이터와 점수는 표시하지 않는다.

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
미리보기와 운영 프로젝트를 분리하고 자동 정산은 운영 검증 이후 활성화한다.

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
CLI 출력에 포함된 키는 공유하지 않는다. 스키마와 RLS는 개발 1단계에서 구현한다.

## 제출 점검

2027년 1월 11일 23시 59분(KST) 이전에 작품명과 설명, 공개 배포 주소, 공개 GitHub 커밋, 공개 시연 영상을 제출한다.
실제 GenRank API 데이터에 측정 주와 원문 링크를 붙이고 출처를 표시한다.
등록 계정의 한도는 분당 30건, 일 1,000건, 월 10,000건이며 일요일은 기본 한도다. 회차별 스냅샷을 재사용한다.
