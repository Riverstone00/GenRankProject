"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import type { report } from "@/lib/similarity-data";
type Report = Awaited<ReturnType<typeof report>>;
const date = (s: string) => s.replaceAll("-", ".");
export default function Similarity({
  topics,
  open,
}: {
  topics: Record<string, string>;
  open: string[];
}) {
  const [weeks, setWeeks] = useState("12"),
    [category, setCategory] = useState("all"),
    [mode, setMode] = useState("all");
  const [state, setState] = useState<Report | "guest" | "error" | null>(null);
  const [retry, reload] = useState(0);
  const query = new URLSearchParams({ weeks, category, mode }).toString();
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/me/similarity?" + query, {
      cache: "no-store",
      signal: ctrl.signal,
    })
      .then(async (r) => {
        const data =
          r.status === 401 ? "guest" : r.ok ? await r.json() : "error";
        if (!ctrl.signal.aborted) setState(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setState("error");
      });
    return () => ctrl.abort();
  }, [query, retry]);
  if (state === "guest")
    return (
      <form className="box" action="/auth/google" method="post">
        <b>내 선택과 가장 자주 일치한 AI는?</b>
        <p>
          로그인하고 퀴즈와 예측에 참여하세요. 비교 가능한 답안이 10개 모이면
          결과를 알려드려요.
        </p>
        <input type="hidden" name="next" value="/me/similarity" />
        <button className="action wide">Google로 로그인</button>
      </form>
    );
  return (
    <>
      <div className="sim-filters">
        <select
          aria-label="분석 기간"
          value={weeks}
          onChange={(e) => {
            setState(null);
            setWeeks(e.target.value);
          }}
        >
          {[12, 8, 4].map((n) => (
            <option key={n} value={n}>
              최근 {n}주
            </option>
          ))}
        </select>
        <select
          aria-label="분야"
          value={category}
          onChange={(e) => {
            setState(null);
            setCategory(e.target.value);
          }}
        >
          <option value="all">전체 분야</option>
          {Object.entries(topics).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="모드"
          value={mode}
          onChange={(e) => {
            setState(null);
            setMode(e.target.value);
          }}
        >
          <option value="all">전체 모드</option>
          <option value="quiz">퀴즈</option>
          <option value="prediction">예측</option>
        </select>
      </div>
      {!state ? (
        <p role="status">답안을 비교하고 있어요.</p>
      ) : state === "error" ? (
        <button
          className="sub"
          onClick={() => {
            setState(null);
            reload(retry + 1);
          }}
        >
          리포트 다시 불러오기
        </button>
      ) : (
        <Results
          key={query}
          data={state}
          topics={topics}
          open={open}
          mode={mode}
        />
      )}
    </>
  );
}
function Results({
  data: d,
  topics,
  open,
  mode,
}: {
  data: Report;
  topics: Record<string, string>;
  open: string[];
  mode: string;
}) {
  const total = Object.values(d.excluded).reduce((sum, n) => sum + n, 0);
  const pct = (n: number) => Number(((100 * n) / d.count).toFixed(1)) + "%";
  return (
    <>
      <section className="sim-head">
        <small>
          기준 주 · {date(d.start)} – {date(d.finish)}
        </small>
        {d.count < d.minimum ? (
          <>
            <h2>
              비교 가능한 답안 {d.count}/{d.minimum}개
            </h2>
            <progress
              aria-label="최소 답안 수"
              max={d.minimum}
              value={d.count}
            />
            <p>
              대표 AI를 확인하려면 비교 가능한 답안이 {d.minimum - d.count}개 더
              필요해요.
            </p>
          </>
        ) : d.tied ? (
          <h2>아직 차이가 없습니다</h2>
        ) : (
          <>
            <h2>{d.leaders.join(" · ")}</h2>
            <b>
              {d.leaders.length > 1 ? "공동 최고" : "최고 일치율"} ·{" "}
              {pct(d.stats[0].hits)} ({d.stats[0].hits}/{d.count})
            </b>
          </>
        )}
      </section>
      {d.count > 0 && (
        <section className="box sim-list">
          <h2>AI별 일치율</h2>
          <p>AI를 선택하면 최근 일치·불일치 사례를 볼 수 있어요.</p>
          {d.stats.map((s) => (
            <details key={s.id}>
              <summary>
                <b>{s.name}</b>
                <span>
                  {s.hits}/{d.count} · {pct(s.hits)}
                </span>
                <ChevronDown size={18} />
                <i>
                  <i style={{ width: pct(s.hits) }} />
                </i>
              </summary>
              {(
                [
                  ["일치", s.matches],
                  ["불일치", s.misses],
                ] as const
              ).map(([title, rows]) => (
                <section key={title}>
                  <h3>{title} 사례</h3>
                  {!rows.length && <p>해당 사례가 없어요.</p>}
                  {rows.map((x) => (
                    <article key={x.week + x.slug}>
                      <small>
                        {date(x.week)} · {x.mode === "quiz" ? "퀴즈" : "예측"} ·{" "}
                        {topics[x.category]}
                      </small>
                      <b>{x.prompt}</b>
                      <p>
                        내 선택 · {x.mine}
                        <br />첫 추천 · {x.first}
                      </p>
                      <a
                        className="source"
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://www.genrank.com/ko-kr/q/" +
                          encodeURIComponent(x.slug)
                        }
                      >
                        GenRank 원문 ↗
                      </a>
                      　
                      <Link
                        className="source"
                        href={
                          "/categories?category=" +
                          encodeURIComponent(x.category)
                        }
                      >
                        같은 분야 퀴즈
                      </Link>
                    </article>
                  ))}
                </section>
              ))}
            </details>
          ))}
        </section>
      )}
      <section className="sim-info">
        <h2>비교에서 제외된 답안 {total}개</h2>
        {Object.entries(d.excluded).map(([key, n]) => (
          <div key={key}>
            {key} · {n}개
          </div>
        ))}
        <p>
          같은 질문과 결과 주의 첫 유효 답안만 반영해요. 수정한 예측은 마감 시
          선택으로 비교해요. 과거 회차 체험은 포함하지 않아요.
        </p>
        {d.stats.length > 0 && (
          <p>비교 서비스 · {d.stats.map((s) => s.name).join(", ")}</p>
        )}
      </section>
      <h2>더 참여하기</h2>
      <div className="sim-links">
        {mode !== "prediction" &&
          open.map((key) => (
            <Link key={key} href={"/categories?category=" + key}>
              {topics[key]} <ArrowUpRight size={16} />
            </Link>
          ))}
        <Link href={mode === "prediction" ? "/predict" : "/official"}>
          {mode === "prediction" ? "다음 주 예측" : "공식 퀴즈"}{" "}
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </>
  );
}
