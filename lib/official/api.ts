import "server-only";
import { cookies } from "next/headers";
import { requirePlayer, reply, unavailable } from "../player";
import { gameDatabase } from "./database";
import { list, submit, GameError, type Mode } from "./game";
let db: ReturnType<typeof gameDatabase> | undefined;
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export type Context = { params: Promise<{ id: string }> };
export async function handle(req: Request, mode: Mode, id?: string) {
  const player = await requirePlayer();
  if (player instanceof Response) return player;
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production")
    return unavailable();
  if (id !== undefined && !uuid.test(id))
    return reply({ error: "문항이 없습니다." }, 404);
  const key = (await cookies()).get("practice-session")?.value;
  const session = key && uuid.test(key) ? key : null;
  if (!process.env.VERCEL && !process.env.PRACTICE_DB_PASSWORD)
    return unavailable();
  try {
    db ??= gameDatabase();
    if (req.method === "GET") {
      const history = new URL(req.url).searchParams.get("history") === "1";
      let items = await list(db, player.id, session, mode, id, history);
      if (id && !items.length && !new URL(req.url).searchParams.has("mode"))
        items = await list(db, player.id, session, "prediction", id);
      if (id && !items.length) return reply({ error: "문항이 없습니다." }, 404);
      return reply(id ? items[0] : { items, now: Date.now() });
    }
    const origin = req.headers.get("origin");
    if (
      !origin ||
      !URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      !/^https?:/.test(origin)
    )
      return reply({ error: "허용되지 않은 요청입니다." }, 403);
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "JSON 요청이 필요합니다." }, 415);
    const body = await req.json().catch(() => null);
    if (
      !id ||
      typeof body?.optionId !== "string" ||
      typeof body.requestId !== "string" ||
      !uuid.test(body.requestId) ||
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0 ||
      Object.keys(body).length !== 3
    )
      return reply({ error: "입력값을 확인해 주세요." }, 400);
    const item = await db.begin((tx) =>
      submit(tx, player, session, mode, id, body),
    );
    return reply(item);
  } catch (error) {
    if (error instanceof GameError)
      return reply({ error: error.message }, error.status);
    if (
      error instanceof Error &&
      error.message.includes("submission unavailable")
    )
      return reply({ error: "접수가 마감되었습니다." }, 409);
    return unavailable();
  }
}
