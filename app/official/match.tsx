"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  Clock3,
  Check,
  CircleCheck,
  CircleX,
  CircleMinus,
  ClockAlert,
} from "lucide-react";
import type { GameItem, Mode } from "@/lib/official/game";
import { FirstChoice } from "../first-choice";
import { Evidence } from "../evidence";
import { Account } from "../account";

const date = (s: string) => s.replaceAll("-", ".");
const time = (s: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(s));
const choiceName = (item: GameItem) =>
  item.options.find((o) => o.id === item.choice)?.name;
function status(item: GameItem, closed: boolean) {
  switch (item.state) {
    case "hit":
      return "적중 · " + item.paid + "점";
    case "miss":
      return "실패";
    case "void":
      return "무효";
    case "delayed":
      return "집계 지연";
    default:
      return closed ? "마감 · 집계 대기" : "접수 완료";
  }
}
function timer(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return (
    Math.floor(seconds / 86400) +
    "일 " +
    [
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((v) => String(v).padStart(2, "0"))
      .join(":")
  );
}
export function Match({
  mode,
  history = false,
}: {
  mode: Mode;
  history?: boolean;
}) {
  const predict = mode === "prediction";
  const path = history ? "/me/predictions" : predict ? "/predict" : "/official";
  const [items, setItems] = useState<GameItem[]>([]);
  const [state, setState] = useState<
    "loading" | "guest" | "profile" | "ready" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [clock, setClock] = useState(0);
  const [index, setIndex] = useState(0);
  const [option, setOption] = useState("");
  const [busy, setBusy] = useState(false);
  const current = items[index];
  const trendMax = Math.max(
    1,
    current?.serviceCount ?? 0,
    ...(current?.options.flatMap((o) => o.trend?.map((v) => v ?? 0) ?? []) ??
      []),
  );
  const closed = (item: GameItem) =>
    !item.open || Date.parse(item.closes) <= clock;
  const prompt = history
    ? "내 예측 내역"
    : predict
      ? "다음 주 예측"
      : "이번 주 공식 퀴즈";
  useEffect(() => {
    const ctrl = new AbortController();
    let timerId: ReturnType<typeof setInterval> | undefined;
    async function load() {
      try {
        const res = await fetch(
          "/api/rounds?mode=" + mode + (history ? "&history=1" : ""),
          { cache: "no-store", signal: ctrl.signal },
        );
        if (res.status === 401) return setState("guest");
        if (res.status === 403) return setState("profile");
        if (!res.ok) throw Error();
        const { items: all, now }: { items: GameItem[]; now: number } =
          await res.json();
        if (ctrl.signal.aborted) return;
        const start = performance.now();
        setClock(now);
        timerId = setInterval(
          () => setClock(now + performance.now() - start),
          1000,
        );
        const active = new URLSearchParams(location.search).get("item");
        const selected = all.findIndex((i) =>
          active ? i.id === active : !i.choice && i.eligible,
        );
        const at = Math.max(selected, 0);
        setItems(all);
        setIndex(at);
        setOption(all[at]?.choice ?? "");
        setState("ready");
      } catch {
        if (!ctrl.signal.aborted) setState("error");
      }
    }
    load();
    return () => {
      ctrl.abort();
      clearInterval(timerId);
    };
  }, [mode, history]);
  const question = useRef<HTMLHeadingElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  const focusAfter = useRef<"question" | "receipt" | null>(null);
  useEffect(() => {
    if (focusAfter.current === "question") question.current?.focus();
    if (focusAfter.current === "receipt") receipt.current?.focus();
    focusAfter.current = null;
  }, [index, items]);
  function select(n: number) {
    if (n === index) {
      question.current?.focus();
      return;
    }
    focusAfter.current = "question";
    setError("");
    setIndex(n);
    setOption(items[n].choice ?? "");
    window.history.replaceState(null, "", path + "?item=" + items[n].id);
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const endpoint = "/api/items/" + current.id;
      let r = await fetch(endpoint + (predict ? "/prediction" : "/answer"), {
        method: predict ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optionId: option,
          requestId: crypto.randomUUID(),
          revision: current.revision,
        }),
      }).catch(() => null);
      // A dropped response may still have committed. Read the item before allowing another write.
      const recovering = !r || r.status >= 500;
      if (!r || r.status >= 500)
        r = await fetch(endpoint + "?mode=" + mode, { cache: "no-store" });
      if (r.status === 401) {
        setState("guest");
        return;
      }
      if (r.status === 403) {
        setState("profile");
        return;
      }
      const data = await r.json();
      if (!r.ok) {
        setError(data.error);
        return;
      }
      if (recovering && !data.choice) {
        setError(
          "제출 기록이 없어요. 선택한 답을 확인하고 다시 제출해 주세요.",
        );
        return;
      }
      if (recovering && data.choice !== option)
        setError("저장된 답이 달라 서버에 기록된 선택을 표시했어요.");
      focusAfter.current = "receipt";
      setItems((old) => old.map((i) => (i.id === data.id ? data : i)));
      setOption(data.choice);
      window.history.replaceState(null, "", path + "?item=" + data.id);
    } catch {
      setError("저장 결과를 확인할 수 없습니다. 새로고침해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  const done = items.filter((i) => i.choice).length;
  const next = items.findIndex(
    (i, n) => n !== index && !i.choice && i.eligible,
  );
  const ready =
    current &&
    !closed(current) &&
    current.eligible &&
    (predict ? !current.choice || current.state === "saved" : !current.choice);
  const back = current ? path + "?item=" + current.id : path;
  return (
    <main className="sheet match">
      <div className="kicker">
        공식전 · 한국 시간
        <Link href={predict && !history ? "/me/predictions" : "/predict"}>
          {predict && !history ? "내 예측 내역" : "다음 주 예측"} ↗
        </Link>
      </div>
      <h1>{prompt}</h1>
      {state === "loading" && <p role="status">참여 정보를 불러오고 있어요.</p>}
      {state === "error" && (
        <button className="action" onClick={() => location.reload()}>
          다시 불러오기
        </button>
      )}
      {state === "guest" && (
        <section className="box">
          <h2>Google 로그인이 필요해요</h2>
          <p>
            공식전은 닉네임을 등록한 계정으로 참여할 수 있어요. 로그인 후 이
            화면으로 돌아옵니다.
          </p>
          <form method="post" action="/auth/google">
            <input type="hidden" name="next" value={back} />
            <button className="action wide">Google로 로그인</button>
          </form>
        </section>
      )}
      {state === "profile" && (
        <>
          <Account />
          <Link
            className="sub"
            href={back}
            onClick={(e) => {
              e.preventDefault();
              location.reload();
            }}
          >
            닉네임 등록 후 이어서 참여하기
          </Link>
        </>
      )}
      {state === "ready" && !current && (
        <p className="box">
          {history
            ? "아직 제출한 예측이 없어요."
            : "이번 주 문제를 준비하고 있어요. 잠시 후 다시 확인해 주세요."}
          {!history && (
            <Link className="sub" href="/replay">
              과거 회차 체험하기
            </Link>
          )}
        </p>
      )}
      {state === "ready" &&
        history &&
        items.map((i) => (
          <section key={i.id} className="box">
            <div className="kicker">
              {date(i.target)} 결과 주<span>{status(i, closed(i))}</span>
            </div>
            <h2>{i.prompt}</h2>
            <p>내 선택 · {choiceName(i)}</p>
            <small>최종 저장 {time(i.updated!)}</small>
            {i.reason && <p>{i.reason}</p>}
            {i.actual && (
              <details>
                <summary>결과와 지급 점수 · {i.paid}점</summary>
                <p>기준: {date(i.target)} · 게임 집계</p>
                {i.actual.map((o) => (
                  <p key={o.name}>
                    {o.name} · {o.count}곳 {o.correct && " · 정답"}
                  </p>
                ))}
                <a
                  className="source"
                  href={i.resultSource}
                  target="_blank"
                  rel="noreferrer"
                >
                  GenRank 질문 원문 ↗
                </a>
              </details>
            )}
            {!closed(i) && (
              <Link href={"/predict?item=" + i.id} className="sub">
                예측 수정하기
              </Link>
            )}
          </section>
        ))}
      {state === "ready" && !history && current && (
        <>
          <section className="deadline">
            <b>
              <Clock3 size={18} />
              {closed(current)
                ? "접수 마감"
                : timer(Date.parse(current.closes) - clock) + " 남음"}
            </b>
            <small>{time(current.closes)} 마감</small>
          </section>
          <div className="roundLine">
            <b>
              {done} / {items.length} 제출
            </b>
            <span>
              {predict
                ? "적중 시 " + current.points + "점 · 제출 시 0점"
                : "획득 " +
                  items.reduce((a, b) => a + b.paid, 0) +
                  "점 · 정답당 " +
                  current.points +
                  "점"}
            </span>
          </div>
          <div className="steps" role="group" aria-label="문제 이동">
            {items.map((i, n) => (
              <button
                key={i.id}
                disabled={busy}
                aria-label={`${n + 1}번 문제, ${i.choice ? "제출 완료" : "미제출"}`}
                aria-current={n === index ? "step" : undefined}
                onClick={() => select(n)}
              >
                {n + 1}
                {i.choice && (
                  <span className="step-check" aria-hidden="true">
                    <Check size={12} strokeWidth={3.5} />
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="hint">
            기준: {date(current.week)}
            {predict ? " → 예측 대상: " + date(current.target) : ""}
          </p>
          <h2 ref={question} tabIndex={-1}>
            {current.prompt}
          </h2>
          {!current.choice && (
            <p>
              {predict
                ? "다음 주에 가장 많은 AI 서비스가 언급할 대상을 고르세요. 공동 1위도 적중으로 인정해요."
                : "보기 중 가장 많은 AI 서비스가 언급한 대상은 무엇인가요? 제출 후에는 변경할 수 없어요."}
            </p>
          )}
          {predict && (
            <p className="hint">
              최근 4주 언급 수 · 게임 집계 · ‘–’는 자료 없음
            </p>
          )}
          {!current.eligible && (
            <p role="alert">
              연습에서 이미 해설을 본 문항이라 득점할 수 없어요.
            </p>
          )}
          <fieldset
            disabled={!ready || busy}
            className="stack"
            aria-label="공식전 보기"
          >
            {current.options.map((o, n) => (
              <label className="pick" key={o.id}>
                <input
                  type="radio"
                  name="answer"
                  checked={option === o.id}
                  onChange={() => setOption(o.id)}
                />
                <strong>{String.fromCharCode(65 + n)}</strong>
                <span>
                  <b>{o.name}</b>
                  {predict && current.choice === o.id && (
                    <span className="saved-label">저장됨</span>
                  )}
                  {o.trend && (
                    <span className="trend">
                      {o.trend.map((v, j) => (
                        <span key={j}>
                          <small>
                            {current.weeks[j].slice(5).replace("-", "/")}
                          </small>
                          <span className="trend-value">
                            {v === null ? (
                              <span aria-label="자료 없음">–</span>
                            ) : (
                              <>
                                <span className="trend-meter" aria-hidden>
                                  <span
                                    style={{
                                      height: (v / trendMax) * 100 + "%",
                                    }}
                                  />
                                </span>
                                {v}곳
                              </>
                            )}
                          </span>
                        </span>
                      ))}
                    </span>
                  )}
                  {o.count !== undefined && (
                    <small>
                      {o.count}곳 {o.correct ? " · 정답" : ""}
                      {current.choice === o.id ? " · 내 선택" : ""}
                    </small>
                  )}
                </span>
                <i aria-hidden>
                  <Check size={16} strokeWidth={3} />
                </i>
              </label>
            ))}
          </fieldset>
          {predict && current.source && (
            <details className="trend-links">
              <summary>측정 주별 GenRank 원문</summary>
              {current.weeks.map(
                (week, i) =>
                  current.options.some((o) => o.trend?.[i] != null) && (
                    <a
                      key={week}
                      href={current.source!.split("?")[0] + "?week=" + week}
                      target="_blank"
                      rel="noreferrer"
                      className="source"
                    >
                      {date(week)} ↗
                    </a>
                  ),
              )}
            </details>
          )}
          {!predict && current.source && (
            <a
              className="source"
              target="_blank"
              rel="noreferrer"
              href={current.source}
            >
              GenRank 질문 원문 ↗
            </a>
          )}
          {current.choice && (
            <div
              key={current.id + current.updated}
              ref={receipt}
              tabIndex={-1}
              className="receipt"
              data-state={current.state}
              role="status"
            >
              <b>
                {current.state === "miss" ? (
                  <CircleX size={20} aria-hidden />
                ) : current.state === "void" ? (
                  <CircleMinus size={20} aria-hidden />
                ) : current.state === "delayed" ? (
                  <ClockAlert size={20} aria-hidden />
                ) : (
                  <CircleCheck size={20} aria-hidden />
                )}
                {predict
                  ? status(current, closed(current))
                  : current.state === "hit"
                    ? "정답 · +" + current.paid + "점"
                    : "오답 · 0점"}
              </b>
              <p>내 선택 · {choiceName(current)}</p>
              {predict ? (
                <small>
                  최초 접수 {time(current.submitted!)}
                  <br />
                  최종 저장 {time(current.updated!)}{" "}
                  {!closed(current) && "· 마감 전까지 수정 가능"}
                </small>
              ) : (
                <p>
                  게임 집계 1위 · {current.options.find((o) => o.correct)?.name}
                  <br />
                  AI 서비스 {current.serviceCount}곳 중{" "}
                  {current.options.find((o) => o.correct)?.count}곳이
                  언급했어요.
                </p>
              )}
            </div>
          )}
          {current.matches && (
            <FirstChoice
              key={current.id}
              matches={current.matches}
              week={date(current.week)}
              path="/official"
            />
          )}
          {current.evidence && current.source && (
            <Evidence rows={current.evidence} source={current.source} />
          )}
          {error && <p role="alert">{error}</p>}
          {predict && current.choice && ready && current.choice !== option && (
            <p className="hint" role="status">
              아직 변경 사항을 저장하지 않았어요.
            </p>
          )}
          {ready && (
            <button
              className="action wide"
              onClick={save}
              disabled={busy || !option || option === current.choice}
            >
              {busy
                ? "저장 중…"
                : predict
                  ? current.choice
                    ? "예측 수정 저장"
                    : "예측 제출하기"
                  : "정답 제출하기"}
            </button>
          )}
          {current.choice && next >= 0 && (
            <button
              className="action wide"
              disabled={busy}
              onClick={() => select(next)}
            >
              다음 문제 <ArrowRight />
            </button>
          )}
          {done === items.length && !predict && (
            <div className="round-finish">
              <h3>이번 주 퀴즈를 모두 풀었어요</h3>
              <div>
                <Link href="/leaderboard">내 순위 확인</Link>
                <Link href="/me/similarity">나와 닮은 AI</Link>
              </div>
            </div>
          )}
          {done === items.length && (
            <Link
              className={predict ? "sub" : "action wide"}
              href={predict ? "/me/predictions" : "/predict"}
            >
              {predict ? "내 예측 내역 보기" : "다음 주 예측하기"}
            </Link>
          )}
        </>
      )}
      <Link className="sub" href="/categories">
        점수 없이 연습하기
      </Link>
    </main>
  );
}
