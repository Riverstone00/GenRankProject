import Link from "next/link";
import { ArrowRight, History, CalendarClock, Sparkles } from "lucide-react";
import { Account } from "./account";
import { catalog, dateLabel } from "@/lib/practice";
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
        stroke="#b4a3ff"
        strokeWidth="2"
        strokeDasharray="5 7"
      />
      <g stroke="#22184e" strokeWidth="5" strokeLinejoin="round">
        <g transform="rotate(-14 164 155)">
          <rect x="70" y="50" width="176" height="221" rx="26" fill="#241857" />
          <rect x="64" y="41" width="176" height="221" rx="26" fill="#b3a1ff" />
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
  const rows = await catalog();
  const week = rows[0]?.responses.week;
  return (
    <main className="home">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <Sparkles size={16} />
            {week ? "기준: " + dateLabel(week) : "측정 자료 준비 중"}
          </div>
          <h1>
            AI는 뭘 가장 많이
            <br />
            추천했을까?
          </h1>
          <p>
            관심 분야를 고르고 AI 서비스들이 가장 자주 언급한 답을 맞혀 보세요.
          </p>
          <Link className="action lime" href="/categories">
            연습 퀴즈 시작하기 <ArrowRight />
          </Link>
          <small>로그인 없이 연습 · 공식 점수 미반영</small>
        </div>
        <Art />
      </section>
      <Link className="league" href="/official">
        <div>
          <h2>이번 주 공식 퀴즈</h2>
          <p>모두 같은 문제에 도전해요. 정답당 10점!</p>
        </div>
        <ArrowRight />
      </Link>
      <div className="pair">
        <Link className="mode" href="/replay">
          <History />
          <div>
            <h2>과거 회차 체험</h2>
            <p>지난 기록을 보고 다음 주 결과를 맞혀요.</p>
          </div>
          <ArrowRight size={20} />
        </Link>
        <Link className="mode later" href="/predict">
          <CalendarClock />
          <div>
            <h2>
              다음 주 예측 <small>공식전</small>
            </h2>
            <p>지난 4주를 보고 다음 주 1위를 예측해요.</p>
          </div>
          <ArrowRight size={20} />
        </Link>
      </div>
      {process.env.GOOGLE_AUTH_ENABLED === "true" && <Account />}
    </main>
  );
}
