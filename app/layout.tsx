import Link from "next/link";
import { Layers } from "lucide-react";
import "./globals.css";
import { site } from "@/lib/site";
import { Navigation } from "./navigation";
export const metadata = {
  metadataBase: new URL(site),
  openGraph: { images: ["/share"] },
  robots: { index: process.env.VERCEL_ENV !== "preview" },
  title: "픽로그 · 주간 AI 추천 퀴즈",
  description: "한국 AI 서비스의 추천을 맞히고 지난주 기록과 비교해 보세요.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a className="skip" href="#content">
          본문 바로가기
        </a>
        <header>
          <Link className="logo" href="/">
            <Layers size={28} strokeWidth={3} />
            픽로그
          </Link>
          <Navigation />
        </header>
        <div id="content" tabIndex={-1}>
          {children}
        </div>
        <footer>
          <a
            href="https://www.genrank.com/ko-kr"
            target="_blank"
            rel="noreferrer"
          >
            출처: GenRank.com
          </a>
          <Link href="/archive">지난 문제 해설</Link>
          <span>한국 전국 지수</span>
        </footer>
      </body>
    </html>
  );
}
