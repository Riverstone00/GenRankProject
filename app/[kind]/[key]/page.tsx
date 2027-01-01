import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveTitle, pathFor } from "@/lib/archive";
import { topics, dateLabel } from "@/lib/practice";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ kind: string; key: string }> };
async function record({ params }: Props) {
  const { kind, key } = await params;
  if (!["category", "question", "entity"].includes(kind)) notFound();
  const result = await archiveTitle(kind, key);
  if (!result) notFound();
  return result;
}
export async function generateMetadata(p: Props) {
  const { name, rows, kind, key } = await record(p);
  const title = name + " · AI 추천 기록 | 픽로그",
    description =
      name +
      " · " +
      dateLabel(rows[0].week) +
      " 기준 " +
      (kind === "entity"
        ? rows[0].prompt +
          " · " +
          rows[0].counts.find((o) => o.id === key)!.count +
          "곳 언급"
        : rows[0].explanation),
    url = pathFor(kind, key);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [
        "/share?kind=" +
          kind +
          "&key=" +
          encodeURIComponent(key) +
          "&week=" +
          rows[0].week,
      ],
    },
  };
}
export default async function Page(p: Props) {
  const { name, rows } = await record(p);
  return (
    <main className="sheet">
      <Link href="/archive" className="kicker">
        ← 지난 문제 해설
      </Link>
      <h1>{name}</h1>
      {rows.map((r) => (
        <article key={r.week + r.slug} className="box">
          <div className="kicker">
            <Link href={pathFor("category", r.category)}>
              {topics[r.category]}
            </Link>
            기준: {dateLabel(r.week)}
          </div>
          <h2>
            <Link className="archive-link" href={pathFor("question", r.slug)}>
              {r.prompt}
            </Link>
          </h2>
          <p>게임 집계 · {r.explanation}</p>
          <ul>
            {r.counts.map((o) => (
              <li key={o.id}>
                <Link className="archive-link" href={pathFor("entity", o.id)}>
                  {o.name} · {o.count}곳
                </Link>
              </li>
            ))}
          </ul>
          <a
            className="source"
            href={
              "https://www.genrank.com/ko-kr/q/" +
              encodeURIComponent(r.slug) +
              "?week=" +
              r.week
            }
            rel="noreferrer"
            target="_blank"
          >
            GenRank 질문 원문 ↗
          </a>
        </article>
      ))}
      <Link
        className="action wide"
        href={"/categories?category=" + rows[0].category}
      >
        이 분야 퀴즈 풀기
      </Link>
    </main>
  );
}
