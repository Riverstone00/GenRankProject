export type Entity = { id: string; name: string; rank: number | null };
export type Service = {
  id: string;
  name: string;
  entities: Entity[];
  text: string;
};
export type Snapshot = {
  slug: string;
  prompt: string;
  category: string;
  week: string;
  measured: string;
  version: string;
  services: Service[];
  missing: string[];
};

export function tally(services: Service[]) {
  const totals = new Map<string, { id: string; name: string; count: number }>();
  const seen = new Map<string, Set<string>>();
  for (const service of services) {
    const ids = seen.get(service.id) ?? new Set<string>();
    seen.set(service.id, ids);
    for (const { id, name } of service.entities) {
      if (ids.has(id)) continue;
      ids.add(id);
      const row = totals.get(id) ?? { id, name, count: 0 };
      row.count++;
      totals.set(id, row);
    }
  }
  return [...totals.values()].sort(
    (a, b) => b.count - a.count || (a.id < b.id ? -1 : 1),
  );
}

export function makeItem(base: Snapshot, mode: "quiz" | "prediction") {
  const models = [...new Set(base.services.map((s) => s.id))];
  const options = tally(base.services).slice(0, 4);
  if (
    models.length < 4 ||
    options.length < 4 ||
    new Set(options.map((o) => o.name)).size < 4
  )
    return null;
  if (mode === "quiz" && options[0].count === options[1].count) return null;
  const target = new Date(base.week);
  if (mode === "prediction") target.setUTCDate(target.getUTCDate() + 7);
  return {
    slug: base.slug,
    week: target.toISOString().slice(0, 10),
    mode,
    models,
    candidates: options.map(({ id, name }) => ({ id, name })),
  };
}

export type Item = NonNullable<ReturnType<typeof makeItem>>;
export function grade(
  item: Item,
  result: Snapshot,
  choice: string,
  expired = false,
) {
  if (!item.candidates.some((o) => o.id === choice))
    throw new Error("invalid choice");
  const services = result.services.filter((s) => item.models.includes(s.id));
  if (
    item.slug !== result.slug ||
    result.week !== item.week ||
    new Set(services.map((s) => s.id)).size !== item.models.length
  ) {
    return { status: expired ? "void" : "pending" } as const;
  }
  const votes = new Map(tally(services).map((row) => [row.id, row.count]));
  const counts = item.candidates.map((o) => ({
    ...o,
    count: votes.get(o.id) ?? 0,
  }));
  const max = Math.max(...counts.map((c) => c.count));
  const winners = counts.filter((c) => c.count === max);
  if (!max || (item.mode === "quiz" && winners.length !== 1))
    return { status: "void" } as const;
  const names = winners.map((w) => w.name);
  const explanation =
    winners.length === 1
      ? `보기 중 가장 많이 언급된 대상은 ${names[0]}입니다. ${item.models.length}개 서비스 중 ${max}곳이 언급했습니다.`
      : `${names.join(", ")} 공동 1위입니다. 각각 ${item.models.length}개 서비스 중 ${max}곳이 언급했습니다.`;
  return {
    status: winners.some((w) => w.id === choice) ? "hit" : "miss",
    counts,
    answers: winners.map((w) => w.id),
    explanation,
  } as const;
}

// Never send the frequency-sorted candidates or model list before submission.
export function present(item: Item, random = Math.random) {
  const options = item.candidates.map(({ id, name }) => ({ id, name }));
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { slug: item.slug, week: item.week, mode: item.mode, options };
}
