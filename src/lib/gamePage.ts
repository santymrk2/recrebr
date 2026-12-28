import type { GameConfig } from "@/lib/config/types";

/** La página de cada juego publicado, en el catálogo o en la calculadora. */
export const gameUrl = (id: string) => `/juegos/${id}`;

/** Al apuntar a un link de un juego, el navegador ya baja su página: la transición sale sin espera. */
export const PREFETCH_GAMES = JSON.stringify({
  prefetch: [{ where: { href_matches: gameUrl("*") }, eagerness: "moderate" }],
});

export const isPublished = (game: GameConfig) => game.inCatalog || game.inCalculator;

/** Hasta `max` juegos para seguir mirando: primero los de la misma categoría. */
export function relatedGames(games: GameConfig[], current: GameConfig, max = 3) {
  const others = games.filter((game) => isPublished(game) && game.id !== current.id);
  const isMate = (game: GameConfig) => game.category === current.category;
  return [...others.filter(isMate), ...others.filter((game) => !isMate(game))].slice(0, max);
}
