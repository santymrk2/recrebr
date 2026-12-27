import { CATEGORIES, type CategoryId } from "@/lib/config/types";

// Dónde va cada juego en la isla. Los juegos se editan en /admin, así que la
// cantidad cambia: los anillos y el tamaño de la isla salen de cuántos haya.

export type IslandGame = { id: string; name: string; category: CategoryId };

/** Lugar de un juego dentro de su isla. `facing` es hacia dónde mira, y desde dónde se lo ve. */
export type Spot = { game: IslandGame; x: number; z: number; angle: number; facing: number };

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
      facing: slots[i].angle,
      x: Math.cos(slots[i].angle) * slots[i].radius,
      z: Math.sin(slots[i].angle) * slots[i].radius,
    })),
    radius: radii[radii.length - 1] + SHORE,
  };
}

export type PlacedIsland = IslandLayout & {
  x: number;
  y: number;
  z: number;
  /** De qué lado conviene mirarla: el que da hacia afuera del conjunto. */
  facing: number;
  category: CategoryId;
};

export type Archipelago = {
  islands: PlacedIsland[];
  /** Radio que las encierra a todas, desde el centro. */
  radius: number;
};

const ISLAND_GAP = 0.9;
const SMALL_SHORE = 1.9;
/** Con más juegos que estos, una sola ronda deja un hueco grande en el medio. */
const MAX_SINGLE_RING = 7;
/** No flotan todas a la misma altura. */
const HEIGHTS = [0, 0.7, -0.5, 0.4, -0.8, 0.2];

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function ringRadius(count: number) {
  return count === 1 ? 0 : SPACING / 2 / Math.sin(Math.PI / count);
}

type Circle = { x: number; z: number; r: number };

/** Acomoda círculos sin que se toquen, lo más juntos posible. Los devuelve en el mismo orden. */
function packCircles(radii: number[]): Circle[] {
  const placed: Circle[] = [];
  const result: Circle[] = [];
  const order = radii.map((r, i) => ({ r: r + ISLAND_GAP / 2, i })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { r, i } of order) {
    const spots: Circle[] = [];
    if (!placed.length) spots.push({ x: 0, z: 0, r });
    if (placed.length === 1) spots.push({ x: placed[0].r + r, z: 0, r });
    // Apoyado contra cada par de los que ya están.
    placed.forEach((a, n) => {
      for (const b of placed.slice(n + 1)) {
        const [toA, toB] = [a.r + r, b.r + r];
        const gap = Math.hypot(b.x - a.x, b.z - a.z);
        if (gap > toA + toB) continue;
        const along = (gap * gap + toA * toA - toB * toB) / (2 * gap);
        const side = Math.sqrt(Math.max(0, toA * toA - along * along));
        const [ux, uz] = [(b.x - a.x) / gap, (b.z - a.z) / gap];
        for (const s of [side, -side]) spots.push({ x: a.x + ux * along - uz * s, z: a.z + uz * along + ux * s, r });
      }
    });
    const free = spots.filter((spot) =>
      placed.every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) > other.r + r - 1e-6),
    );
    const area = placed.reduce((sum, { r: size }) => sum + size * size, 0) || 1;
    const middle = {
      x: placed.reduce((sum, circle) => sum + circle.x * circle.r ** 2, 0) / area,
      z: placed.reduce((sum, circle) => sum + circle.z * circle.r ** 2, 0) / area,
    };
    const far = (spot: Circle) => Math.hypot(spot.x - middle.x, spot.z - middle.z);
    const best = free.reduce((a, b) => (far(b) < far(a) - 1e-6 ? b : a));
    placed.push(best);
    result[i] = best;
  }
  return result;
}

/** Una isla por categoría, con sus juegos en ronda. */
export function layoutArchipelago(games: IslandGame[]): Archipelago {
  const groups = CATEGORIES.map(({ id }) => ({ id, games: games.filter((game) => game.category === id) })).filter(
    (group) => group.games.length,
  );
  if (!groups.length) return { islands: [], radius: SMALL_SHORE };
  const big = groups.map((group) => (group.games.length > MAX_SINGLE_RING ? layoutIsland(group.games) : null));
  const circles = packCircles(
    groups.map((group, i) => big[i]?.radius ?? ringRadius(group.games.length) + SMALL_SHORE),
  );

  // Centro del círculo que las encierra: se corre de a poco hacia la más lejana.
  const center = { x: 0, z: 0 };
  const reach = (circle: Circle) => Math.hypot(circle.x - center.x, circle.z - center.z) + circle.r;
  for (let step = 0.2; step > 0.0005; step *= 0.98) {
    const farthest = circles.reduce((a, b) => (reach(b) > reach(a) ? b : a));
    center.x += (farthest.x - center.x) * step;
    center.z += (farthest.z - center.z) * step;
  }

  const islands = groups.map((group, i): PlacedIsland => {
    const x = circles[i].x - center.x;
    const z = circles[i].z - center.z;
    const facing = Math.hypot(x, z) > 0.5 ? Math.atan2(z, x) : Math.PI / 2;
    const place = { x, z, y: HEIGHTS[i % HEIGHTS.length], facing, category: group.id };
    const layout = big[i];
    if (layout) return { ...layout, ...place };
    const count = group.games.length;
    const ring = ringRadius(count);
    return {
      ...place,
      radius: ring + SMALL_SHORE,
      spots: group.games.map((game, n) => {
        const angle = facing - Math.PI + ((n + 0.5) / count) * Math.PI * 2;
        return {
          game,
          angle,
          x: Math.cos(angle) * ring,
          z: Math.sin(angle) * ring,
          // Casi todos miran al mismo lado: de frente no se ve a ninguno de espaldas.
          facing: facing + wrapAngle(angle - facing) * 0.25,
        };
      }),
    };
  });
  return { islands, radius: Math.max(...circles.map(reach)) - ISLAND_GAP / 2 };
}
