"use client";
import { useState } from "react";
import {
  Coffee,
  Utensils,
  Check,
  Copy,
  RotateCcw,
  ChevronRight,
  Plus,
  PenLine,
  ArrowUpRight,
} from "lucide-react";
import type sample from "@/lib/review/sample.json";
import {
  combine,
  ranked,
  stages,
  purposes,
  type Kind,
} from "@/lib/review/questions";
import s from "./review.module.css";

type Answer = { original: string; text: string; stage: number };
export default function Editor({
  data,
  initial,
}: {
  data: typeof sample;
  initial: { kind?: string; region: string; place?: string };
}) {
  const [kind, setKind] = useState<Kind>(
      initial.kind === "dining" ? "dining" : "cafes",
    ),
    [region, setRegion] = useState(initial.region),
    [query, setQuery] = useState(""),
    [place, setPlace] = useState(initial.place ?? "");
  const [stage, setStage] = useState(1),
    [purpose, setPurpose] = useState(0),
    [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({}),
    [own, setOwn] = useState(""),
    [notice, setNotice] = useState("");
  const [event, setEvent] = useState(""),
    [gift, setGift] = useState("");
  const rows = data.samples.filter((r) => r.kind === kind);
  const here = rows.find((r) => r.region === region);
  const sources = here ? [here] : rows;
  const { counts, total } = combine(sources);
  const picked = here?.places.find((e) => e.id === place);
  const list = ranked(kind, stage, purpose, counts, picked?.topics),
    q = list[index % list.length];
  const term = q.term.replaceAll("|", " 또는 ");
  const sourceUrl = (slug: string) =>
    "https://www.genrank.com/ko-kr/q/" + slug + "?week=" + data.week;
  const date = data.week.replaceAll("-", ".");
  const matches =
    here?.places
      .filter((e) => e.name.includes(query.trim()) && query.trim())
      .slice(0, 5) ?? [];

  const body = [...Object.values(answers).map((a) => a.text.trim()), own.trim()]
    .filter(Boolean)
    .join(" ");
  const prefix = stage === 1 ? "주문하고 기다리며 남기는 글입니다. " : "";
  const draft = body
    ? (event === "yes" && gift.trim() ? gift.trim() + "\n" : "") + prefix + body
    : "";
  const ready =
    !!draft && (event === "no" || (event === "yes" && !!gift.trim()));
  function reset() {
    if (
      (body || gift) &&
      !window.confirm("이 방문에서 작성한 내용을 지우고 다시 시작할까요?")
    )
      return false;
    setQuery("");
    setPlace("");
    setAnswers({});
    setIndex(0);
    setOwn("");
    setEvent("");
    setGift("");
    setNotice("");
    return true;
  }
  function select(text: string) {
    const next = { ...answers };
    const previous = next[q.term];
    if (
      previous &&
      previous.text !== previous.original &&
      !window.confirm("직접 수정한 문장을 바꿀까요?")
    )
      return;
    if (next[q.term]?.original === text) delete next[q.term];
    else next[q.term] = { original: text, text, stage: q.stage };
    setAnswers(next);
  }
  async function copy() {
    if (!ready) return;
    try {
      await navigator.clipboard.writeText(draft);
      setNotice("초안을 복사했어요.");
    } catch {
      const el = document.querySelector<HTMLTextAreaElement>("#draft");
      el?.focus();
      el?.select();
      setNotice("선택한 글을 직접 복사해 주세요.");
    }
  }
  function changeStage(i: number) {
    const valid = Object.entries(answers).filter(([, a]) => a.stage <= i);
    if (
      valid.length < Object.keys(answers).length &&
      !window.confirm("이 시점에 맞지 않는 답변은 지울까요?")
    )
      return;
    setAnswers(Object.fromEntries(valid));
    setIndex(0);
    setStage(i);
  }
  return (
    <main
      className={s.page}
      onClickCapture={() => setNotice("")}
      onChange={() => setNotice("")}
    >
      <div className={s.top}>
        <b>
          <PenLine aria-hidden />
          빈칸리뷰
        </b>
        <button
          onClick={() => {
            if (reset()) {
              setRegion("");
              setStage(1);
              setPurpose(0);
            }
          }}
        >
          <RotateCcw size={16} />새 방문
        </button>
      </div>
      <div className={s.intro}>
        <h1>
          리뷰, <span>뭐라고 쓰지?</span>
        </h1>
        <p>직접 본 것 하나만 골라도 첫 문장이 완성돼요.</p>
      </div>
      <div className={s.columns}>
        <div>
          <div className={s.kinds}>
            {(["cafes", "dining"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => {
                  if (kind !== k && reset()) {
                    setKind(k);
                    setPurpose(0);
                  }
                }}
              >
                {k === "cafes" ? <Coffee /> : <Utensils />}
                {k === "cafes" ? "카페" : "음식점"}
              </button>
            ))}
          </div>
          <div className={s.row}>
            <label>
              방문 시점
              <select
                value={stage}
                onChange={(e) => changeStage(+e.target.value)}
              >
                {stages.map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              방문 목적
              <select
                value={purpose}
                onChange={(e) => {
                  setPurpose(+e.target.value);
                  setIndex(0);
                }}
              >
                {purposes.slice(0, kind === "cafes" ? 5 : 4).map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details className={s.place}>
            <summary>
              {picked?.name || here?.label || "지역과 가게 선택"} · 선택 사항
            </summary>
            <label>
              지역
              <select
                value={region}
                onChange={(e) => {
                  if (reset()) setRegion(e.target.value);
                }}
              >
                <option value="">전체 지역</option>
                {rows.map((r) => (
                  <option key={r.region} value={r.region}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            {here && (
              <>
                <label>
                  상호
                  <input
                    value={query}
                    readOnly={!!picked}
                    placeholder="가게 이름 없이도 쓸 수 있어요"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                {matches.map((e) => (
                  <button
                    key={e.id}
                    aria-pressed={e.id === place}
                    onClick={() => {
                      if (place !== e.id && reset()) {
                        setPlace(e.id);
                        setQuery(e.name);
                      }
                    }}
                  >
                    {e.name}
                  </button>
                ))}
                {query.trim() && !matches.length && (
                  <p>일치하는 후보가 없어요. 지역 질문으로 계속할 수 있어요.</p>
                )}
                {picked && (
                  <p>
                    {picked.name} · 이 지역 질문에서 AI {picked.count}곳이
                    언급했어요.{" "}
                    {here && (
                      <a
                        className={s.direct}
                        href={sourceUrl(here.slug)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        GenRank.com 원문 · {date} ↗
                      </a>
                    )}
                    <button
                      onClick={() => {
                        if (reset()) setPlace("");
                      }}
                    >
                      선택 해제
                    </button>
                  </p>
                )}
              </>
            )}
            <p>
              이 시안은 지역별 추천 기록을 참고해요. 방문 지점은 직접 확인해
              주세요.
            </p>
          </details>
          <section id="prompt" tabIndex={-1} className={s.question}>
            <div className={s.tag}>
              빈칸 채우기{" "}
              <span>
                {(index % list.length) + 1} / {list.length}
              </span>
            </div>
            <progress
              aria-label="질문 순서"
              value={(index % list.length) + 1}
              max={list.length}
            />
            <h2 aria-live="polite" aria-atomic="true">
              {q.ask}
            </h2>
            {q.options.map((t) => (
              <button
                className={s.option}
                key={t}
                onClick={() => select(t)}
                aria-pressed={answers[q.term]?.original === t}
              >
                <i>{answers[q.term]?.original === t && <Check size={16} />}</i>
                {t}
              </button>
            ))}
            <div className={s.actions}>
              <a href="#draft">{body ? "초안 확인하기" : "직접 쓰기"}</a>
              <button
                className={s.next}
                onClick={() => {
                  setIndex(index + 1);
                  document.getElementById("prompt")?.focus();
                }}
              >
                다음
                <ChevronRight size={18} />
              </button>
            </div>
            <div className={s.source}>
              <p>
                {here?.label ?? rows.length + "개 지역"} 추천 답변 {total}개
                {counts[q.term]
                  ? ` 중 ${counts[q.term]}개에서 ‘${term}’ 표현을 찾았어요.`
                  : `에서 ‘${term}’ 표현은 한 번도 나오지 않았어요.`}
              </p>
              {picked && (
                <p>
                  {picked.topics.some((t) => t === q.term)
                    ? picked.name + " 이름과 이 표현이 같은 줄에 등장했어요."
                    : "매장별 근거가 부족해 지역 자료를 참고했어요."}
                </p>
              )}
              <div>출처: GenRank.com · {date}</div>
              <div
                className={s.links}
                role="group"
                aria-label="지역별 GenRank 원문"
              >
                {sources.map((r) => (
                  <a
                    key={r.slug}
                    target="_blank"
                    rel="noreferrer"
                    href={sourceUrl(r.slug)}
                    aria-label={r.label + " GenRank 원문"}
                  >
                    {r.label}
                    {here ? " 원문" : ""}
                    <ArrowUpRight size={13} aria-hidden />
                  </a>
                ))}
              </div>
              {sources.length > 1 && (
                <details key={q.term} className={s.breakdown}>
                  <summary>지역별 집계 보기</summary>
                  <p>‘{term}’ 포함 답변 수 / 전체 답변 수</p>
                  {sources.map((r) => (
                    <div key={r.slug}>
                      <span>{r.label}</span>
                      <span>
                        {combine([r]).counts[q.term] ?? 0} / {r.total}
                      </span>
                    </div>
                  ))}
                </details>
              )}
            </div>
          </section>
        </div>
        <aside className={s.sheet}>
          <div className={s.tag}>
            내 리뷰 <span>{draft.length}자</span>
          </div>
          <textarea
            id="draft"
            readOnly
            value={draft}
            aria-label="리뷰 초안"
            placeholder="고른 답변이 여기에 한 줄씩 쌓여요."
          />
          {Object.entries(answers).map(([key, a], i) => (
            <div key={key} className={s.edit}>
              <input
                aria-label={"문장 " + (i + 1) + " 수정"}
                value={a.text}
                maxLength={250}
                onChange={(e) =>
                  setAnswers({
                    ...answers,
                    [key]: { ...a, text: e.target.value },
                  })
                }
              />
              <button
                aria-label={"문장 " + (i + 1) + " 삭제"}
                onClick={() => {
                  const next = { ...answers };
                  delete next[key];
                  setAnswers(next);
                }}
              >
                삭제
              </button>
            </div>
          ))}
          <label>
            <Plus size={16} />
            직접 한 줄 추가
            <input
              value={own}
              onChange={(e) => setOwn(e.target.value)}
              maxLength={400}
              placeholder="직접 경험한 내용을 적어 주세요"
            />
          </label>
          <fieldset>
            <legend>리뷰 이벤트에 참여하나요?</legend>
            {[
              ["no", "아니요"],
              ["yes", "참여해요"],
            ].map(([v, l]) => (
              <button
                key={v}
                aria-pressed={event === v}
                onClick={() => setEvent(v)}
              >
                {l}
              </button>
            ))}
          </fieldset>
          {event === "yes" && (
            <label>
              실제 혜택과 제공 조건
              <input
                value={gift}
                onChange={(e) => setGift(e.target.value)}
                placeholder="받았거나 받을 혜택을 밝혀 주세요"
              />
            </label>
          )}
          <button className={s.copy} disabled={!ready} onClick={copy}>
            <Copy size={18} />
            초안 복사
          </button>
          <small role="status">
            {notice || "게시 전 내용을 확인하세요. 새로고침하면 지워져요."}
          </small>
          <a className={s.back} href="#prompt">
            질문으로 돌아가기 ↑
          </a>
        </aside>
      </div>
      <nav className={s.directory} aria-label="업종별 근거">
        <strong>GenRank 추천 답변 살펴보기</strong>
        <a href="/review/category/cafes" target="_blank" rel="noreferrer">
          카페 기록 ↗
        </a>
        <a href="/review/category/dining" target="_blank" rel="noreferrer">
          음식점 기록 ↗
        </a>
      </nav>
    </main>
  );
}
