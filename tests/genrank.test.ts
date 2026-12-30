import { expect, test, vi } from "vitest";
import { genrank, normalize } from "../lib/genrank/api";
import {
  makeItem,
  grade,
  present,
  tally,
  type Snapshot,
} from "../lib/genrank/m1";

const week = "2026-12-20";
const next = "2026-12-27";
function snapshot(rows: string[], date = week): Snapshot {
  return {
    slug: "fixture",
    category: "test",
    prompt: "?",
    week: date,
    measured: date,
    version: "1",
    missing: [],
    services: rows.map((row, i) => ({
      id: String(i),
      name: String(i),
      text: "",
      entities: [...row].map((id, j) => ({ id, name: id, rank: j + 1 })),
    })),
  };
}

test("T02 counts a service once even on repeated mentions", () => {
  const s = snapshot(["AAA", "B", "B"]);
  expect(
    tally([...s.services, s.services[0]]).map((c) => [c.id, c.count]),
  ).toEqual([
    ["B", 2],
    ["A", 1],
  ]);
  expect(makeItem(s, "quiz")).toBeNull();
});
test("T03 joint winners only in predictions", () => {
  const rows = ["ABCD", "ABCD", "ABCD", "ABCD", "ABC", "AB"];
  expect(makeItem(snapshot(rows), "quiz")).toBeNull();
  const item = makeItem(snapshot(rows), "prediction")!;
  for (const id of ["A", "B"])
    expect(grade(item, snapshot(rows, next), id)).toMatchObject({
      status: "hit",
      answers: ["A", "B"],
    });
  expect(grade(item, snapshot(rows, next), "C").status).toBe("miss");
});
test("T04 frozen ID tie break, new models and outsiders cannot win", () => {
  const item = makeItem(snapshot(["EDCBA", "A", "A", "B"]), "prediction")!;
  expect(item.candidates.map((o) => o.id)).toEqual(["A", "B", "C", "D"]);
  const result = snapshot(["EA", "EB", "EC", "EC", "A"], next);
  expect(grade(item, result, "C")).toMatchObject({
    status: "hit",
    answers: ["C"],
  });
  expect(() => grade(item, result, "E")).toThrow();
});
test("T07/T09 wrong week, missing service, expired and zero votes", () => {
  const base = snapshot(["ABCD", "A", "A", "B"]);
  const item = makeItem(base, "prediction")!;
  expect(grade(item, base, "A").status).toBe("pending");
  const partial = snapshot(["A", "A", "B"], next);
  expect(grade(item, partial, "A").status).toBe("pending");
  expect(grade(item, partial, "A", true).status).toBe("void");
  expect(grade(item, snapshot(["E", "", "", ""], next), "A").status).toBe(
    "void",
  );
  expect(grade(makeItem(base, "quiz")!, base, "A")).toMatchObject({
    status: "hit",
    answers: ["A"],
  });
});
test("normalization separates no mentions, missing responses and reference entities", () => {
  const data = {
    meta: {
      language: "ko",
      scope: "national",
      week_start: week,
      measured_at: week,
      methodology_version: "1",
    },
    question: {
      slug: "q",
      text: "?",
      categories: ["c"],
      status: "active",
      region_id: null,
      replaced_by: null,
    },
    week_start: week,
    models: ["a", "b", "c"].map((model_id) => ({ model_id, name: model_id })),
    responses: [
      {
        model_id: "a",
        week_start: week,
        status: "ok",
        response_text: "A",
        entities: [],
      },
      {
        model_id: "b",
        week_start: week,
        status: "ok",
        response_text: "AB",
        entities: [
          { role: "answer", id: "B", name: "B" },
          { role: "source", id: "A", name: "A" },
        ],
      },
    ],
  };
  const s = normalize(data, "c", "q", week);
  expect(s.missing).toEqual(["c"]);
  expect(s.services[0].entities).toEqual([]);
  expect(s.services[1].entities).toEqual([{ id: "B", name: "B", rank: null }]);
  expect(() => normalize(data, "c", "q", next)).toThrow();
});
test("T16 bounded retry, empty category and quota exhaustion", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "2" } }),
    )
    .mockResolvedValueOnce(
      Response.json(
        { questions: [] },
        { headers: { "x-quota-remaining": "0" } },
      ),
    );
  const sleep = vi.fn().mockResolvedValue(undefined);
  const api = genrank("fixture", request, sleep);
  expect(await api.questions("c")).toEqual([]);
  expect(sleep).toHaveBeenCalledWith(2000);
  await expect(api.questions("c")).rejects.toThrow(/한도/);
  expect(request).toHaveBeenCalledTimes(2);
});
test("T15 public options are shuffled without counts, answers or evidence", () => {
  const item = makeItem(snapshot(["ABCD", "A", "A", "B"]), "quiz")!;
  const view = present(item, () => 0);
  expect(view.options.map((c) => c.id)).toEqual(["B", "C", "D", "A"]);
  expect(item.candidates[0].id).toBe("A");
  expect(Object.keys(view).sort()).toEqual(["mode", "options", "slug", "week"]);
  expect(Object.keys(view.options[0]).sort()).toEqual(["id", "name"]);
});
