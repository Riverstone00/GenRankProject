export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-bold">주간 AI 추천 예측 게임</h1>
      <p className="my-4">개발 환경 확인용 페이지입니다.</p>
      {process.env.GOOGLE_AUTH_ENABLED === "true" && (
        <form action="/auth/google" method="post" className="mb-6">
          <input type="hidden" name="next" value="/" />
          <button className="rounded-lg bg-black px-4 py-3 text-white">Google로 로그인</button>
        </form>
      )}
      <a className="underline" href="https://www.genrank.com/ko-kr">출처: GenRank.com</a>
    </main>
  );
}
