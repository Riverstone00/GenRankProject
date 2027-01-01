import { matchingServices } from "../similarity";
import { evidence } from "../genrank/evidence";
import type { Sql, TransactionSql } from "postgres";
import { tally, type Snapshot } from "../genrank/m1";
export type Mode = "quiz" | "prediction";
export type Player = { id: string; nickname: string };
export type Submission = {
  optionId: string;
  requestId: string;
  revision: number;
};

type Row = {
  id: string;
  mode: Mode;
  target: string;
  closes: Date;
  status: string;
  open: boolean;
  points: number;
  candidates: string[];
  answers: string[];
  base: Snapshot;
  past: Snapshot[];
  result: Snapshot | null;
  reason: string | null;
  services: string[];
  seen: boolean;
  choice: string | null;
  updated: Date | null;
  submitted: Date | null;
  revision: number | null;
  request: string | null;
  verdict: string | null;
  eligible: boolean | null;
  pointsPaid: number;
};
export class GameError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function rows(
  sql: Sql | TransactionSql,
  user: string,
  session: string | null,
  mode: Mode,
  id?: string,
  history = false,
) {
  return sql<
    Row[]
  >`select i.id,r.mode,r.target_week::text target,r.closes_at closes,r.status,
 public.accepting_plays(r.status,r.opens_at,r.closes_at,statement_timestamp()) as open,
 i.points,i.answers,i.services,i.void_reason reason,rs.responses result,s.responses as base,p.choice,p.updated_at updated,p.submitted_at submitted,p.revision,
 p.request_id request,p.verdict,p.eligible,
 coalesce((select sum(delta)::int from public.ledger l where l.item_id=i.id and l.user_id=${user}),0) as "pointsPaid",
 coalesce(p.display_order,array(select x from unnest(i.candidates) x order by hashtextextended(x||i.id::text||${user},0))) candidates,
 exists(select from public.practice_runs pr cross join lateral jsonb_array_elements(pr.tasks) with ordinality task(t,n)
 join public.snapshots ps on ps.id=(task.t->>'target')::uuid
 where pr.owner_id=${session} and task.n<=cardinality(pr.choices)
 and ps.slug=i.slug and ps.week_start=r.target_week) seen,
 case when r.mode='prediction' then (select jsonb_agg(old.responses order by old.week_start desc)
 from (select distinct on(h.week_start) h.week_start,h.responses from public.snapshots h where h.slug=i.slug and h.status='valid'
 and h.week_start between r.base_week-21 and r.base_week-7 and h.responses->>'prompt'=s.responses->>'prompt'
 order by h.week_start desc,h.revision desc) old) end past
 from public.items i join public.rounds r on r.id=i.round_id join public.snapshots s on s.id=i.base_snapshot
 left join public.snapshots rs on rs.id=i.result_snapshot left join public.plays p on p.item_id=i.id and p.user_id=${user}
 where r.mode=${mode} and r.opens_at<=statement_timestamp() and r.status<>'scheduled'
 ${id ? sql`and i.id=${id}` : history ? sql`and p.choice is not null` : sql`and r.base_week <= (now() at time zone 'Asia/Seoul')::date and r.base_week+7 > (now() at time zone 'Asia/Seoul')::date`}
 order by r.target_week desc,i.slug`;
}

