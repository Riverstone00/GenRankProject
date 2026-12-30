import { execFileSync } from "node:child_process";
import { genrank } from "../lib/genrank/api";
import { makeItem, tally, type Snapshot } from "../lib/genrank/m1";

// Local development only. Pass content through stdin, never through a shell.
function sql(input: string) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_GenRankProject",
      "psql",
      "-XqAt",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input, encoding: "utf8", maxBuffer: 8_000_000 },
  ).trim();
}
function save(s: Snapshot) {
  const payload = Buffer.from(JSON.stringify(s)).toString("base64");
  sql(`begin;
    create temporary table incoming on commit drop as
      select convert_from(decode('${payload}','base64'),'UTF8')::jsonb as d;
    insert into public.questions(slug,category_key,prompt,source_url)
      select d->>'slug',d->>'category',d->>'prompt','https://www.genrank.com/ko-kr/q/'||(d->>'slug') from incoming
      on conflict(slug) do update set prompt=excluded.prompt,active=true;
    insert into public.snapshots(slug,week_start,measured_at,methodology,status,responses,revision)
      select d->>'slug',(d->>'week')::date,(d->>'measured')::timestamptz,d->>'version',
        case when jsonb_array_length(d->'missing')=0 then 'valid' else 'pending' end,d,
        (select coalesce(max(revision),0)+1 from public.snapshots where slug=d->>'slug' and week_start=(d->>'week')::date)
      from incoming where not exists(select from public.snapshots where slug=d->>'slug'
        and week_start=(d->>'week')::date and responses=d);
    commit;`);
}

async function main() {
  const args = process.argv.slice(2);
  const refresh = args.includes("--refresh");
  const [category = "products-food-coffee", slug = "coffee-brands-ko", start] =
    args.filter((a) => a !== "--refresh");
  if (
    ![category, slug].every((s) => /^[a-z0-9-]+$/.test(s)) ||
    (start &&
      (!/^\d{4}-\d\d-\d\d$/.test(start) || new Date(start).getUTCDay() !== 0))
  )
    throw new Error("분야, 질문 slug, 일요일 날짜를 확인하세요.");
  const api = genrank(process.env.GENRANK_API_KEY ?? "");
  let checked = false;
  async function load(week?: string) {
    const cached =
      !refresh &&
      week &&
      sql(`select responses from public.snapshots where slug='${slug}' and week_start='${week}'
      and status='valid' and responses->>'category'='${category}' order by revision desc limit 1`);
    let data: Snapshot;
    if (cached) data = JSON.parse(cached);
    else {
      if (!checked) {
        const questions = await api.questions(category);
        if (!questions.some((q) => q.slug === slug))
          throw new Error("활성 질문이 없습니다.");
        checked = true;
      }
      data = await api.results(category, slug, week);
      save(data);
    }
    console.log(
      cached ? "cache" : "API",
      data.week,
      data.services.length,
      "services",
      data.missing.length,
      "missing",
      tally(data.services)
        .slice(0, 4)
        .map((c) => c.count),
      makeItem(data, "quiz") ? "quiz" : "skip",
    );
    return data;
  }
  const korea = new Date(Date.now() + 9 * 3600000);
  korea.setUTCDate(korea.getUTCDate() - korea.getUTCDay());
  const currentWeek = korea.toISOString().slice(0, 10);
  const latest = await load(start ?? currentWeek);
  const prev = new Date(latest.week);
  prev.setUTCDate(prev.getUTCDate() - 7);
  await load(prev.toISOString().slice(0, 10));
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "수집 실패");
  process.exitCode = 1;
});
