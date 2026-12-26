import { CATEGORIES, type CategoryId } from "@/lib/config/types";

// Dónde va cada juego en la isla. Los juegos se editan en /admin, así que la
// cantidad cambia: los anillos y el tamaño de la isla salen de cuántos haya.

export type IslandGame = { id: string; name: string; category: CategoryId };

export type Spot = { game: IslandGame; x: number; z: number; angle: number };

export type IslandLayout = {
  spots: Spot[];
  /** Radio del piso de la isla. */
  radius: number;
};

/** Separación mínima entre los centros de dos juegos. */
const SPACING = 2.7;
const RING_GAP = 2.95;
const INNER_RADIUS = 3;
const SHORE = 1.95;

const capacity = (radius: number) => Math.floor((Math.PI * 2 * radius) / SPACING);

function ringRadii(count: number) {
  for (let rings = 1; ; rings++) {
    for (let inner = INNER_RADIUS; inner < INNER_RADIUS + RING_GAP; inner += 0.05) {
      const radii = Array.from({ length: rings }, (_, i) => inner + i * RING_GAP);
      if (radii.reduce((sum, radius) => sum + capacity(radius), 0) >= count) return radii;
    }
  }
}

export function layoutIsland(games: IslandGame[]): IslandLayout {
  const radii = ringRadii(games.length);
  const total = radii.reduce((sum, radius) => sum + capacity(radius), 0);

  // Los lugares se reparten entre los anillos según cuánto entra en cada uno.
  let left = games.length;
  const slots = [...radii].reverse().flatMap((radius, index) => {
    const isInner = index === radii.length - 1;
    const share = Math.ceil((games.length * capacity(radius)) / total);
    const count = isInner ? left : Math.min(share, left, capacity(radius));
    left -= count;
    return Array.from({ length: count }, (_, i) => ({ radius, angle: ((i + 0.5) / count) * Math.PI * 2 }));
  });

  // Recorriendo los lugares por ángulo, cada categoría queda junta en su gajo.
  slots.sort((a, b) => a.angle - b.angle || a.radius - b.radius);
  const ordered = CATEGORIES.flatMap((category) => games.filter((game) => game.category === category.id));

  return {
    spots: ordered.map((game, i) => ({
      game,
      angle: slots[i].angle,
      x: Math.cos(slots[i].angle) * slots[i].radius,
      z: Math.sin(slots[i].angle) * slots[i].radius,
    })),
    radius: radii[radii.length - 1] + SHORE,
  };
}
