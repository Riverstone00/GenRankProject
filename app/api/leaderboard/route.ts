import { gameDatabase } from "@/lib/official/database";
import { board } from "@/lib/weekly/ranking";
import { getPlayer, reply, unavailable } from "@/lib/player";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mode = params.get("mode") ?? "all";
  if (mode !== "all" && mode !== "quiz" && mode !== "prediction")
    return reply({ error: "invalid_mode" }, 400);
  try {
    const sql = gameDatabase();
    const weeks = (
      await sql`select distinct target_week::text week from public.rounds where mode in ('prediction','quiz') and status<>'scheduled' and target_week<=(now() at time zone 'Asia/Seoul')::date order by week desc limit 52`
    ).map((w) => w.week as string);
    const week = params.get("week") ?? weeks[0];
    if (!week) return reply({ weeks, rows: [], mode });
    if (!weeks.includes(week)) return reply({ error: "invalid_week" }, 400);
    const player = await getPlayer().catch(() => null);
    const user = player && !(player instanceof Response) ? player.id : null;
    return reply({ weeks, ...(await board(sql, week, mode, user)) });
  } catch {
    return unavailable();
  }
}
