import Link from "next/link";
import { Layers, History } from "lucide-react";
import "./globals.css";
export const metadata = {
  title: "픽로그 · 주간 AI 추천 퀴즈",
  description: "한국 AI 서비스의 추천을 맞히고 지난주 기록과 비교해 보세요.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header>
          <Link className="logo" href="/">
            <Layers size={28} strokeWidth={3} />
            픽로그
          </Link>
          <nav>
            <Link href="/categories">연습</Link>
            <Link href="/official">공식전</Link>
            <Link href="/predict">예측</Link>
            <Link href="/leaderboard">랭킹</Link>
            <Link href="/me/similarity">닮은 AI</Link>
            <Link href="/replay">
              <History size={17} />
              과거 체험
            </Link>
          </nav>
        </header>
        {children}
        <footer>
          <a
            href="https://www.genrank.com/ko-kr"
            target="_blank"
            rel="noreferrer"
          >
            출처: GenRank.com
          </a>
          <span>한국 전국 지수</span>
        </footer>
      </body>
    </html>
  );
}
