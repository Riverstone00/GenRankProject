import type { Sql, TransactionSql } from "postgres";
export type Tab = "all" | "quiz" | "prediction";
export type Standing = {
  rank: number;
  nickname: string;
  score: number;
  plays: number;
  mine: boolean;
};
export async function board(
  sql: Sql | TransactionSql,
  week: string,
  mode: Tab,
  user: string | null,
) {
  const [info] =
    await sql`select bool_or(status not in ('settled','void')) provisional,
 bool_or(mode='prediction') predictions from public.rounds where target_week=${week} and status<>'scheduled'`;
  const rows = await sql<Standing[]>`with totals as (
 select p.user_id,count(*)::int plays,sum(coalesce(credit.points,0))::int score
 from public.plays p join public.items i on p.item_id=i.id join public.rounds r on i.round_id=r.id
 left join lateral (select sum(delta) points from public.ledger l where l.user_id=p.user_id and l.item_id=p.item_id and l.target_week=r.target_week) credit on true
 where r.target_week=${week} and r.mode in ('quiz','prediction') and r.status not in ('void','scheduled')
 and p.eligible and p.verdict in ('hit','miss') and i.void_reason is null
 ${mode === "all" ? sql`` : sql`and r.mode=${mode}`}
 group by p.user_id)
 select rank() over(order by t.score desc)::int rank,u.nickname,t.score,t.plays,
 coalesce(t.user_id=${user},false) mine from totals t join public.profiles u on u.id=t.user_id
 order by t.score desc,u.nickname`;
  return {
    week,
    mode,
    provisional: !!info.provisional,
    predictions: !!info.predictions,
    rows,
  };
}
