import Link from "next/link";
import { notFound } from "next/navigation";
import { archive, pathFor } from "@/lib/archive";
import { topics, dateLabel } from "@/lib/practice";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ kind: string; key: string }> };
async function record({ params }: Props) {
  const { kind, key } = await params;
  if (!["category", "question", "entity"].includes(kind)) notFound();
  const rows = (await archive()).filter((r) =>
    kind === "category"
      ? r.category === key
      : kind === "question"
        ? r.slug === key
        : r.counts.some((o) => o.id === key),
  );
  if (!rows.length) notFound();
  const first = rows[0];
  const name =
    kind === "category"
      ? topics[key]
      : kind === "question"
        ? first.prompt
        : first.counts.find((o) => o.id === key)!.name;
  return { kind, key, name, rows };
}
export async function generateMetadata(p: Props) {
  const { name, rows, kind, key } = await record(p);
  const title = name + " · AI 추천 기록 | 픽로그",
    description = dateLabel(rows[0].week) + " 기준 " + rows[0].explanation,
    url = pathFor(kind, key);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: ["/share?week=" + rows[0].week + "&kind=" + kind],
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
          <p>{r.explanation}</p>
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
    </main>
  );
}
