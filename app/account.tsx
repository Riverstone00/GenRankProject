"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export function Account() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const client = createClient();
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (signedIn === null) return <p>로그인 상태 확인 중…</p>;
  if (signedIn) return (
    <section className="mb-6">
      <p role="status">Google 로그인 완료</p>
      <button className="underline" onClick={async () => {
        const { error } = await createClient().auth.signOut({ scope: "local" });
        setFailed(Boolean(error));
      }}>로그아웃</button>
      {failed && <p role="alert">로그아웃하지 못했습니다. 다시 시도해 주세요.</p>}
    </section>
  );
  return (
    <form action="/auth/google" method="post" className="mb-6">
      <input type="hidden" name="next" value="/" />
      <button className="rounded-lg bg-black px-4 py-3 text-white">Google로 로그인</button>
    </form>
  );
}
