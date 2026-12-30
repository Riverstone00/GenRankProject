import { Account } from "./account";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-bold">주간 AI 추천 예측 게임</h1>
      <p className="my-4">개발 환경 확인용 페이지입니다.</p>
      {process.env.GOOGLE_AUTH_ENABLED === "true" && <Account />}
      <a className="underline" href="https://www.genrank.com/ko-kr">출처: GenRank.com</a>
    </main>
  );
}
