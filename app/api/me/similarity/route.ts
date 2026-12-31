import { getPlayer, reply, unavailable } from "@/lib/player";
import { gameDatabase } from "@/lib/official/database";
import { report } from "@/lib/similarity-data";
import { topics } from "@/lib/practice";
export async function GET(request: Request) {
  try {
    const user = await getPlayer();
    if (user instanceof Response) return user;
    const query = new URL(request.url).searchParams;
    const weeks = Number(query.get("weeks") ?? 12),
      mode = query.get("mode") ?? "all",
      category = query.get("category") ?? "all";
    if (
      ![4, 8, 12].includes(weeks) ||
      !["all", "quiz", "prediction"].includes(mode) ||
      (category !== "all" && !Object.hasOwn(topics, category))
    )
      return reply({ error: "필터를 확인해 주세요." }, 400);
    return reply(
      await report(gameDatabase(), user.id, weeks, mode, category),
      200,
    );
  } catch {
    return unavailable();
  }
}
