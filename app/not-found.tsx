import Link from "next/link";
export default function Missing() {
  return (
    <main className="sheet">
      <h1>페이지를 찾을 수 없어요</h1>
      <p>주소가 잘못됐거나 기록이 만료됐을 수 있어요.</p>
      <Link className="action wide" href="/categories">
        퀴즈 시작하기
      </Link>
    </main>
  );
}
