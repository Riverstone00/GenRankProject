import { localDatabase } from "../lib/official/database";
import { makeItem, tally, type Snapshot } from "../lib/genrank/m1";

const db = localDatabase();
const quizPool = [
  "food-coffee-best-decaf-coffee",
  "gaming-pc-best-general-5",
  "electronics-phones-best-general-3",
];
const forecastPool = [
  "coffee-brands-ko",
  "gaming-pc-best-general-2",
  "electronics-phones-best-general-2",
];
async function open() {
  await db.begin(async (sql) => {
    const [dates] =
      await sql`select (today-extract(dow from today)::int)::text as base,
 (today-extract(dow from today)::int+7)::text as target from (select (now() at time zone 'Asia/Seoul')::date today)d`;
    const rows = await sql<
      { id: string; responses: Snapshot }[]
    >`select distinct on(s.week_start,s.slug) s.id,s.responses
 from public.snapshots s join public.questions q using(slug)
 where s.status='valid' and q.active and week_start between ${dates.base}::date-21 and ${dates.base}::date
 order by s.week_start desc,s.slug,s.revision desc`;
    for (const mode of ["quiz", "prediction"] as const) {
      const quiz = mode === "quiz";
      const [round] =
        await sql`insert into public.rounds(mode,base_week,target_week,opens_at,closes_at,status,rules_version)
 values(${mode},${dates.base},${quiz ? dates.base : dates.target},now(),${dates.target}::date::timestamp at time zone 'Asia/Seoul','open','M1-v1')
 on conflict do nothing returning id`;
      if (!round) {
        console.log(mode, "already frozen");
        continue;
      }
      let count = 0;
      for (const slug of quiz ? quizPool : forecastPool) {
        const row = rows.find(
          (r) => r.responses.slug === slug && r.responses.week === dates.base,
        );
        if (!row) continue;
        const item = makeItem(row.responses, mode);
        if (!item) continue;
        const candidates = item.candidates.map((o) => o.id);
        if (!quiz) {
          const history = rows
            .map((r) => r.responses)
            .filter(
              (s) => s.slug === slug && s.prompt === row.responses.prompt,
            );
          const leaders = new Set<string>();
          for (const past of history) {
            const [a, b] = tally(past.services).filter((o) =>
              candidates.includes(o.id),
            );
            if (a && a.count > (b?.count ?? 0)) leaders.add(a.id);
          }
          if (history.length < 3 || leaders.size < 2) continue;
        }
        await sql`insert into public.items(round_id,slug,candidates,services,base_snapshot,result_snapshot,answers,points)
 values(${round.id},${slug},${candidates},${item.models},${row.id},${quiz ? row.id : null},${quiz ? [candidates[0]] : []},${quiz ? 10 : 20})`;
        count++;
      }
      if (!count) throw new Error("No qualifying items: " + mode);
      console.log(mode, dates.base, dates.target, count);
    }
  });
}
open()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
