import type { Snapshot, Service } from "./m1";

type Question = {
  slug: string;
  status: string;
  region_id: string | null;
  text: string;
  replaced_by: string | null;
};
type Result = {
  meta: {
    week_start: string;
    measured_at: string;
    methodology_version: string;
    language: string;
    scope: string;
  };
  week_start: string;
  question: Question & { categories: string[] };
  models: { model_id: string; name: string }[];
  responses: {
    model_id: string;
    status: string;
    week_start: string;
    response_text: string;
    entities: { role: string; id: string; name: string; rank?: number }[];
  }[];
};

const active = (q: Question) =>
  q.status === "active" && !q.replaced_by && q.region_id === null;
export class RetiredQuestion extends Error {}
export function normalize(
  data: Result,
  category: string,
  slug: string,
  week?: string,
): Snapshot {
  const { meta, question, models, responses } = data;
  if (
    question?.slug === slug &&
    meta?.language === "ko" &&
    meta.scope === "national" &&
    (!week || meta.week_start === week) &&
    (question.status === "retired" || question.replaced_by)
  )
    throw new RetiredQuestion("질문 폐지 또는 대체");
  if (
    meta.language !== "ko" ||
    meta.scope !== "national" ||
    !active(question) ||
    !question.categories.includes(category) ||
    question.slug !== slug ||
    !question.text ||
    !meta.measured_at ||
    !meta.methodology_version ||
    data.week_start !== meta.week_start ||
    new Date(meta.week_start).getUTCDay() !== 0 ||
    (week && week !== meta.week_start)
  )
    throw new Error("질문 또는 측정 주 확인 필요");
  const services: Service[] = [];
  const missing: string[] = [];
  if (
    !models.length ||
    new Set(models.map((m) => m.model_id)).size !== models.length
  )
    throw new Error("서비스 목록 확인 필요");
  for (const { model_id: id, name } of models) {
    const rows = responses.filter(
      (r) =>
        r.model_id === id &&
        r.week_start === meta.week_start &&
        r.status === "ok",
    );
    const row = rows[0];
    if (rows.length !== 1 || !Array.isArray(row.entities)) {
      missing.push(id);
      continue;
    }
    const entries = row.entities.filter((e) => e.role === "answer");
    if (entries.some((e) => !e.id || !e.name)) {
      missing.push(id);
      continue;
    }
    services.push({
      id,
      name,
      text: row.response_text ?? "",
      entities: entries.map((e) => ({
        id: e.id,
        name: e.name,
        rank: Number.isInteger(e.rank) && e.rank! > 0 ? e.rank! : null,
      })),
    });
  }
  return {
    slug,
    category,
    prompt: question.text,
    week: meta.week_start,
    version: meta.methodology_version,
    measured: meta.measured_at,
    services,
    missing,
  };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export function genrank(key: string, request = fetch, sleep = wait) {
  let remaining = Infinity;
  async function get<T>(path: string, week?: string): Promise<T> {
    if (!key) throw new Error("GenRank 키를 설정하세요.");
    const url = new URL("https://www.genrank.com/api/v2/" + path);
    url.searchParams.set("language", "ko");
    if (week) url.searchParams.set("week", week);
    for (let n = 0; n < 3; n++) {
      if (remaining <= 0) throw new Error("호출 한도 소진. 기존 자료 유지");
      const r = await request(url, {
        headers: { Authorization: "Bearer " + key },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }).catch(() => null);
      if (r) {
        remaining = Math.min(
          ...[
            "x-ratelimit-remaining",
            "x-quota-remaining",
            "x-quota-month-remaining",
          ].map((k) => Number(r.headers.get(k) ?? Infinity)),
        );
        if (r.ok) return r.json();
        if (r.status === 401)
          throw new Error("관리자 확인 필요: GenRank 인증 실패");
        if (r.status !== 429 && r.status < 500)
          throw new Error("GenRank HTTP " + r.status);
      }
      const retry = r?.headers.get("retry-after");
      const delay = retry
        ? Number.isFinite(+retry)
          ? +retry * 1000
          : Date.parse(retry) - Date.now()
        : 0;
      if (delay > 60000)
        throw new Error("재시도 가능 시각까지 수집 보류: " + retry);
      if (n < 2) await sleep(Math.max(delay || 0, 1000 * 2 ** n));
      if (
        r?.status === 429 &&
        retry &&
        Number(r.headers.get("x-ratelimit-remaining")) === 0 &&
        !["x-quota-remaining", "x-quota-month-remaining"].some(
          (h) => r.headers.get(h) === "0",
        )
      )
        remaining = 1;
    }
    throw new Error("수집 지연. 기존 자료 유지");
  }
  return {
    regional(slug: string, week: string) {
      return get<import("../review/aggregate").Regional>(
        "questions/" + encodeURIComponent(slug) + "/results",
        week,
      );
    },
    async questions(category: string) {
      const data = await get<{ questions: Question[] }>(
        "categories/" + encodeURIComponent(category) + "/questions",
      );
      return data.questions.filter(active);
    },
    async results(category: string, slug: string, week?: string) {
      return normalize(
        await get<Result>(
          "questions/" + encodeURIComponent(slug) + "/results",
          week,
        ),
        category,
        slug,
        week,
      );
    },
  };
}
