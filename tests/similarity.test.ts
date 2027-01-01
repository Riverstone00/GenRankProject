import { expect, test } from "vitest";
import { matchingServices, compare, type Answer } from "../lib/similarity";
function answer(n: number, ids = ["a", "a", "b", "c"]): Answer {
  const base = {
    week: "2026-12-27",
    measured: "",
    prompt: "문항 " + n,
    slug: "q" + n,
    category: "topic",
    version: "1",
    missing: [],
    services: ids.map((id, i) => ({
      id: String(i),
      name: "AI" + i,
      text: "",
      entities: [
        { id, name: id, rank: 2 },
        { id: "z", name: "z", rank: 1 },
      ],
    })),
  };
  return {
    mode: "quiz",
    submitted: new Date(n),
    choice: "a",
    verdict: "miss",
    base,
    result: base,
    services: ["0", "1", "2", "3"],
    candidates: ["a", "b", "c", "d"],
    week: base.week,
  };
}
test("Single answer excludes tied and duplicate services even on a miss", () => {
  const a = answer(1);
  const services = a.base.services;
  services[2].entities.push({ id: "a", name: "a", rank: 2 });
  expect(
    matchingServices([...services, services[1]], a.candidates!, a.choice),
  ).toEqual({ compared: 2, total: 4, names: ["AI0"] });
});
const all = (a: Answer[]) => compare(a, "all", "all");
test("T11 threshold, shared leaders and examples", () => {
  const rows = Array.from({ length: 10 }, (_, i) =>
    answer(i, i < 7 ? undefined : ["b", "b", "a", "c"]),
  );
  expect(all(rows.slice(1)).leaders).toEqual([]);
  const d = all(rows);
  expect(d.leaders).toEqual(["AI0", "AI1"]);
  expect(d.stats[0].hits).toBe(7);
  expect(d.stats[0].matches.map((x) => x.slug)).toEqual(["q6", "q5", "q4"]);
  expect(d.stats[0].misses).toHaveLength(3);
  expect(compare(rows, "quiz", "other").count).toBe(0);
});
test("T12 unanimous, missing, tied, invalid and absent ranks", () => {
  const rows = [
    answer(0, ["a", "a", "a", "a"]),
    answer(1),
    answer(2),
    answer(3),
    answer(4),
  ];
  rows[1].base.services.pop();
  rows[2].base.services[0].entities.push({ id: "b", name: "b", rank: 2 });
  rows[3].base.services[0].entities[0].rank = null;
  rows[4].base.services[0].entities = [];
  const r = all(rows);
  expect(r.count).toBe(0);
  expect(Object.keys(r.excluded)).toHaveLength(5);
});
test("T13 first valid submission per question and target, separate modes", () => {
  const forecast: Answer = { ...answer(1), mode: "prediction", choice: "b" };
  const quiz = { ...answer(1), submitted: new Date(10) };
  const rows = [
    quiz,
    forecast,
    { ...answer(1), submitted: new Date(0), verdict: "void" },
    { ...answer(2), result: null, verdict: "pending" },
  ];
  expect(all(rows).count).toBe(1);
  expect(all(rows).stats[0].name).toBe("AI2");
  expect(compare(rows, "quiz", "topic").stats[0].name).toBe("AI0");
  expect(compare(rows, "prediction", "all").count).toBe(1);
});
test("changing group restarts counts and all-way ties have no leader", () => {
  const a = answer(0);
  a.services = ["x", "y"];
  const r = all([
    a,
    ...Array.from({ length: 10 }, (_, i) => ({
      ...answer(i + 1),
      choice: "d",
    })),
  ]);
  expect(r.count).toBe(10);
  expect(r.tied).toBe(true);
  expect(r.leaders).toEqual([]);
});
