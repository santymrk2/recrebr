/** Lo que se cuenta de cada juego: que lo toquen en las islas 3D y que lo jueguen. */
export const GAME_EVENTS = ["toque", "partida"] as const;

export type GameEvent = (typeof GAME_EVENTS)[number];

const sent = new Set<string>();

/** Lo suma al recuento del panel, una sola vez por visita: tocar diez veces el
 *  mismo juego no lo hace diez veces más popular. */
export function trackGame(event: GameEvent, game: string) {
  const key = `${event}:${game}`;
  if (sent.has(key)) return;
  sent.add(key);
  fetch("/api/recuento", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, game }),
    keepalive: true, // llega aunque se cambie de página
  }).catch(() => {});
}
