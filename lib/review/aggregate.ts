export const regions = {
  "seoul-jung": "을지로",
  "seoul-gangnam": "강남",
  "seoul-mapo": "마포",
  "busan-haeundae": "해운대",
  jeonju: "전주",
  jeju: "제주",
  "gg-suwon": "수원",
};
export const words = [
  "디저트",
  "콘센트",
  "좌석|자리",
  "조용|소음",
  "혼밥|혼자",
  "1인분|일인분",
  "웨이팅|대기",
  "키오스크",
  "테이블 간격",
  "유아 의자|아기 의자|유아의자|아기의자",
  "노트북",
  "가방",
  "맵기|매운",
  "주차",
];
type Row = {
  model_id: string;
  measured_at: string;
  status: string;
  week_start: string;
  response_text: string;
  entities: { id: string; name: string; role: string }[];
};
export type Regional = {
  week_start: string;
  meta: { language: string; scope: string; week_start: string };
  question: { slug: string; status: string; region_id: string };
  responses: Row[];
};
export function aggregate(a: Regional, slug: string, week: string) {
  if (
    a.meta.language !== "ko" ||
    a.meta.scope !== "regional" ||
    a.question.slug !== slug ||
    !a.question.region_id ||
    a.question.status !== "active" ||
    a.meta.week_start !== week ||
    a.week_start !== week
  )
    throw Error("지역·질문·주차 불일치 " + slug);
  const models = new Map<string, Row>();
  for (const r of a.responses) {
    if (
      r.status !== "ok" ||
      !r.response_text?.trim() ||
      !r.model_id ||
      r.week_start !== week ||
      !Number.isFinite(Date.parse(r.measured_at))
    )
      continue;
    const prev = models.get(r.model_id);
    if (!prev || Date.parse(prev.measured_at) < Date.parse(r.measured_at))
      models.set(r.model_id, r);
  }
  const rows = [...models.values()];
  if (rows.length < 3) throw Error("유효 답변 부족 " + slug);
  const places = new Map<
    string,
    { id: string; name: string; count: number; topics: string[] }
  >();
  for (const row of rows) {
    const seen = new Set<string>();
    for (const e of row.entities) {
      if (!e.id || !e.name || e.role !== "answer" || seen.has(e.id)) continue;
      seen.add(e.id);
      const entry = places.get(e.id) ?? {
        id: e.id,
        name: e.name,
        count: 0,
        topics: [] as string[],
      };
      entry.count++;
      // A same-line mention suggests a question, never a verified attribute.
      for (const line of row.response_text.split(/\r?\n/)) {
        if (
          e.name.length < 2 ||
          !line.includes(e.name) ||
          /[?？]|없|아니|불가|않|못|다면|경우/.test(line)
        )
          continue;
        if (
          row.entities.some(
            (other) =>
              other.id !== e.id && other.name && line.includes(other.name),
          )
        )
          continue;
        for (const word of words)
          if (
            !entry.topics.includes(word) &&
            word.split("|").some((t) => line.includes(t))
          )
            entry.topics.push(word);
      }
      places.set(e.id, entry);
    }
  }
  return {
    slug,
    total: rows.length,
    counts: Object.fromEntries(
      words.map((w) => [
        w,
        rows.filter((r) =>
          w.split("|").some((t) => r.response_text.includes(t)),
        ).length,
      ]),
    ),
    places: [...places.values()].sort((x, y) => y.count - x.count),
  };
}
