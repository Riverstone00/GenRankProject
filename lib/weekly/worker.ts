import type { Sql, TransactionSql } from "postgres";
import { genrank, RetiredQuestion } from "../genrank/api";
import type { Snapshot } from "../genrank/m1";
import { forecastPool, quizPool, openRounds } from "./open";
import { settleRound } from "./settle";

const practiceOnly = [
  "music-streaming-apps-ko",
  "entertainment-musicstreaming-best-general-3",
];
const categories: Record<string, string> = {
  "music-streaming": "software-entertainment-musicstreaming",
  "entertainment-musicstreaming": "software-entertainment-musicstreaming",
  "food-coffee": "products-food-coffee",
  "coffee-brands": "products-food-coffee",
  "gaming-pc": "content-gaming-pc",
  "electronics-phones": "products-electronics-phones",
};
export async function prepare(tx: TransactionSql) {
  const [clock] =
    await tx`select (today-extract(dow from today)::int)::text week from (select (now() at time zone 'Asia/Seoul')::date today)d`;
  await tx`update public.rounds set status=case when mode='quiz' then 'settled' else 'closed' end
 where status='open' and closes_at<=statement_timestamp() and mode in ('quiz','prediction')`;
  for (const slug of [...quizPool, ...forecastPool, ...practiceOnly]) {
    const category = categories[slug.split("-").slice(0, 2).join("-")];
    await tx`insert into public.weekly_jobs(week_start,slug,category)
 values(${clock.week},${slug},${category}) on conflict do nothing`;
  }
  await tx`insert into public.weekly_jobs(week_start,slug,category)
 select r.target_week,i.slug,q.category_key from public.rounds r join public.items i on i.round_id=r.id
 join public.questions q using(slug) where r.mode='prediction' and r.status in ('closed','pending') and r.closes_at<=now()
 and i.result_snapshot is null and i.void_reason is null on conflict do nothing`;
  await tx`update public.weekly_jobs j set state='ready',issue=null,lease=null where j.state='waiting'
 and exists(select from public.snapshots s where s.slug=j.slug and s.week_start=j.week_start and s.status='valid'
 and s.responses->>'week'=j.week_start::text and s.responses->>'slug'=j.slug and not exists(
 select from public.items i join public.rounds r on i.round_id=r.id
 where r.mode='prediction' and r.target_week=j.week_start and i.slug=j.slug and r.status in ('closed','pending')
 and not (i.services <@ array(select v->>'id' from jsonb_array_elements(s.responses->'services') v))))`;
  return clock.week as string;
}

type Job = { week: string; slug: string; category: string; lease: string };
export async function claim(db: Sql | TransactionSql) {
  const [job] = await db<Job[]>`with next as (
 select j.week_start,j.slug from public.weekly_jobs j where j.state in ('waiting','collecting')
 and j.retry_at<=statement_timestamp() and j.week_start>=(now() at time zone 'Asia/Seoul')::date-6
 order by j.attempts,j.week_start,j.slug in ${db(practiceOnly)},j.slug for update skip locked limit 1)
 update public.weekly_jobs j set state='collecting',attempts=attempts+1,lease=gen_random_uuid(),retry_at=now()+interval '5 minutes'
 from next n where j.slug=n.slug and j.week_start=n.week_start returning j.week_start::text week,j.slug,j.category,j.lease`;
  return job;
}
export async function persist(tx: TransactionSql, job: Job, s: Snapshot) {
  if (s.week !== job.week || s.slug !== job.slug || s.category !== job.category)
    throw Error("Unexpected snapshot");
  const [lock] =
    await tx`select slug from public.weekly_jobs where lease=${job.lease} for update`;
  if (!lock) return;
  const [missing] =
    await tx`select 1 from public.items i join public.rounds r on i.round_id=r.id
 where i.slug=${s.slug} and r.target_week=${s.week} and r.mode='prediction' and r.status in ('closed','pending')
 and not(i.services <@ ${s.services.map((v) => v.id)}::text[]) limit 1`;
  const valid = !missing && !s.missing.length && s.services.length >= 4;
  await tx`insert into public.questions(slug,category_key,prompt,source_url)
 values(${s.slug},${s.category},${s.prompt},${"https://www.genrank.com/ko-kr/q/" + s.slug})
 on conflict(slug) do update set prompt=excluded.prompt,active=true`;
  const json = JSON.stringify(s);
  await tx`insert into public.snapshots(slug,week_start,measured_at,methodology,status,responses,revision)
 select ${s.slug},${s.week},${s.measured},${s.version},${valid ? "valid" : "pending"},${json}::text::jsonb,
 (select coalesce(max(revision),0)+1 from public.snapshots where slug=${s.slug} and week_start=${s.week})
 where not exists(select from public.snapshots where slug=${s.slug} and week_start=${s.week} and responses=${json}::text::jsonb)`;
  await tx`update public.weekly_jobs set state=${valid ? "ready" : "waiting"},lease=null,issue=${valid ? null : "incomplete"},
 retry_at=now()+interval '30 minutes' where lease=${job.lease}`;
}

export async function jobSummary(db: Sql | TransactionSql, week: string) {
  const [report] =
    await db`select count(*) filter(where state not in ('ready','retired'))::int waiting,
 count(*) filter(where state not in ('ready','retired') and slug not in ${db(practiceOnly)})::int blocking,
 count(*) filter(where issue='auth')::int auth from public.weekly_jobs where week_start=${week}`;
  return report;
}
export async function weekly(db: Sql, limit = 2) {
  const week = await db.begin(prepare);
  const api = genrank(process.env.GENRANK_API_KEY ?? "");
  let fetched = 0;
  for (let n = 0; n < limit; n++) {
    const job = await claim(db);
    if (!job) break;
    try {
      const data = await api.results(job.category, job.slug, job.week);
      await db.begin((tx) => persist(tx, job, data));
      fetched++;
    } catch (error) {
      if (error instanceof RetiredQuestion) {
        await db`update public.weekly_jobs set state='retired',lease=null,issue='retired' where lease=${job.lease}`;
        continue;
      }
      const message = error instanceof Error ? error.message : "";
      const auth = message.includes("인증") || message.includes("키를 설정");
      const throttled =
        message.includes("한도") || message.includes("재시도 가능");
      await db`update public.weekly_jobs set lease=null,state='waiting',issue=${auth ? "auth" : throttled ? "quota" : "not_ready"},
 retry_at=now()+interval '30 minutes' where lease=${job.lease}`;
      if (auth || throttled) break;
    }
  }
  const rounds =
    await db`select id from public.rounds where mode='prediction' and status in ('closed','pending') and closes_at<=now() order by target_week`;
  for (const r of rounds) await db.begin((tx) => settleRound(tx, r.id));
  const report = await jobSummary(db, week);
  const [block] =
    await db`select 1 from public.rounds where target_week=${week} and mode='prediction' and status in ('pending','closed')`;
  const [due] =
    await db`select now() >= (${week}::date::timestamp at time zone 'Asia/Seoul')+interval '48 hours' as expired`;
  if (!block && (report.blocking === 0 || due.expired)) {
    await db.begin(openRounds);
  }
  return {
    week,
    fetched,
    waiting: report.waiting,
    authIssues: report.auth,
    roundsChecked: rounds.length,
  };
}
