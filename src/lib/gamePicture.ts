import type { GameConfig, Photo } from "@/lib/config/types";

/** Juegos con su modelo de la isla 3D exportado a imagen, en public/juegos-3d/<id>.webp. */
const MODELS = new Set([
  "4-en-linea", "animacion-y-desafios-por-equipos", "arco-pileta", "balance-xl", "basquet-pileta", "burbu-futbol",
  "carrera-de-obstaculos", "combo-a-medida", "dinos-inflables", "futbol-pool", "gel-blaster", "gladiadores",
  "hyperfutbol", "jenga-xl", "kermesse", "laser-shot", "plaza-blanda", "quien-soy", "sumo", "tejo-pileta",
  "toro-mecanico", "torpedo", "voley-pileta",
]);

export type Picture = Photo & {
  /** Es el modelo 3D, con fondo transparente: va entero, sobre el color del juego. */
  isModel: boolean;
};

/** La portada del juego o, si todavía no tiene foto, su modelo 3D. */
export function pictureOf(game: GameConfig): Picture | null {
  if (game.photo) return { ...game.photo, isModel: false };
  if (!MODELS.has(game.id)) return null;
  return { src: `/juegos-3d/${game.id}.webp`, alt: `Dibujo en 3D de ${game.name}`, isModel: true };
}
