"use client";
import Link from "next/link";
export default function PracticeError() {
  return (
    <main className="sheet">
      <h1>화면을 불러오지 못했어요</h1>
      <p>
        잠시 뒤 다시 시도해 주세요. 제출 도중이었다면 저장 상태를 먼저 확인해
        주세요.
      </p>
      <button className="action wide" onClick={() => location.reload()}>
        다시 시도
      </button>
      <Link className="sub" href="/">
        홈으로
      </Link>
    </main>
  );
}
