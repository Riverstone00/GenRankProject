import "server-only";
import { createClient } from "./supabase/server";

async function practiceUser(readOnly = false) {
  const client = await createClient(readOnly);
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

export async function completedReplay(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const user = await practiceUser(true);
  if (!user) return new Map<string, string>();
  const rows = await db<
    { base_id: string; target_id: string }[]
  >`select base_id,target_id from public.replay_completed where user_id=${user} and base_id in ${db(ids)}`;
  return new Map(rows.map((row) => [row.base_id, row.target_id]));
}
import postgres from "postgres";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { grade, makeItem, present, type Snapshot } from "./genrank/m1";

export const topics: Record<string, string> = {
  "products-food-coffee": "커피",
  "content-gaming-pc": "PC 게임",
  "products-electronics-phones": "스마트폰",
  "software-entertainment-musicstreaming": "음악 스트리밍",
};
export const dateLabel = (week: string) => week.replaceAll("-", ".");
const db = postgres({
  host: "127.0.0.1",
  port: 54322,
  database: "postgres",
  user: "postgres",
  password: process.env.PRACTICE_DB_PASSWORD,
  max: 3,
  idle_timeout: 10,
  connect_timeout: 3,
});
type Row = { id: string; responses: Snapshot };
type Mode = "quiz" | "prediction";
type Task = {
  base: string;
  target: string;
  prior: string | null;
  order: string[];
};
type Run = { id: string; mode: Mode; tasks: Task[]; choices: string[] };
const after = (s: string, n: number) =>
  new Date(Date.parse(s) + n * 86400000).toISOString().slice(0, 10);
export async function catalog() {
  if (!process.env.PRACTICE_DB_PASSWORD || process.env.VERCEL) return [];
  try {
    const rows = await db<
      Row[]
    >`select distinct on(s.week_start,s.slug) s.id,s.responses from public.snapshots s join public.questions q using(slug) where q.active and not exists (
 select from public.items i join public.rounds r on r.id=i.round_id where i.slug=s.slug and r.target_week=s.week_start
 and r.mode in ('quiz','prediction') and r.status in ('scheduled','open','closed','pending')
) and s.status='valid' and s.responses ? 'services' order by s.week_start desc,s.slug,s.revision desc`;
    return rows.filter((r) => Object.hasOwn(topics, r.responses.category));
  } catch {
    return [];
  }
}
export function available(rows: Row[], mode: Mode, week: string) {
  return rows.flatMap(({ id, responses: base }) => {
    if (base.week !== week) return [];
    const item = makeItem(base, mode);
    if (!item) return [];
    const find = (n: number) =>
      rows.find(
        (r) =>
          r.responses.slug === base.slug &&
          r.responses.prompt === base.prompt &&
          r.responses.week === after(week, n),
      );
    const target = find(mode === "quiz" ? 0 : 7);
    if (!target) return [];
    return [
      {
        id,
        base,
        item,
        target: target.id,
        prior: find(mode === "quiz" ? -7 : 0)?.id ?? null,
      },
    ];
  });
}
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
async function owner(create = false) {
  const store = await cookies();
  const id = store.get("practice-session")?.value;
  if (id && uuid.test(id)) return id;
  if (!create) notFound();
  const key = crypto.randomUUID();
  store.set("practice-session", key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 86400,
  });
  return key;
}
export async function begin(mode: Mode, week: string, categories: string[]) {
  const rows = await catalog();
  if (mode === "quiz" && week !== rows[0]?.responses.week) return null;
  const tasks = available(rows, mode, week)
    .filter((r) => categories.includes(r.base.category))
    .map((r) => ({
      base: r.id,
      target: r.target,
      prior: r.prior,
      order: present(r.item).options.map((o) => o.id),
    }));
  if (!tasks.length) return null;
  const session = await owner(true);
  await db`delete from public.practice_runs where expires_at<now()`;
  const user = await practiceUser();
  const [run] =
    await db`insert into public.practice_runs(owner_id,mode,tasks,player_id) values(${session},${mode},${db.json(tasks)},${user}) returning id`;
  return run.id as string;
}
export async function loadPlay(id: string, index: number) {
  if (
    process.env.VERCEL ||
    !process.env.PRACTICE_DB_PASSWORD ||
    !uuid.test(id) ||
    !Number.isInteger(index) ||
    index < 0
  )
    notFound();
  const session = await owner();
  const [run] = await db<
    Run[]
  >`select id,mode,tasks,choices from public.practice_runs where id=${id} and owner_id=${session} and expires_at>now()`;
  if (!run || index > run.choices.length || !run.tasks[index]) notFound();
  const task = run.tasks[index];
  const rows = await db<
    Row[]
  >`select id,responses from public.snapshots where id in (${task.base},${task.target},${task.prior})`;
  const find = (key: string | null) =>
    rows.find((r) => r.id === key)?.responses;
  const base = find(task.base)!,
    target = find(task.target)!,
    prior = find(task.prior);
  const item = makeItem(base, run.mode)!;
  const options = task.order.map(
    (key) => item.candidates.find((o) => o.id === key)!,
  );
  return {
    session,
    mode: run.mode,
    base,
    target,
    prior,
    item,
    options,
    choice: run.choices[index],
    total: run.tasks.length,
  };
}
export async function record(id: string, index: number, choice: string) {
  const play = await loadPlay(id, index);
  if (!play.options.some((o) => o.id === choice)) return false;
  if (!play.choice) {
    const user = await practiceUser();
    await db`with submitted as (
      update public.practice_runs set player_id=case when player_id=${user} then player_id end,
      choices=array_append(choices,${choice}::text)
      where id=${id} and owner_id=${play.session} and cardinality(choices)=${index} and expires_at>now()
      returning tasks, choices, player_id, mode
    )
    , saved_quiz as (
        insert into public.free_quiz_answers(user_id,snapshot_id,choice)
        select player_id,(tasks->(${index}::int)->>'base')::uuid,${choice}
        from submitted where mode='quiz' and player_id is not null
        on conflict do nothing
      )
      insert into public.replay_completed(user_id,base_id,target_id)
    select player_id,(task->>'base')::uuid,(task->>'target')::uuid
    from submitted, jsonb_array_elements(tasks) task
    where mode='prediction' and player_id=${user} and cardinality(choices)=jsonb_array_length(tasks)
    on conflict do nothing`;
  }
  return true;
}
export function evaluate(play: Awaited<ReturnType<typeof loadPlay>>) {
  if (!play.choice) notFound();
  return grade(play.item, play.target, play.choice, true);
}
