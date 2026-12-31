"use client";

import { WeeklyPanel } from "./weekly-panel";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";

type State = "loading" | "guest" | "ready" | "error";

export function Account({ home = false }: { home?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/me/profile", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return setState("guest");
        const data = await response.json();
        if (!response.ok) {
          setError(data.error);
          return setState(response.status === 403 ? "guest" : "error");
        }
        setNickname(data.nickname ?? "");
        setState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, []);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/me/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: form.get("nickname") }),
      });
      if (response.status === 401) setState("guest");
      const data = await response.json();
      if (!response.ok) setError(data.error);
      else setNickname(data.nickname);
    } catch {
      setError("저장 결과를 확인하지 못했습니다. 새로고침해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const button =
    "rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white disabled:opacity-50";
  return (
    <>
      {home && <WeeklyPanel signedIn={state === "ready" && !!nickname} />}
      <section
        aria-label="참여 계정"
        className="my-6 rounded-2xl border border-slate-200 p-5"
      >
        {state === "loading" && <p role="status">로그인 상태 확인 중…</p>}
        {state === "error" && (
          <button onClick={() => location.reload()}>계정 다시 확인</button>
        )}
        {state === "guest" && (
          <form action="/auth/google" method="post">
            <p className="mb-4">
              공식전에 참여하려면 Google 로그인 후 닉네임을 등록해 주세요.
            </p>
            <input type="hidden" name="next" value="/" />
            <button className={button}>Google로 로그인</button>
          </form>
        )}
        {state === "ready" && (
          <>
            {nickname ? (
              <p role="status" className="break-all text-lg font-semibold">
                {nickname}님, 반갑습니다!
              </p>
            ) : (
              <form onSubmit={register}>
                <label className="font-semibold" htmlFor="nickname">
                  공개 닉네임
                </label>
                <p id="hint" className="my-2 text-sm text-slate-600">
                  랭킹에 표시할 이름을 1~24자로 입력하세요. 등록 후에는 이
                  화면에서 변경할 수 없습니다.
                </p>
                <input
                  id="nickname"
                  name="nickname"
                  autoComplete="nickname"
                  required
                  aria-describedby="hint"
                  className="mb-3 w-full rounded-lg border border-slate-400 p-3"
                />
                <button className={button} disabled={busy}>
                  {busy ? "등록 중…" : "닉네임 등록"}
                </button>
              </form>
            )}
            <button
              className="mt-5 text-sm underline"
              disabled={busy}
              onClick={async () => {
                const { error } = await createClient().auth.signOut({
                  scope: "local",
                });
                if (error)
                  return setError(
                    "로그아웃하지 못했습니다. 다시 시도해 주세요.",
                  );
                setNickname("");
                setError("");
                setState("guest");
              }}
            >
              로그아웃
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </section>
    </>
  );
}
