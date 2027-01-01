import { makeItem, type Snapshot, type Service } from "./genrank/m1";
export type Answer = {
  mode: "quiz" | "prediction";
  week: string;
  submitted: Date;
  choice: string;
  verdict: string;
  base: Snapshot;
  result: Snapshot | null;
  services: string[] | null;
  candidates: string[] | null;
};
type Example = {
  week: string;
  prompt: string;
  slug: string;
  category: string;
  mine: string;
  first: string;
  mode: Answer["mode"];
};
export const minimum = 10;
function first(service: Service, options: string[]) {
  const rows = service.entities.filter((e) => options.includes(e.id));
  if (!rows.length) return { error: "보기 중 추천 없음" } as const;
  if (rows.some((e) => !Number.isInteger(e.rank) || Number(e.rank) <= 0))
    return { error: "추천 순서 불명확" } as const;
  const rank = Math.min(...rows.map((e) => Number(e.rank)));
  const winners = new Set(rows.filter((e) => e.rank === rank).map((e) => e.id));
  if (winners.size !== 1) return { error: "첫 추천 동률" } as const;
  return { id: [...winners][0] } as const;
}
// A single round can show the available evidence even when the 12-week
// comparison requires excluding the entire question.
export function matchingServices(
  services: Service[],
  options: string[],
  choice: string,
) {
  const unique = services.filter(
    (s) => services.filter((x) => x.id === s.id).length === 1,
  );
  const valid = unique
    .map((s) => ({ name: s.name, ...first(s, options) }))
    .filter((s) => s.id);
  return {
    compared: valid.length,
    total: new Set(services.map((s) => s.id)).size,
    names: valid.filter((s) => s.id === choice).map((s) => s.name),
  };
}
export function compare(input: Answer[], mode: string, category: string) {
  const models = (a: Answer) =>
    [...new Set(a.services ?? a.base.services.map((s) => s.id))].sort();
  const valid = (a: Answer) =>
    ["hit", "miss", "free"].includes(a.verdict) && a.result;
  const latest = input
    .filter(valid)
    .sort(
      (a, b) => b.week.localeCompare(a.week) || +b.submitted - +a.submitted,
    )[0];
  const group = latest ? models(latest) : [];
  const stats = group.map((id) => ({
    id,
    name: latest?.result?.services.find((s) => s.id === id)?.name ?? id,
    hits: 0,
    matches: [] as Example[],
    misses: [] as Example[],
  }));
  const seen = new Set<string>(),
    excluded: Record<string, number> = {};
  function skip(reason: string) {
    excluded[reason] = (excluded[reason] ?? 0) + 1;
  }
  let count = 0;
  for (const a of [...input].sort((a, b) => +a.submitted - +b.submitted)) {
    if (
      (mode !== "all" && a.mode !== mode) ||
      (category !== "all" && a.base.category !== category)
    )
      continue;
    const result = a.result;
    if (!valid(a) || !result) {
      skip(a.verdict === "void" ? "무효" : "미정산");
      continue;
    }
    const key = a.week + "/" + a.base.slug;
    if (seen.has(key)) {
      skip("중복 답안");
      continue;
    }
    seen.add(key);
    if (JSON.stringify(models(a)) !== JSON.stringify(group)) {
      skip("다른 서비스 그룹");
      continue;
    }
    const options =
      a.candidates ??
      makeItem(a.base, "quiz")?.candidates.map((o) => o.id) ??
      [];
    const picks: string[] = [];
    let reason = "";
    for (const id of group) {
      const services = result.services.filter((s) => s.id === id);
      if (services.length !== 1) {
        reason = "서비스 응답 누락 또는 중복";
        break;
      }
      const pick = first(services[0], options);
      if (pick.error) {
        reason = pick.error;
        break;
      }
      picks.push(pick.id);
    }
    if (reason) {
      skip(reason);
      continue;
    }
    if (new Set(picks).size < 2) {
      skip("모든 AI가 같은 후보 추천");
      continue;
    }
    count++;
    const names = new Map(
      a.base.services.flatMap((s) =>
        s.entities.map((e) => [e.id, e.name] as const),
      ),
    );
    stats.forEach((s, i) => {
      const match = picks[i] === a.choice;
      if (match) s.hits++;
      const examples = match ? s.matches : s.misses;
      examples.unshift({
        week: a.week,
        prompt: a.base.prompt,
        slug: a.base.slug,
        category: a.base.category,
        mode: a.mode,
        mine: names.get(a.choice) ?? a.choice,
        first: names.get(picks[i]) ?? picks[i],
      });
      examples.sort((x, y) => y.week.localeCompare(x.week));
      examples.length = Math.min(examples.length, 3);
    });
  }
  stats.sort((a, b) => b.hits - a.hits);
  const tied = count > 0 && stats.every((s) => s.hits === stats[0].hits);
  const leaders =
    count < minimum || tied
      ? []
      : stats.filter((s) => s.hits === stats[0].hits).map((s) => s.name);
  return { count, minimum, leaders, tied, stats, excluded };
}