function view(row: Row) {
  const prediction = row.mode === "prediction";
  const totals = tally(row.base.services);
  const weeks = Array.from({ length: 4 }, (_, j) =>
    new Date(Date.parse(row.base.week) - j * 604800000)
      .toISOString()
      .slice(0, 10),
  ).reverse();
  const history = weeks.map((w) =>
    [row.base, ...(row.past ?? [])].find((s) => s.week === w),
  );
  const reveal = !prediction && !!row.choice;
  return {
    id: row.id,
    prompt: row.base.prompt,
    week: row.base.week,
    target: row.target,
    closes: row.closes.toISOString(),
    points: row.points,
    open: row.open,
    eligible: row.eligible ?? !row.seen,
    choice: row.choice,
    updated: row.updated?.toISOString(),
    submitted: row.submitted?.toISOString(),
    revision: row.revision ?? 0,
    state:
      row.status === "void"
        ? "void"
        : row.verdict === "pending"
          ? row.open
            ? "saved"
            : row.status === "pending"
              ? "delayed"
              : "closed"
          : row.verdict,
    paid: row.pointsPaid,
    ...(prediction && row.choice && row.reason ? { reason: row.reason } : {}),
    ...(prediction &&
    row.result &&
    row.choice &&
    ["hit", "miss"].includes(row.verdict ?? "")
      ? {
          actual: row.candidates.map((id) => ({
            name: totals.find((t) => t.id === id)!.name,
            count:
              tally(
                row.result!.services.filter((s) => row.services.includes(s.id)),
              ).find((t) => t.id === id)?.count ?? 0,
            correct: row.answers.includes(id),
          })),
          resultSource:
            "https://www.genrank.com/ko-kr/q/" +
            row.base.slug +
            "?week=" +
            row.target,
        }
      : {}),
    weeks: prediction ? weeks : [],
    options: row.candidates.map((id) => {
      const entry = totals.find((t) => t.id === id)!;
      return {
        id,
        name: entry.name,
        ...(prediction
          ? {
              trend: history.map((h) =>
                h
                  ? (tally(h.services).find((t) => t.id === id)?.count ?? 0)
                  : null,
              ),
            }
          : {}),
        ...(reveal
          ? { count: entry.count, correct: row.answers.includes(id) }
          : {}),
      };
    }),
    ...(reveal
      ? {
          evidence: evidence(row.base.services, row.candidates),
          matches: matchingServices(
            row.base.services.filter((s) => row.services.includes(s.id)),
            row.candidates,
            row.choice!,
          ),
        }
      : {}),
    ...(prediction || reveal
      ? {
          source:
            "https://www.genrank.com/ko-kr/q/" +
            row.base.slug +
            "?week=" +
            row.base.week,
          serviceCount: row.base.services.length,
        }
      : {}),
  };
}
export type GameItem = ReturnType<typeof view>;
export async function list(
  db: Sql | TransactionSql,
  user: string,
  session: string | null,
  mode: Mode,
  id?: string,
  history = false,
) {
  return (await rows(db, user, session, mode, id, history)).map(view);
}

export async function submit(
  sql: TransactionSql,
  player: Player,
  session: string | null,
  mode: Mode,
  id: string,
  input: Submission,
) {
  const uid = player.id;
  await sql`select pg_advisory_xact_lock(hashtextextended(${uid}||${id},1))`;
  const [row] = await rows(sql, uid, session, mode, id);
  if (!row) throw new GameError(404, "문항이 없습니다.");
  if (!row.candidates.includes(input.optionId))
    throw new GameError(400, "보기를 다시 선택해 주세요.");
  if (row.request === input.requestId) {
    if (row.choice !== input.optionId)
      throw new GameError(409, "이미 처리한 요청입니다.");
    return view(row);
  }
  if (row.choice && mode === "quiz") return view(row);
  if (!row.open || (row.verdict && row.verdict !== "pending"))
    throw new GameError(409, "접수가 마감되었습니다.");
  if (row.seen)
    throw new GameError(409, "이미 연습한 문제는 득점할 수 없습니다.");
  if (input.revision !== (row.revision ?? 0))
    throw new GameError(409, "다른 화면에서 수정했습니다. 새로고침해 주세요.");
  if (row.choice) {
    await sql`update public.plays set choice=${input.optionId},request_id=${input.requestId},revision=revision+1,updated_at=statement_timestamp()
 where user_id=${uid} and item_id=${id}`;
  } else {
    // The local Supabase instance has no OAuth identities. Mirror the verified UUID only.
    if (!process.env.VERCEL_ENV)
      await sql`insert into auth.users(id) values(${uid}) on conflict(id) do nothing`;
    if (!process.env.VERCEL_ENV)
      await sql`insert into public.profiles(id,nickname) values(${uid},${player.nickname}) on conflict(id) do nothing`;
    const hit = mode === "quiz" && row.answers.includes(input.optionId);
    await sql`insert into public.plays(user_id,item_id,choice,display_order,eligible,verdict,request_id)
 values(${uid},${id},${input.optionId},${row.candidates},true,${mode === "prediction" ? "pending" : hit ? "hit" : "miss"},${input.requestId})`;
    if (hit)
      await sql`insert into public.ledger(user_id,item_id,version,delta,target_week,reason) values(${uid},${id},1,${row.points},${row.target},'quiz')`;
  }
  return (await list(sql, uid, session, mode, id))[0];
}
