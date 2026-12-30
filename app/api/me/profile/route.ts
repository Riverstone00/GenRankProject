import { getPlayer, reply, unavailable } from "../../../../lib/player";
import { createAdminClient } from "../../../../lib/supabase/admin";

export async function GET() {
  const player = await getPlayer();
  if (player instanceof Response) return player;
  return reply({ nickname: player.nickname ?? null });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")
      || !/^https?:/.test(origin) || process.env.VERCEL_ENV === "preview") {
    return reply({ error: "이 환경에서는 등록할 수 없습니다." }, 403);
  }
  const player = await getPlayer();
  if (player instanceof Response) return player;
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return reply({ error: "JSON 요청이 필요합니다." }, 415);
  }
  const body = await request.json().catch(() => null);
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim().normalize("NFC") : "";
  if (!nickname || Object.keys(body).length !== 1 || [...nickname].length > 24 ||
      /[\p{Cc}\p{Cf}]/u.test(nickname) || !/[^\p{Z}\p{M}]/u.test(nickname)) {
    return reply({ error: "공백만 입력하거나 숨은 문자를 사용할 수 없습니다. 1~24자로 입력해 주세요." }, 400);
  }
  if (player.nickname === nickname) return reply({ nickname });
  if (player.nickname) return reply({ error: "이미 닉네임을 등록했습니다." }, 409);
  const { error } = await createAdminClient().from("profiles").insert({ id: player.id, nickname });
  if (error?.code === "23505") return reply({ error: "이미 등록된 닉네임 또는 계정입니다." }, 409);
  if (error) return unavailable();
  return reply({ nickname }, 201);
}
