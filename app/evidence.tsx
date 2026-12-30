import type { evidence } from "@/lib/genrank/evidence";

export function Evidence({
  rows,
  source,
}: {
  rows: ReturnType<typeof evidence>;
  source: string;
}) {
  return (
    <details className="evidence">
      <summary>
        AI별 추천 순서와 답변
        <span aria-hidden="true" />
      </summary>
      <p className="hint">
        보기 안의 대상만 표시하며 숫자는 원문 추천 순서입니다.
      </p>
      {rows.map((s) => (
        <details key={s.id}>
          <summary>{s.name}</summary>
          <p>{s.ranking}</p>
          <blockquote>{s.text}</blockquote>
          <a className="source" href={source} target="_blank" rel="noreferrer">
            {s.name} 답변 출처 ↗
          </a>
        </details>
      ))}
    </details>
  );
}
