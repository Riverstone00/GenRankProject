import type { TransactionSql } from "postgres";
import type { Snapshot } from "../genrank/m1";
import { grade } from "../genrank/m1";

// The round lock, outcome, plays and credits share one transaction.
export async function settleRound(sql: TransactionSql, id: string) {
  const [round] = await sql`select id,target_week::text week,rules_version,
 statement_timestamp()>=closes_at+interval '48 hours' expired
 from public.rounds where id=${id} and mode='prediction' and status in ('open','closed','pending')
 and closes_at<=statement_timestamp() for update`;
  if (!round) return "skipped";
  if (round.rules_version !== "M1-v1") throw Error("Unsupported rules");
  const items =
    await sql`select i.id,i.slug,i.candidates,i.services,b.responses->>'prompt' as prompt,
 t.id as snapshot,t.responses as result,j.state
 from public.items i join public.rounds r on r.id=i.round_id join public.snapshots b on b.id=i.base_snapshot
 left join public.weekly_jobs j on j.slug=i.slug and j.week_start=${round.week}
 left join lateral (select id,responses from public.snapshots where slug=i.slug
 and week_start=${round.week} and status='valid' and collected_at<=r.closes_at+interval '48 hours' order by revision desc limit 1) t on true
 where i.round_id=${id} and i.result_snapshot is null and i.void_reason is null order by i.id`;
  for (const row of items) {
    const target = row.result as Snapshot | null;
    const candidates: string[] = row.candidates;
    const result =
      target && target.prompt === row.prompt && row.state !== "retired"
        ? grade(
            {
              slug: row.slug,
              models: row.services,
              week: round.week,
              mode: "prediction",
              candidates: candidates.map((id) => ({ id, name: id })),
            },
            target,
            candidates[0],
          )
        : null;
    const changed =
      row.state === "retired" || (target && target.prompt !== row.prompt);
    if (!changed && (!result || result.status === "pending") && !round.expired)
      continue;
    if (!result || !result.answers) {
      const reason = changed
        ? "질문이 폐지되거나 변경됐습니다."
        : result?.status === "void"
          ? "모든 후보의 언급 수가 0입니다."
          : "마감 후 48시간 동안 비교 가능한 응답을 확보하지 못했습니다.";
      await sql`update public.items set void_reason=${reason} where id=${row.id}`;
      await sql`update public.plays set verdict='void' where item_id=${row.id} and verdict='pending'`;
      continue;
    }
    await sql`update public.items set answers=${result.answers},result_snapshot=${row.snapshot} where id=${row.id}`;
    await sql`update public.plays p set verdict=case when p.choice=any(i.answers) then 'hit' else 'miss' end
 from public.items i where p.item_id=i.id and i.id=${row.id} and p.verdict='pending'`;
    await sql`insert into public.ledger(user_id,item_id,version,delta,target_week,reason)
 select p.user_id,p.item_id,1,i.points,${round.week},'prediction' from public.plays p join public.items i on i.id=p.item_id
 where p.item_id=${row.id} and p.eligible and p.verdict='hit'`;
  }
  const [summary] =
    await sql`select count(*) filter(where result_snapshot is null and void_reason is null)::int remaining,
 count(result_snapshot)::int scored from public.items where round_id=${id}`;
  const status = summary.remaining
    ? "pending"
    : summary.scored
      ? "settled"
      : "void";
  await sql`update public.rounds set status=${status},checkpoint=checkpoint||jsonb_build_object('remaining',${summary.remaining}::int,'scored',${summary.scored}::int)
 where id=${id}`;
  return status;
}
