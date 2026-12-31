"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  CalendarClock,
  CircleCheck,
  History,
  ScanFace,
  Trophy,
  Layers,
} from "lucide-react";
import type { RoundProgress } from "@/lib/official/week";

export function WeeklyPanel({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <div className="week-title">
        <h2>이번 주 도전</h2>
        <Link href="/leaderboard">
          <Trophy size={16} /> 주간 랭킹
        </Link>
      </div>
      <Progress key={String(signedIn)} signedIn={signedIn} />
      <div className="pair">
        <Link className="mode" href="/replay">
          <History />
          <div>
            <h2>과거 회차 체험</h2>
            <p>지난 회차의 결과를 맞혀 보세요.</p>
          </div>
          <ArrowRight size={20} />
        </Link>
        <Link className="mode" href="/me/similarity">
          <ScanFace />
          <div>
            <h2>나와 닮은 AI</h2>
            <p>내 선택과 AI의 첫 추천을 비교해요.</p>
          </div>
          <ArrowRight size={20} />
        </Link>
      </div>
    </>
  );
}
function Progress({ signedIn }: { signedIn: boolean }) {
  const [rounds, setRounds] = useState<RoundProgress[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    fetch("/api/me/week", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!controller.signal.aborted) setRounds(data.rounds);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [signedIn, attempt]);
  return (
    <div
      className="week-board"
      aria-live="polite"
      aria-busy={signedIn && !rounds && !failed}
    >
      {(["quiz", "prediction"] as const).map((mode) => {
        const quiz = mode === "quiz",
          row = rounds?.find((r) => r.mode === mode),
          complete = row && row.submitted === row.total;
        const Icon = quiz ? Layers : CalendarClock;
        return (
          <Link
            key={mode}
            href={quiz ? "/official" : "/predict"}
            className="week-row"
          >
            <Icon aria-hidden />
            <div>
              <h3>{quiz ? "이번 주 공식 퀴즈" : "다음 주 예측"}</h3>
              <p title={!quiz && row ? "한국 시간 기준" : undefined}>
                {row
                  ? quiz
                    ? row.submitted +
                      " / " +
                      row.total +
                      " 제출 · " +
                      row.score +
                      "점 획득"
                    : row.submitted +
                      " / " +
                      row.total +
                      " 제출 · " +
                      row.deadline +
                      " 마감"
                  : rounds
                    ? "다음 회차 준비 중"
                    : quiz
                      ? "같은 문제로 겨뤄요. 정답당 10점"
                      : "다음 주 1위를 맞히면 20점"}
              </p>
            </div>
            <span>
              {complete ? (
                <>
                  <CircleCheck size={17} />
                  제출 완료
                </>
              ) : row && row.submitted > 0 ? (
                "계속"
              ) : null}
              {!complete && <ArrowRight size={20} aria-hidden />}
            </span>
          </Link>
        );
      })}
      {failed && (
        <button
          className="sub"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          내 제출 현황 다시 불러오기
        </button>
      )}
    </div>
  );
}
