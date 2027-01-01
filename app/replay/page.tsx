import { publicMeta } from "@/lib/public-pages";
export const metadata = publicMeta("replay");
import {
  available,
  completedReplay,
  catalog,
  dateLabel,
  topics,
} from "@/lib/practice";
import { start } from "../actions";
import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
export const dynamic = "force-dynamic";
export default async function Replay({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; empty?: string }>;
}) {
  const query = await searchParams,
    rows = await catalog("all");
  const weeks = [...new Set(rows.map((r) => r.responses.week))].filter(
    (w) => available(rows, "prediction", w).length,
  );
  const week = weeks.find((w) => w === query.week) ?? weeks[0];
  const items = available(rows, "prediction", week);
  const completed = await completedReplay(items.map((i) => i.id));
  return (
    <main className="sheet">
      <div className="kicker">과거 회차 체험 · 연습</div>
      <h1>그때의 기록으로 예측하기</h1>
      <p>
        기준 주에 나온 보기로 다음 주 결과를 맞혀 보세요. 제출 즉시 결과를
        확인할 수 있고 공식 점수에는 반영되지 않아요.
      </p>
      <div className="weeks">
        {weeks.map((w) => (
          <Link
            key={w}
            href={"/replay?week=" + w}
            aria-current={w === week ? "date" : undefined}
          >
            {dateLabel(w)}
          </Link>
        ))}
      </div>
      {query.empty && <p role="alert">다른 기준 주를 골라 주세요.</p>}
      {!items.length && (
        <p className="box">연속 두 주의 기록을 준비하고 있어요.</p>
      )}
      <div className="stack">
        {[...new Set(items.map((t) => t.base.category))].map((key) => {
          const group = items.filter((i) => i.base.category === key);
          const done = group.every((i) => completed.get(i.id) === i.target);
          return (
            <form action={start} key={key}>
              <input type="hidden" name="mode" value="prediction" />
              <input type="hidden" name="week" value={week} />
              <input type="hidden" name="category" value={key} />
              <button className="pick">
                <span>
                  <b>{topics[key]}</b>
                  {done && (
                    <span className="replay-done">
                      <CircleCheck
                        size={15}
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                      풀이 완료
                    </span>
                  )}
                  <small>
                    {group.length}문제 · 기준: {dateLabel(week)}
                  </small>
                </span>
                <ArrowRight />
              </button>
            </form>
          );
        })}
      </div>
      <Link href="/categories" className="sub">
        이번 주 퀴즈로 이동
      </Link>
    </main>
  );
}
