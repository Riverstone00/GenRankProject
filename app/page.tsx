import { publicMeta } from "@/lib/public-pages";
export const metadata = publicMeta("home");
import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { WeeklyPanel } from "./weekly-panel";
import { Account } from "./account";
import { practiceWeek, dateLabel } from "@/lib/practice";
export const dynamic = "force-dynamic";
function Art() {
  return (
    <svg className="art" viewBox="0 0 340 300" fill="none" aria-hidden="true">
      <ellipse
        cx="171"
        cy="168"
        rx="158"
        ry="75"
        transform="rotate(-28 171 168)"
        stroke="#9178ee"
        strokeWidth="2"
        strokeDasharray="5 7"
      />
      <g stroke="#22184e" strokeWidth="5" strokeLinejoin="round">
        <g transform="rotate(-14 164 155)">
          <rect x="70" y="50" width="176" height="221" rx="26" fill="#241857" />
          <rect x="64" y="41" width="176" height="221" rx="26" fill="#9c82ff" />
        </g>
        <g transform="rotate(10 176 152)">
          <rect x="98" y="44" width="176" height="224" rx="26" fill="#25184d" />
          <rect x="91" y="36" width="176" height="224" rx="26" fill="#fefdf6" />
          <path
            d="M114 65h15m-7-7v15m105 162h15m-7-7v15"
            strokeLinecap="round"
          />
          <path
            d="M147 119c0-42 72-46 72-4 0 33-38 29-38 53"
            stroke="#22184e"
            strokeWidth="32"
            strokeLinecap="round"
          />
          <path
            d="M147 119c0-42 72-46 72-4 0 33-38 29-38 53"
            stroke="#a28afa"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <circle cx="181" cy="205" r="14" fill="#bfff63" />
        </g>
        <g transform="rotate(-10 82 213)">
          <path
            d="M47 176h64a26 26 0 0 1 26 26v19a26 26 0 0 1-26 26H79l-27 17 2-17h-7a26 26 0 0 1-26-26v-19a26 26 0 0 1 26-26Z"
            fill="#c9ff66"
          />
          <path
            d="M59 204v10m40-10v10m-30 7q10 11 20 0"
            strokeLinecap="round"
          />
        </g>
        <path
          d="m279 32 9 25 25 9-25 10-9 25-10-25-25-10 25-9Z"
          fill="#caff69"
        />
        <circle cx="41" cy="112" r="10" fill="#ffb688" />
        <circle cx="292" cy="220" r="8" fill="#fff" />
      </g>
    </svg>
  );
}
export default async function Home() {
  const week = await practiceWeek();
  return (
    <main className="home">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <CalendarDays size={16} />
            {week ? "기준: " + dateLabel(week) : "측정 자료 준비 중"}
          </div>
          <h1>
            어느 AI와
            <br />
            <span>통할까?</span>
          </h1>
          <p>
            AI들이 가장 많이 언급한 답을 맞혀 보세요. 한 문제만 풀어도 내 선택과
            첫 추천이 같은 AI를 알 수 있어요.
          </p>
          <Link className="action" href={week ? "/categories" : "/replay"}>
            {week ? "연습 퀴즈 시작하기" : "지난 회차로 연습하기"}{" "}
            <ArrowRight />
          </Link>
          <small>로그인 없이 연습 · 매주 일요일 새 문제</small>
        </div>
        <Art />
      </section>
      {process.env.GOOGLE_AUTH_ENABLED === "true" ? (
        <Account home />
      ) : (
        <WeeklyPanel signedIn={false} />
      )}
    </main>
  );
}
