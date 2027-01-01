export const pages = {
  home: [
    "픽로그 · 어느 AI와 통할까?",
    "AI 추천 1위를 맞히고 내 선택과 첫 추천이 같은 AI를 확인하세요. 매주 열리는 공식 퀴즈와 다음 주 예측에 참여할 수 있어요.",
    "/",
  ],
  categories: [
    "분야별 연습 퀴즈",
    "커피, 스마트폰, 음악, PC 게임 중 관심 분야를 골라 AI 추천 퀴즈를 로그인 없이 풀어 보세요.",
    "/categories",
  ],
  replay: [
    "과거 회차 체험",
    "기준 주의 AI 추천을 보고 다음 주를 예측하세요. 제출 즉시 실제 기록과 비교할 수 있어요.",
    "/replay",
  ],
  leaderboard: [
    "주간 랭킹",
    "이번 주 공식 퀴즈와 정산된 예측의 참여 횟수, 점수와 공동 순위를 확인하세요.",
    "/leaderboard",
  ],
  archive: [
    "지난 문제 해설",
    "지난주까지 공개된 한국 AI 추천 퀴즈의 정답과 근거를 질문과 후보별로 살펴보세요.",
    "/archive",
  ],
};
export function publicMeta(page: keyof typeof pages) {
  const [name, description, url] = pages[page];
  const title = page === "home" ? name : name + " | 픽로그";
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      locale: "ko_KR",
      images: ["/share?page=" + page],
    },
    twitter: { card: "summary_large_image" as const },
  };
}
