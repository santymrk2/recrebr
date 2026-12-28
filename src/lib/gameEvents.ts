import "server-only";
import { todayInArgentina } from "@/lib/calendar";
import { getConfig } from "@/lib/config/store";
import { query } from "@/lib/db";
import type { GameEvent } from "@/lib/trackGame";

export type GameCount = { id: string; name: string; count: number };

/** Suma uno al juego en el día de hoy. No guarda nada de quien visita. */
export async function addGameEvent(event: GameEvent, gameId: string) {
  await query(
    `insert into game_events (day, event, game_id, count) values (?, ?, ?, 1)
     on conflict (day, event, game_id) do update set count = count + 1`,
    [todayInArgentina(), event, gameId],
  );
}

/** Los juegos con más pedidos, toques y partidas, de mayor a menor. */
export async function rankGames() {
  const [{ games }, requested, events] = await Promise.all([
    getConfig(),
    // Una colonia repite el juego en varios días: cuenta como un solo pedido.
    query<GameCount>(
      `select json_extract(item.value, '$.gameId') as id, max(json_extract(item.value, '$.name')) as name,
         count(distinct quotes.id) as count
       from quotes, json_each(quotes.details, '$.items') as item
       group by 1 order by count desc, name`,
    ),
    query<{ event: GameEvent; id: string; count: number }>(
      "select event, game_id as id, sum(count) as count from game_events group by event, game_id order by count desc, game_id",
    ),
  ]);
  const names = new Map(games.map(({ id, name }) => [id, name]));
  const ranking = (event: GameEvent): GameCount[] =>
    events.flatMap(({ event: kind, id, count }) => {
      const name = names.get(id); // sin nombre: se eliminó en el panel
      return kind === event && name ? [{ id, name, count }] : [];
    });
  return {
    requested: requested.map((game) => ({ ...game, name: names.get(game.id) ?? game.name })),
    touched: ranking("toque"),
    played: ranking("partida"),
  };
}
