import type { Sql, TransactionSql } from "postgres";
export type RoundProgress = {
  mode: "quiz" | "prediction";
  total: number;
  submitted: number;
  score: number;
  deadline: string;
};
export async function weekProgress(sql: Sql | TransactionSql, user: string) {
  return sql<RoundProgress[]>`
 select r.mode,count(i.id)::int total,count(p.choice)::int submitted,
 coalesce(sum(credit.points),0)::int score,
 to_char(r.closes_at at time zone 'Asia/Seoul','MM.DD HH24:MI') deadline
 from public.rounds r join public.items i on i.round_id=r.id
 left join public.plays p on p.item_id=i.id and p.user_id=${user}
 left join lateral(select sum(l.delta) points from public.ledger l
   where l.user_id=p.user_id and l.item_id=i.id and l.target_week=r.target_week) credit on true
 where r.mode in ('quiz','prediction') and r.status='open' and r.opens_at<=now() and now()<r.closes_at
 and i.void_reason is null group by r.id order by r.mode`;
}
