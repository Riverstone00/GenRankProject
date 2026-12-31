import type { Sql } from "postgres";
import { compare, type Answer } from "./similarity";
export async function report(
  db: Sql,
  user: string,
  weeks: number,
  mode: string,
  category: string,
) {
  const [range] =
    await db`select (w-(${weeks}::int-1)*7)::text as start,w::text as finish from (select d-extract(dow from d)::int w from (select (now() at time zone 'Asia/Seoul')::date d)t)q`;
  const rows = await db<Answer[]>`
 select r.mode,r.target_week::text week,p.submitted_at submitted,p.choice,p.verdict,b.responses as base,s.responses as result,i.services,i.candidates
 from public.plays p join public.items i on p.item_id=i.id join public.rounds r on r.id=i.round_id join public.snapshots b on b.id=i.base_snapshot
 left join public.snapshots s on s.id=i.result_snapshot
 where p.user_id=${user} and p.eligible and r.mode in ('quiz','prediction') and r.target_week between ${range.start} and ${range.finish}
 union all
 select 'quiz',s.week_start::text,f.submitted_at,f.choice,'free',s.responses,s.responses,null,null
 from public.free_quiz_answers f join public.snapshots s on s.id=f.snapshot_id
 where f.user_id=${user} and s.week_start between ${range.start} and ${range.finish}
 order by submitted,week`;
  return {
    start: String(range.start),
    finish: String(range.finish),
    ...compare(rows, mode, category),
  };
}
