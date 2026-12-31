import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { localDatabase } from "../lib/official/database";
import { settleRound } from "../lib/weekly/settle";
import { board } from "../lib/weekly/ranking";
import { practiceCatalog, currentPracticeWeek } from "../lib/practice-catalog";
import { quizPool } from "../lib/weekly/open";
import { claim, persist, prepare, jobSummary } from "../lib/weekly/worker";
import { list } from "../lib/official/game";
import { grade, makeItem } from "../lib/genrank/m1";

const db = localDatabase();
const stop = new Error("rollback fixtures");
async function test() {
  await db.begin(async (tx) => {
    const users = [randomUUID(), randomUUID(), randomUUID()];
    for (const user of users) {
      await tx`insert into auth.users(id) values(${user})`;
      await tx`insert into public.profiles(id,nickname) values(${user},${"test-" + user.slice(0, 8)})`;
    }
    // Reuse the archived API responses under isolated question IDs.
    for (const week of ["2026-12-13", "2026-12-20"]) {
      const [target, base] =
        await tx`select responses from public.snapshots where slug='coffee-brands-ko' and status='valid'
 and week_start in (${week}::date,${week}::date-7) order by week_start desc limit 2`;
      const prediction = makeItem(base.responses, "prediction")!;
      const choices = prediction.candidates.map((o) => o.id);
      const result = grade(prediction, target.responses, choices[0]);
      assert(result.answers?.length);
      const winner = result.answers[0];
      const [r] =
        await tx`insert into public.rounds(mode,base_week,target_week,opens_at,closes_at,status,rules_version)
 values('prediction','2099-01-04','2099-01-11',now()-interval '1 day','2099-01-11 00:00:00+09','open','M1-v1') returning id`;
      const [quiz] =
        await tx`insert into public.rounds(mode,base_week,target_week,opens_at,closes_at,status,rules_version)
 values('quiz',${week},${week},now()-interval '1 hour',now()+interval '1 hour','open','M1-v1') returning id`;
      for (let n = 0; n < 11; n++) {
        const slug = "test-" + randomUUID();
        await tx`insert into public.questions(slug,category_key,prompt,source_url) values(${slug},'test','fixture','https://www.genrank.com')`;
        const forecast = n < 4;
        const snapshot = async (s: typeof target.responses) => {
          const [a] =
            await tx`insert into public.snapshots(slug,week_start,measured_at,methodology,status,responses,collected_at)
 values(${slug},${s.week},now(),'test','valid',${tx.json({ ...s, slug })},(${s.week}::date::timestamp at time zone 'Asia/Seoul') + ${n === 3 ? 49 : 1} * interval '1 hour') returning id`;
          return a.id;
        };
        const prior = await snapshot(base.responses);
        const final =
          n === 3 && week.endsWith("13")
            ? null
            : await snapshot(target.responses);
        const [item] =
          await tx`insert into public.items(round_id,slug,candidates,services,base_snapshot,result_snapshot,answers,points)
 values(${forecast ? r.id : quiz.id},${slug},${choices},${prediction.models},${forecast ? prior : final},${forecast ? null : final},${forecast ? [] : [winner]},${forecast ? 20 : 10}) returning id`;
        for (const [ix, user] of users.entries()) {
          const hit = ix !== 2;
          await tx`insert into public.plays(user_id,item_id,choice,display_order,eligible,verdict)
 values(${user},${item.id},${hit ? winner : choices.find((c) => !result.answers!.includes(c))!},${choices},true,${forecast ? "pending" : hit ? "hit" : "miss"})`;
          if (!forecast && hit)
            await tx`insert into public.ledger(user_id,item_id,version,delta,target_week,reason) values(${user},${item.id},1,10,${week},'quiz')`;
        }
      }
      await tx`update public.rounds set status='settled' where id=${quiz.id}`;
      await tx`update public.rounds set opens_at=${week}::date-7,closes_at=${week}::date::timestamp at time zone 'Asia/Seoul',
 target_week=${week},base_week=${week}::date-7 where id=${r.id}`;
      // Simulate a crash after writes but before commit.
      await assert.rejects(
        tx.savepoint(async (sub) => {
          await settleRound(sub, r.id);
          throw Error("interrupt");
        }),
        /interrupt/,
      );
      assert.equal((await board(tx, week, "prediction", null)).rows.length, 0);
      assert.equal(await settleRound(tx, r.id), "settled");
      const first = await board(tx, week, "all", users[0]);
      assert.equal(await settleRound(tx, r.id), "skipped");
      assert.deepEqual(first, await board(tx, week, "all", users[0]));
      assert.deepEqual(
        first.rows.map((v) => v.rank),
        [1, 1, 3],
      );
      assert.deepEqual(
        first.rows.map((v) => v.score),
        [130, 130, 0],
      );
      assert(first.rows.every((v) => v.plays === 10));
      assert.equal(first.rows.filter((v) => v.mine).length, 1);
      assert.equal(
        (await board(tx, week, "prediction", null)).rows[0].score,
        60,
      );
      assert.equal((await board(tx, week, "quiz", null)).rows[0].score, 70);
      const settled = (
        await list(tx, users[0], null, "prediction", undefined, true)
      ).filter((i) => i.target === week);
      assert.equal(
        settled.filter((i) => i.state === "void" && i.reason).length,
        1,
      );
      assert.equal(settled.filter((i) => i.actual && i.paid === 20).length, 3);
      console.log(
        week,
        "rollback, retry, timeout, 130/130/0, rank 1/1/3 passed",
      );
    }
    const slug = "resume-" + randomUUID();
    await tx`insert into public.weekly_jobs(week_start,slug,category,retry_at) values((date_trunc('week',(now() at time zone 'Asia/Seoul')+interval '1 day')-interval '1 day')::date,${slug},'test',now()-interval '1 year')`;
    const job = await claim(tx);
    assert.equal(job.slug, slug);
    await tx`update public.weekly_jobs set retry_at=now()-interval '1 hour' where slug=${slug}`;
    const resumed = await claim(tx);
    assert.notEqual(job.lease, resumed.lease);
    const [sample] =
      await tx`select responses from public.snapshots where slug='coffee-brands-ko' order by week_start desc limit 1`;
    const snapshot = {
      ...sample.responses,
      week: job.week,
      slug,
      category: "test",
    };
    await persist(tx, job, snapshot);
    await assert.rejects(
      persist(tx, resumed, { ...snapshot, week: "2000-01-02" }),
    );
    assert.equal(
      (await tx`select id from public.snapshots where slug=${slug}`).length,
      0,
    );
    await persist(tx, resumed, snapshot);
    assert.equal(
      (await tx`select state from public.weekly_jobs where slug=${slug}`)[0]
        .state,
      "ready",
    );
    // Simulate the gap between collecting snapshots and publishing the new quiz.
    const current = await prepare(tx);
    await tx`update public.rounds set status='settled' where mode='quiz' and base_week=${current}`;
    const catalog = await practiceCatalog(tx);
    assert(
      !catalog.some(
        (row) =>
          row.responses.week === current &&
          quizPool.includes(row.responses.slug),
      ),
    );
    assert(
      catalog.some(
        (row) =>
          row.responses.week < current && quizPool.includes(row.responses.slug),
      ),
    );
    const currentOnly = await practiceCatalog(tx, "current");
    assert(currentOnly.every((row) => row.responses.week === current));
    assert.equal(
      await currentPracticeWeek(tx, ["software-entertainment-musicstreaming"]),
      currentOnly.find(
        (row) =>
          row.responses.category === "software-entertainment-musicstreaming",
      )?.responses.week,
    );
    const music =
      await tx`update public.weekly_jobs set state='waiting' where week_start=${current} and category='software-entertainment-musicstreaming' returning slug`;
    assert.equal(music.length, 2);
    const summary = await jobSummary(tx, current);
    assert.equal(summary.waiting - summary.blocking, 2);
    await tx`update public.weekly_jobs set state='waiting' where week_start=${current} and slug=${quizPool[0]}`;
    assert((await jobSummary(tx, current)).blocking > 0);
    console.log(
      "Publication gap protected; optional music jobs do not block official rounds.",
    );
    throw stop;
  });
}
test()
  .catch((e) => {
    if (e !== stop) {
      console.error(e.message, e.stack?.split("\n").slice(1, 4));
      process.exitCode = 1;
    } else console.log("Resume checks passed. Fixtures rolled back.");
  })
  .finally(() => db.end());
