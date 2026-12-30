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
