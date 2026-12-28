import type { GameConfig } from "./types";

/**
 * Precio de prueba que quedó guardado en la base: Dinos inflables a $10.000 por hora.
 * Se lee como "sin precio". Al guardar los juegos en el panel se borra de la base,
 * y ahí este archivo ya no hace falta.
 */
export function withoutTestPrice(game: GameConfig): GameConfig {
  const isTest = game.id === "dinos-inflables" && game.modes.length === 1 && game.modes[0].pricePerHour === 10000;
  return isTest ? { ...game, modes: [] } : game;
}
