import type { GameConfig } from "./types";

const reel = (code: string) => `https://www.instagram.com/reel/${code}/`;

/** Reels de @recrebr que muestran cada juego. Rigen hasta que se guardan los juegos en el panel. */
const INITIAL_REELS: Record<string, string[]> = {
  "gel-blaster": ["DeSyx7vT-rq", "Dfk8GRdzKuu", "DfbAw0fzirL", "Dgf2WmvzGXj"].map(reel),
  "laser-shot": [reel("Dgf2WmvzGXj")],
  "burbu-futbol": [reel("DdC402mzSoW")],
  "dinos-inflables": [reel("DgaDwwmRIT7")],
  kermesse: ["Dg_D11vTnCC", "DhQQdeoztOO"].map(reel),
};

/** Un juego con `reels` ya se guardó en el panel: vale esa lista, aunque esté vacía. */
export const withInitialReels = (game: GameConfig): GameConfig => ({
  ...game,
  reels: game.reels ?? INITIAL_REELS[game.id] ?? [],
});
