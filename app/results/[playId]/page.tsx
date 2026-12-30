import Link from "next/link";
import { dateLabel, evaluate, loadPlay } from "@/lib/practice";
import { tally } from "@/lib/genrank/m1";
import { CircleCheck, CircleX } from "lucide-react";
export const metadata = { robots: { index: false } };
export default async function Result({
  params,
  searchParams,
}: {
  params: Promise<{ playId: string }>;
  searchParams: Promise<{ n?: string }>;
}) {
  const id = (await params).playId,
    index = Number((await searchParams).n ?? 0);
  const play = await loadPlay(id, index);
  const { target, choice, prior, item, total } = play;
  const result = evaluate(play);
  const next = index + 1 < total;
  const replay = item.mode === "prediction";
  const link = "https://www.genrank.com/ko-kr/q/" + target.slug;
  if (!result.counts)
    return (
      <main className="sheet">
        <h1>이 문항은 무효예요</h1>
        <p>
          같은 서비스의 추천 결과를 비교할 수 없거나 모든 보기의 언급 수가
          0입니다.
        </p>
        <Link className="sub" href="/replay">
          다른 회차 고르기
        </Link>
      </main>
    );
  const hit = result.status === "hit";
  const comparable =
    prior &&
    prior.services.length === target.services.length &&
    prior.services.every((s) => target.services.some((t) => t.id === s.id));
  const before = comparable ? tally(prior.services) : [];
  const answers = result.answers;
  const services = target.services.filter((s) => item.models.includes(s.id));
  return (
    <main className="sheet">
      <div className="kicker">
        {dateLabel(target.week)} 측정 주 · 게임 집계<span>연습 0점</span>
      </div>
      <h1 className="verdict">
        {hit ? <CircleCheck /> : <CircleX />}
        {hit ? "정답이에요!" : "아쉬워요, 오답이에요"}
      </h1>
      <p>{target.prompt}</p>
      <div className="box">
        {result.explanation}
        {result.counts
          .slice()
          .sort((a, b) => b.count - a.count)
          .map((row) => {
            const diff = comparable
              ? row.count - (before.find((b) => b.id === row.id)?.count ?? 0)
              : null;
            return (
              <div className="bar" key={row.id}>
                <div>
                  <b>{row.name}</b>
                  {answers.includes(row.id) && <em>✓ 정답</em>}
                  {choice === row.id && <em>내 선택</em>}
                </div>
                <div>
                  <progress value={row.count} max={services.length} />
                  <b>{row.count}곳</b>
                  <small>
                    {diff === null
                      ? "자료 없음"
                      : diff === 0
                        ? "동일"
                        : (diff > 0 ? "+" : "") + diff + "곳"}
                  </small>
                </div>
              </div>
            );
          })}
        <p className="hint">
          {comparable
            ? "전주(" + dateLabel(prior.week) + ") 대비 언급 수 변화"
            : "같은 서비스 구성의 전주 자료 없음"}{" "}
          · 공식 순위와 다를 수 있어요.
        </p>
        <a
          className="source"
          target="_blank"
          rel="noreferrer"
          href={link + "?week=" + target.week}
        >
          GenRank 질문 원문 ↗
        </a>
      </div>
      <h2>AI별 추천 순서와 답변</h2>
      <p className="hint">
        보기 안의 대상만 표시하며 숫자는 원문 추천 순서입니다.
      </p>
      {services.map((s) => {
        const ranked = s.entities
          .filter((e) => item.candidates.some((o) => o.id === e.id))
          .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
        const pos = ranked
          .map((e) => s.text.indexOf(e.name))
          .find((n) => n >= 0);
        return (
          <details key={s.id}>
            <summary>{s.name}</summary>
            <p>
              {ranked
                .map(
                  (e) => (e.rank ? e.rank + "위" : "순서 미상") + " " + e.name,
                )
                .join(" · ") || "보기 중 언급 없음"}
            </p>
            <blockquote>
              {pos === undefined
                ? "해당 답변에서 별도 이유를 확인하지 못했습니다"
                : (pos > 30 ? "…" : "") +
                  s.text
                    .slice(Math.max(0, pos - 30), pos + 130)
                    .replaceAll("**", "") +
                  (pos + 130 < s.text.length ? "…" : "")}
            </blockquote>
            <a
              className="source"
              href={link + "?week=" + target.week}
              target="_blank"
              rel="noreferrer"
            >
              {s.name} 답변 출처 ↗
            </a>
          </details>
        );
      })}
      <Link
        className="action wide"
        href={
          next
            ? "/quiz?play=" + id + "&n=" + (index + 1)
            : replay
              ? "/categories"
              : "/replay"
        }
      >
        {next
          ? "다음 문제"
          : replay
            ? "이번 주 퀴즈 풀기"
            : "과거 회차 체험하기"}
      </Link>
      <Link className="sub" href="/categories">
        분야 다시 고르기
      </Link>
    </main>
  );
}
