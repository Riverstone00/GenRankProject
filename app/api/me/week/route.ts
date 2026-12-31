import { requirePlayer, reply, unavailable } from "@/lib/player";
import { gameDatabase } from "@/lib/official/database";
import { weekProgress } from "@/lib/official/week";
export async function GET() {
  try {
    const player = await requirePlayer();
    if (player instanceof Response) return player;
    return reply({ rounds: await weekProgress(gameDatabase(), player.id) });
  } catch {
    return unavailable();
  }
}
