import { getConfig } from "@/lib/config/store";
import { hasDatabase } from "@/lib/db";
import { addGameEvent } from "@/lib/gameEvents";
import { allowAttempt, clientKey } from "@/lib/rateLimit";
import { GAME_EVENTS } from "@/lib/trackGame";

const reply = (status: number) => new Response(null, { status });

export async function POST(request: Request) {
  if (!hasDatabase()) return reply(204);
  const raw = await request.text();
  if (raw.length > 500) return reply(400);
  try {
    const body = JSON.parse(raw) as { event?: unknown; game?: unknown } | null;
    const event = GAME_EVENTS.find((name) => name === body?.event);
    const game = (await getConfig()).games.find(({ id }) => id === body?.game);
    if (!event || !game) return reply(400);
    if (!(await allowAttempt(clientKey("recuento"), 200, 60))) return reply(429);
    await addGameEvent(event, game.id);
    return reply(204);
  } catch (error) {
    if (error instanceof SyntaxError) return reply(400);
    console.error("[recuento]", error);
    return reply(503);
  }
}
