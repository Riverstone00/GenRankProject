export type Kind = "cafes" | "dining";
export type Counts = Record<string, number>;
export const stages = ["방금 도착", "주문 후 대기", "먹는 중", "이용 완료"];
export const purposes = ["일반", "혼자", "대화", "아이 동반", "노트북 작업"];
function question(
  term: string,
  kind: Kind | "both",
  stage: number,
  priority: number[],
  ask: string,
  ...options: string[]
) {
  return { term, kind, stage, priority, ask, options };
}
export const questions = [
  question(
    "콘센트",
    "cafes",
    0,
    [0, 1, 4],
    "지금 앉은 자리에서 콘센트가 보이나요?",
    "제 자리 옆에 콘센트가 보여요.",
    "다른 자리에서 콘센트를 봤어요.",
    "제 자리에서는 콘센트를 찾지 못했어요.",
  ),
  question(
    "1인분|일인분",
    "dining",
    1,
    [0, 1],
    "혼자 1인분만 주문할 수 있었나요?",
    "제가 고른 메뉴는 1인분만 주문할 수 있었어요.",
    "제가 고른 메뉴는 2인분부터 주문할 수 있었어요.",
  ),
  question(
    "테이블 간격",
    "both",
    0,
    [2],
    "옆 테이블과의 간격은 어땠나요?",
    "옆 테이블과 간격이 넉넉했어요.",
    "옆 테이블과 가까운 편이었어요.",
  ),
  question(
    "노트북",
    "cafes",
    0,
    [4],
    "노트북을 펼쳐 보니 어땠나요?",
    "노트북과 음료를 함께 놓을 수 있었어요.",
    "노트북을 펴니 음료를 놓기 빠듯했어요.",
  ),
  question(
    "유아 의자|아기 의자|유아의자|아기의자",
    "both",
    0,
    [3],
    "유아용 의자를 직접 보셨나요?",
    "유아용 의자를 이용했어요.",
    "제 자리 근처에서는 유아용 의자를 못 봤어요.",
  ),
  question(
    "웨이팅|대기",
    "both",
    0,
    [0, 1],
    "입장할 때 기다리셨나요?",
    "도착하자마자 들어갔어요.",
    "입장 전에 대기했어요.",
  ),
  question(
    "조용|소음",
    "both",
    0,
    [2, 4],
    "주변 소리는 어땠나요?",
    "조용히 대화할 수 있었어요.",
    "주변 대화 소리가 크게 들렸어요.",
  ),
  question(
    "키오스크",
    "both",
    1,
    [],
    "어떻게 주문하셨나요?",
    "키오스크로 주문했어요.",
    "직원에게 직접 주문했어요.",
  ),
  question(
    "디저트",
    "cafes",
    2,
    [0],
    "드셔 본 디저트의 단맛은 어땠나요?",
    "제가 먹은 디저트는 단맛이 은은했어요.",
    "제 입에는 디저트가 꽤 달았어요.",
  ),
  question(
    "맵기|매운",
    "dining",
    2,
    [0],
    "직접 드신 메뉴는 매웠나요?",
    "제 입에는 매운 편이었어요.",
    "제 입에는 맵지 않았어요.",
  ),
];
export function ranked(
  kind: Kind,
  stage: number,
  purpose: number,
  counts: Counts,
  topics: readonly string[] = [],
) {
  const score = (q: (typeof questions)[number]) =>
    Number(!q.priority.includes(purpose)) * 2 +
    Number(!topics.includes(q.term));
  return questions
    .filter(
      (q) =>
        (q.kind === kind || q.kind === "both") &&
        q.stage <= stage &&
        (![3, 4].includes(q.priority[0]) || q.priority.includes(purpose)),
    )
    .sort((a, b) => score(a) - score(b) || counts[a.term] - counts[b.term]);
}
export function combine(rows: { counts: Counts; total: number }[]) {
  const counts: Counts = {};
  let total = 0;
  for (const r of rows) {
    total += r.total;
    for (const [k, v] of Object.entries(r.counts))
      counts[k] = (counts[k] ?? 0) + v;
  }
  return { counts, total };
}
