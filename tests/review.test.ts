import { expect, test } from "vitest";
import { aggregate, type Regional } from "../lib/review/aggregate";
import { combine, ranked } from "../lib/review/questions";
import data from "../lib/review/sample.json";
test("7-region reference sample", () => {
  const cafe = combine(data.samples.filter((s) => s.kind === "cafes"));
  expect(cafe.total).toBe(42);
  expect(cafe.counts).toMatchObject({ 디저트: 40, 콘센트: 0 });
  expect(
    combine(data.samples.filter((s) => s.kind === "dining")).counts,
  ).toMatchObject({ "혼밥|혼자": 19, "1인분|일인분": 4 });
});
test("rarity changes order and stage excludes tasting", () => {
  const { counts } = combine(data.samples.filter((s) => s.kind === "cafes"));
  expect(ranked("cafes", 1, 4, counts)[0].term).toBe("콘센트");
  expect(ranked("cafes", 1, 4, { ...counts, 콘센트: 38 })[0].term).toBe(
    "노트북",
  );
  expect(ranked("cafes", 1, 3, counts)[0].term).toContain("유아");
  expect(ranked("dining", 1, 0, counts).every((q) => q.stage < 2)).toBe(true);
});
test("same model and same place count once; stale and empty records excluded", () => {
  const week = "2026-12-27";
  const entity = { id: "x", name: "x", role: "answer" };
  const row = {
    week_start: week,
    status: "ok",
    measured_at: week,
    response_text: "디저트",
    model_id: "1",
    entities: [entity, entity],
  };
  const raw: Regional = {
    week_start: week,
    question: { region_id: "id", status: "active", slug: "x" },
    meta: { week_start: week, language: "ko", scope: "regional" },
    responses: [
      row,
      { ...row, model_id: "2" },
      { ...row, model_id: "3" },
      { ...row, measured_at: "2026-12-28", response_text: "콘센트" },
      { ...row, model_id: "4", response_text: " " },
      { ...row, model_id: "5", week_start: "2026-12-20" },
    ],
  };
  expect(aggregate(raw, "x", week)).toMatchObject({
    total: 3,
    counts: { 디저트: 2, 콘센트: 1 },
    places: [{ count: 3 }],
  });
  expect(() => aggregate(raw, "x", "2026-12-20")).toThrow();
});
test("place evidence breaks ties within the visitor's purpose", () => {
  const counts = { 콘센트: 0, 노트북: 1, 디저트: 5, "조용|소음": 2 };
  expect(ranked("cafes", 1, 4, counts, ["노트북"])[0].term).toBe("노트북");
  expect(
    ranked("cafes", 1, 4, counts, ["디저트"]).some((q) => q.term === "디저트"),
  ).toBe(false);
});
