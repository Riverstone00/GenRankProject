import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { localDatabase } from "../lib/official/database";
import { list, submit, GameError } from "../lib/official/game";
import { weekProgress } from "../lib/official/week";
const db = localDatabase();
const player = {
  id: randomUUID(),
  nickname: "test-" + randomUUID().slice(0, 10),
};
const session = randomUUID();
const rollback = new Error("rollback");
async function check() {
  await db.begin(async (sql) => {
    const quizzes = await list(sql, player.id, null, "quiz");
    const forecasts = await list(sql, player.id, null, "prediction");
    const q = quizzes[0],
      p = forecasts[0];
    assert(q?.open && p?.open, "run rounds:local first");
    assert(!JSON.stringify(quizzes).includes("correct"));
    assert(!quizzes.some((q) => q.evidence || q.source));
    assert(
      !forecasts.some(
        (f) => f.evidence || f.options.some((o) => o.correct !== undefined),
      ),
    );
    assert(p.options[0].trend?.length === 4);
    const [answer] =
      await sql`select answers[1] as winner,base_snapshot from public.items where id=${q.id}`;
    const hit = {
      optionId: answer.winner,
      requestId: randomUUID(),
      revision: 0,
    };
    await sql`insert into public.practice_runs(owner_id,mode,tasks,choices) values(${session},'quiz',${sql.json([{ target: answer.base_snapshot }])},array['a'])`;
    await assert.rejects(
      submit(sql, player, session, "quiz", q.id, hit),
      GameError,
    );
    assert.equal((await submit(sql, player, null, "quiz", q.id, hit)).paid, 10);
    assert.equal((await submit(sql, player, null, "quiz", q.id, hit)).paid, 10);
    const request = {
      optionId: p.options[0].id,
      revision: 0,
      requestId: randomUUID(),
    };
    const saved = await submit(sql, player, null, "prediction", p.id, request);
    assert.equal(saved.paid, 0);
    assert.equal(saved.revision, 1);
    const edit = {
      optionId: p.options[1].id,
      revision: 1,
      requestId: randomUUID(),
    };
    await submit(sql, player, null, "prediction", p.id, edit);
    await assert.rejects(
      submit(sql, player, null, "prediction", p.id, request),
      GameError,
    );
    const [restored] = await list(sql, player.id, null, "prediction", p.id);
    assert.equal(restored.choice, edit.optionId);
    assert.equal(restored.revision, 2);
    assert.deepEqual(restored.options, p.options);
    assert.equal(
      (await list(sql, randomUUID(), null, "prediction", p.id))[0].choice,
      null,
    );
    const [ledger] =
      await sql`select count(*)::int n,sum(delta)::int score from public.ledger where user_id=${player.id}`;
    assert.equal(ledger.n, 1);
    assert.equal(ledger.score, 10);
    const progress = await weekProgress(sql, player.id);
    assert.deepEqual(
      progress.map((r) => [r.mode, r.submitted, r.score]),
      [
        ["prediction", 1, 0],
        ["quiz", 1, 10],
      ],
    );
    assert(
      (await weekProgress(sql, randomUUID())).every(
        (r) => r.submitted === 0 && r.score === 0,
      ),
    );
    const [times] =
      await sql`select public.accepting_plays(status,opens_at,closes_at,closes_at-interval '1 second') as before,
 public.accepting_plays(status,opens_at,closes_at,closes_at) as deadline,
 to_char(closes_at at time zone 'Asia/Seoul','D HH24:MI:SS') as kst from public.rounds where id=(select round_id from public.items where id=${p.id})`;
    assert(times.before && !times.deadline && times.kst === "1 00:00:00");
    await sql`update public.rounds set status='closed' where id=(select round_id from public.items where id=${p.id})`;
    await assert.rejects(
      submit(sql, player, null, "prediction", p.id, {
        ...request,
        requestId: randomUUID(),
        revision: 2,
      }),
      GameError,
    );
    throw rollback;
  });
}
check()
  .catch((e) => {
    if (e !== rollback) {
      console.error(e.message, e.stack?.split("\n").slice(1, 4));
      process.exitCode = 1;
    } else console.log("Official transaction checks passed and rolled back.");
  })
  .finally(() => db.end());
