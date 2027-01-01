"use client";
import { useState } from "react";
import { Share2, Copy } from "lucide-react";
export function ShareResult({
  message,
  path,
}: {
  message: string;
  path: string;
}) {
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  async function send(copy: boolean) {
    setNotice("");
    setManual("");
    const url = new URL(path, window.location.origin).href;
    const text = message + "\n" + url;
    if (!copy && navigator.share) {
      try {
        await navigator.share({ title: "픽로그", text: message, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setNotice("문구와 공개 링크를 복사했어요.");
    } catch {
      setManual(text);
      setNotice("아래 문구를 선택해 복사해 주세요.");
    }
  }
  return (
    <details className="share-result">
      <summary>
        <Share2 size={16} aria-hidden />
        결과 공유하기
      </summary>
      <p>{message}</p>
      <small>닉네임과 답안은 제외하고 공개 페이지 링크만 붙여요.</small>
      <div>
        <button type="button" onClick={() => send(true)}>
          <Copy size={16} />
          문구 복사
        </button>
        <button type="button" onClick={() => send(false)}>
          공유하기
        </button>
      </div>
      <span role="status">{notice}</span>
      {manual && (
        <textarea
          aria-label="공유 문구"
          readOnly
          onFocus={(e) => e.target.select()}
          value={manual}
        />
      )}
    </details>
  );
}
