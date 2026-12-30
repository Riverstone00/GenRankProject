import { createClient } from "./supabase/server";

export function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function unavailable() {
  return reply({ error: "일시적으로 계정을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요." }, 503);
}

// Route handlers only. Never accept identity or provider information from the request body.
export async function getPlayer() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error && (error.status === 429 || (error.status ?? 0) >= 500 || error.name === "AuthRetryableFetchError")) {
    return unavailable();
  }
  if (error || !user) return reply({ error: "Google 로그인이 필요합니다." }, 401);
  if (user.app_metadata.provider !== "google" || !user.identities?.some(i => i.provider === "google")) {
    return reply({ error: "Google 계정으로 다시 로그인해 주세요." }, 403);
  }
  const profile = await client.from("profiles").select("nickname").eq("id", user.id).maybeSingle();
  if (profile.error) return unavailable();
  return { id: user.id, nickname: profile.data?.nickname as string | undefined };
}

export async function requirePlayer() {
  const player = await getPlayer();
  if (player instanceof Response) return player;
  if (!player.nickname) return reply({ error: "먼저 닉네임을 등록해 주세요." }, 403);
  return { id: player.id, nickname: player.nickname };
}
