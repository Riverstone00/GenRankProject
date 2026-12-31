import { topics, available, catalog } from "@/lib/practice";
import Similarity from "./report";
export const dynamic = "force-dynamic";
export default async function Page() {
  const rows = await catalog();
  const open = [
    ...new Set(
      available(rows, "quiz", rows[0]?.responses.week ?? "").map(
        (i) => i.base.category,
      ),
    ),
  ];
  return (
    <main className="sheet similarity">
      <div className="kicker">개인 리포트 · 첫 추천 일치율</div>
      <h1>나와 닮은 AI</h1>
      <p>
        내가 고른 보기와 각 AI가 가장 먼저 추천한 후보를 비교해요. 퀴즈는 해당
        주, 예측은 정산된 주의 답변을 사용해요.
      </p>
      <Similarity topics={topics} open={open} />
    </main>
  );
}
