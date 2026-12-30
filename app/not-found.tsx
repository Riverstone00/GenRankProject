import Link from "next/link";
export default function Missing() {
  return (
    <main className="sheet">
      <h1>문제를 열 수 없어요</h1>
      <p>연습 세션이 만료됐거나 잘못된 주소입니다.</p>
      <Link className="action wide" href="/categories">
        새로 시작하기
      </Link>
    </main>
  );
}
