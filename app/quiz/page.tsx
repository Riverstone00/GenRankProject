import { dateLabel, loadPlay, topics } from "@/lib/practice";
import { Check } from "lucide-react";
import { tally } from "@/lib/genrank/m1";
import { redirect } from "next/navigation";
import { answer } from "../actions";
export const metadata = { robots: { index: false } };
export default async function Quiz({
  searchParams,
}: {
  searchParams: Promise<{ play?: string; n?: string }>;
}) {
  const { play, n } = await searchParams;
  if (!play) redirect("/categories");
  const index = Number(n ?? 0);
  const { base, item, options, total, choice } = await loadPlay(play, index);
  if (choice) redirect("/results/" + play + "?n=" + index);
  const replay = item.mode === "prediction";
  const past = replay ? tally(base.services) : [];
  return (
    <main className="sheet">
      <div className="kicker">
        {replay ? "과거 체험" : "이번 주 퀴즈"} · {topics[base.category]}{" "}
        <span>
          {index + 1} / {total}
        </span>
      </div>
      <progress aria-label="문제 진행률" value={index + 1} max={total} />
      <p>기준: {dateLabel(base.week)} · 연습 0점</p>
      <h1>{base.prompt}</h1>
      <form action={answer.bind(null, play, index)}>
        <fieldset>
          <legend>
            {replay
              ? dateLabel(item.week) +
                "에 시작하는 주에는 보기 중 어느 대상을 가장 많은 AI 서비스가 언급할까요?"
              : "보기 중 가장 많은 AI 서비스가 언급한 대상은 무엇인가요?"}
          </legend>
          {replay && (
            <p className="hint">
              기준 주 언급 수는 게임 집계입니다. 공동 1위는 모두 정답이에요.
            </p>
          )}
          <div className="stack">
            {options.map((o, i) => (
              <label key={o.id} className="pick">
                <input type="radio" name="option" required value={o.id} />
                <strong>{String.fromCharCode(65 + i)}</strong>
                <span>
                  <b>{o.name}</b>
                  {replay && (
                    <small>
                      기준 주 {past.find((c) => c.id === o.id)?.count}곳 /{" "}
                      {base.services.length}곳
                    </small>
                  )}
                </span>
                <i aria-hidden>
                  <Check size={16} strokeWidth={3} />
                </i>
              </label>
            ))}
          </div>
        </fieldset>
        <button className="action wide">정답 확인하기</button>
      </form>
      {replay && (
        <a
          className="sub"
          href={
            "https://www.genrank.com/ko-kr/q/" +
            base.slug +
            "?week=" +
            base.week
          }
          target="_blank"
          rel="noreferrer"
        >
          GenRank 기준 주 질문 ↗
        </a>
      )}
    </main>
  );
}
