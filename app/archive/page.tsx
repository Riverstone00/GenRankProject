import Link from "next/link";
import { archive, pathFor } from "@/lib/archive";
import { topics, dateLabel } from "@/lib/practice";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "지난 문제 해설 | 픽로그",
  description: "주차별 AI 추천 퀴즈의 정답과 근거를 살펴보세요.",
  alternates: { canonical: "/archive" },
};
export default async function Page() {
  const rows = await archive();
  return (
    <main className="sheet">
      <div className="kicker">한국 전국 지수 · 지난 회차</div>
      <h1>지난 문제 해설</h1>
      <p>
        지난주까지의 공개 문항을 모았어요. 보기 중 가장 많은 AI 서비스가 언급한
        후보를 확인해 보세요.
      </p>
      {!rows.length && <p className="box">공개할 기록을 준비하고 있어요.</p>}
      {[...new Set(rows.map((r) => r.category))].map((key) => (
        <section className="box" key={key}>
          <h2>
            <Link className="source" href={pathFor("category", key)}>
              {topics[key]} 전체 보기 →
            </Link>
          </h2>
          {[
            ...new Map(
              rows
                .filter((r) => r.category === key)
                .reverse()
                .map((r) => [r.slug, r]),
            ).values(),
          ].map((r) => (
            <p key={r.slug}>
              <Link className="archive-link" href={pathFor("question", r.slug)}>
                <small>{dateLabel(r.week)}</small> {r.prompt}
              </Link>
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
