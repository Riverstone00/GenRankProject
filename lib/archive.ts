import "server-only";
import { cache } from "react";
import { gameDatabase } from "./official/database";
import { grade, makeItem, type Snapshot } from "./genrank/m1";
import { topics } from "./practice";
export const archive = cache(async () => {
  if (process.env.VERCEL_ENV === "preview") return [];
  const sql = gameDatabase();
  const rows = await sql<
    { responses: Snapshot }[]
  >`select distinct on(s.week_start,s.slug) s.responses
 from public.snapshots s join public.questions q using(slug)
 where s.status='valid' and q.active and s.week_start+7 <= (now() at time zone 'Asia/Seoul')::date
 and not exists(select from public.items i join public.rounds r on i.round_id=r.id
 where i.slug=s.slug and r.target_week=s.week_start and (r.status<>'settled' or i.void_reason is not null or i.result_snapshot<>s.id))
 order by s.week_start desc,s.slug,s.revision desc`;
  return rows.flatMap(({ responses: s }) => {
    if (!Object.hasOwn(topics, s.category)) return [];
    const item = makeItem(s, "quiz");
    if (!item) return [];
    const result = grade(item, s, item.candidates[0].id);
    if (!result.counts) return [];
    return [
      {
        week: s.week,
        category: s.category,
        prompt: s.prompt,
        slug: s.slug,
        explanation: result.explanation,
        counts: result.counts,
      },
    ];
  });
});
export const pathFor = (kind: string, key: string) =>
  "/" + kind + "/" + encodeURIComponent(key);
export const paths = async () => [
  ...new Set(
    (await archive()).flatMap((r) => [
      pathFor("category", r.category),
      pathFor("question", r.slug),
      ...r.counts.map((o) => pathFor("entity", o.id)),
    ]),
  ),
];

export async function archiveTitle(kind: string, key: string) {
  const rows = (await archive()).filter((r) =>
    kind === "category"
      ? r.category === key
      : kind === "question"
        ? r.slug === key
        : kind === "entity" && r.counts.some((o) => o.id === key),
  );
  if (!rows.length) return null;
  const first = rows[0];
  const name =
    kind === "category"
      ? topics[key]
      : kind === "question"
        ? first.prompt
        : first.counts.find((o) => o.id === key)!.name;
  return { kind, key, name, rows };
}
