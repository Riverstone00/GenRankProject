"use client";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Trophy } from "lucide-react";
import type { Standing, Tab } from "@/lib/weekly/ranking";
const tabs = { all: "종합", quiz: "퀴즈", prediction: "예측" };
type Data = {
  mode: Tab;
  week?: string;
  weeks: string[];
  rows: Standing[];
  provisional: boolean;
  predictions: boolean;
};
export default function Leaderboard() {
  const reduce = useReducedMotion();
  const [week, setWeek] = useState("");
  const [mode, setMode] = useState<Tab>("all");
  const [data, setData] = useState<Data>();
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/leaderboard?mode=" + mode + (week ? "&week=" + week : ""), {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const result = await r.json();
        if (!controller.signal.aborted) {
          setError(false);
          setData({ ...result, mode });
          setLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(true);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [week, mode]);
  const me = data?.rows.find((r) => r.mine);
  return (
    <main className="sheet standings">
      <div className="kicker">
        공식전 · 결과 주 기준<Link href="/me/predictions">내 예측 내역 ↗</Link>
      </div>
      <h1>
        <Trophy aria-hidden /> 주간 랭킹
      </h1>
      <p>
        해당 주 퀴즈와 지난주에 제출한 예측의 점수를 합산해요. 동점자는 같은
        순위입니다.
      </p>
      {data?.week && (
        <div className="roundLine">
          <select
            aria-label="결과 주"
            value={week || data.week}
            onChange={(e) => {
              setLoading(true);
              setWeek(e.target.value);
            }}
          >
            {data.weeks.map((w) => (
              <option key={w} value={w}>
                기준: {w.replaceAll("-", ".")}
              </option>
            ))}
          </select>
          <b>{!loading && (data.provisional ? "잠정 순위" : "정산 완료")}</b>
        </div>
      )}
      <div className="steps" role="group" aria-label="랭킹 종류">
        {(Object.keys(tabs) as Tab[]).map((k) => (
          <button
            key={k}
            aria-pressed={mode === k}
            aria-current={mode === k ? "true" : undefined}
            onClick={() => {
              if (mode !== k) {
                setLoading(true);
                setMode(k);
              }
            }}
          >
            {tabs[k]}
          </button>
        ))}
      </div>
      {loading && (
        <p className={data ? "sr-only" : ""} role="status">
          순위를 불러오고 있어요.
        </p>
      )}
      {!data && loading ? null : error ? (
        <button onClick={() => location.reload()}>순위 다시 불러오기</button>
      ) : (
        <>
          {data?.week && !data.predictions && data.mode !== "quiz" && (
            <p className="hint">이 주에는 전주에 접수한 예측이 없어요.</p>
          )}
          {me && (
            <div className="my-rank" role="status">
              내 순위{" "}
              <b>
                {me.rank}위 · {me.score}점
              </b>
            </div>
          )}
          {data?.rows.length ? (
            <table aria-busy={loading} className={loading ? "updating" : ""}>
              <caption className="sr-only">
                {data.week} 주간 {tabs[data.mode ?? mode]} 랭킹
              </caption>
              <thead>
                <tr>
                  <th>순위</th>
                  <th>닉네임</th>
                  <th>참여</th>
                  <th>점수</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <motion.tr
                    layout={reduce ? false : "position"}
                    transition={{ layout: { duration: 0.32, ease: "easeOut" } }}
                    key={r.nickname}
                    className={r.mine ? "mine" : ""}
                  >
                    <td>{r.rank}</td>
                    <td>
                      {r.nickname}
                      {r.mine && " (나)"}
                    </td>
                    <td>{r.plays}회</td>
                    <td>{r.score}점</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="box">아직 채점이 끝난 공식 답안이 없어요.</p>
          )}
          <p className="hint">
            연습, 무효 문항과 정산 대기 중인 예측은 제외합니다.
          </p>
        </>
      )}
      {me && (
        <Link className="action wide" href="/predict">
          다음 주 예측하기
        </Link>
      )}
      <Link className={me ? "sub" : "action wide"} href="/official">
        {me ? "이번 주 공식 퀴즈 보기" : "공식 퀴즈 참여하기"}
      </Link>
    </main>
  );
}
