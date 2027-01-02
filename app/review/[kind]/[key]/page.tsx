import Link from "next/link";
import { notFound } from "next/navigation";
import { entries, meta, source, week, placeKey } from "@/lib/review/public";
import s from "../../review.module.css";
type Props = { params: Promise<{ kind: string; key: string }> };
async function path({ params }: Props) {
  const { kind, key } = await params;
  return kind + "/" + key;
}
export async function generateMetadata(props: Props) {
  return meta(await path(props));
}
export default async function Page(props: Props) {
  const id = await path(props),
    entry = entries.get(id);
  if (!entry) notFound();
  const { rows, place } = entry;
  return (
    <main className={s.page}>
      <nav className={s.top}>
        <Link href="/review">
          <b>빈칸리뷰</b>
        </Link>
        {place ? (
          <a href={"/review/question/" + rows[0].slug}>지역 기록 보기</a>
        ) : id.startsWith("question/") ? (
          <a href={"/review/category/" + rows[0].kind}>다른 지역 보기</a>
        ) : null}
      </nav>
      <div className={s.intro}>
        <h1>{entry.title}</h1>
        <p>{entry.description}</p>
        <a className={s.start} href={"/review?from=" + encodeURIComponent(id)}>
          이 조건으로 리뷰 쓰기
        </a>
      </div>
      {rows.map((r) => {
        const terms = Object.entries(r.counts)
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3);
        return (
          <section key={r.slug} className={s.question}>
            <h2>
              {r.label} 추천 답변 {r.total}개
              {place ? " 중 매장 언급 " + place.count + "개" : ""}
            </h2>
            {place && (
              <p>
                {place.topics.length
                  ? "매장 이름과 같은 줄에 나온 표현 · " +
                    place.topics.join(", ").replaceAll("|", " 또는 ")
                  : "매장 이름과 함께 나온 표현이 적어 지역 기록을 참고해 주세요."}
              </p>
            )}
            <p>지역 전체에서 자주 나온 표현</p>
            <ul>
              {terms.map(([term, n]) => (
                <li key={term}>
                  {term.replaceAll("|", " 또는 ")} · {n}개
                </li>
              ))}
            </ul>
            <a
              className={s.direct}
              href={source(r)}
              target="_blank"
              rel="noreferrer"
            >
              출처: GenRank.com · {week} 원문 ↗
            </a>
            {!place &&
              (id.startsWith("category/") ? (
                <div>
                  <a className={s.direct} href={"/review/question/" + r.slug}>
                    {r.label} 매장별 기록 보기
                  </a>
                </div>
              ) : (
                <div className={s.directory}>
                  {r.places.map((p) => (
                    <a key={p.id} href={"/review/" + placeKey(r, p.id)}>
                      {p.name} · {p.count}개
                    </a>
                  ))}
                </div>
              ))}
          </section>
        );
      })}
      <p>
        AI 추천 답변에서 센 횟수예요. 실제 방문 후기는 직접 확인한 내용으로
        작성해 주세요.
      </p>
    </main>
  );
}
