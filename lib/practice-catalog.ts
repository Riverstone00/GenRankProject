import type { Sql, TransactionSql } from "postgres";
import type { Snapshot } from "./genrank/m1";
import { quizPool } from "./weekly/open";

export type PracticeRow = { id: string; responses: Snapshot };
type DB = Sql | TransactionSql;
function visible(db: DB) {
  // During a partial Sunday sync there may be snapshots but no frozen round yet.
  // Reserve the quiz pool until its week has ended, including the creation gap.
  return db`
 from public.snapshots s join public.questions q using(slug)
 where q.active and s.status='valid' and s.responses ? 'services'
 and s.week_start <= (now() at time zone 'Asia/Seoul')::date
 and (s.week_start+7 <= (now() at time zone 'Asia/Seoul')::date
      or s.slug not in ${db(quizPool)})
 and not exists (
   select from public.items i join public.rounds r on r.id=i.round_id
   where i.slug=s.slug and r.target_week=s.week_start
   and r.mode in ('quiz','prediction') and r.status in ('scheduled','open','closed','pending')
 )
 `;
}
export async function currentPracticeWeek(db: DB, topics: string[]) {
  const [row] = await db<
    { week: string }[]
  >`select s.week_start::text week ${visible(db)}
 and s.week_start+7 > (now() at time zone 'Asia/Seoul')::date
 and s.responses->>'category' in ${db(topics)} limit 1`;
  return row?.week;
}
export async function practiceCatalog(
  db: DB,
  scope: "all" | "current" | "withPrior" = "all",
) {
  return db<
    PracticeRow[]
  >`select distinct on(s.week_start,s.slug) s.id,s.responses
 ${visible(db)}
 ${scope === "all" ? db`` : db`and s.week_start+${scope === "current" ? 7 : 14}::int > (now() at time zone 'Asia/Seoul')::date`}
 order by s.week_start desc,s.slug,s.revision desc`;
}
