import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES } from "@/lib/config/types";
import { layoutIsland, type IslandGame } from "./layout";

const makeGames = (count: number): IslandGame[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `juego-${i}`,
    name: `Juego ${i}`,
    category: CATEGORIES[(i * 7) % CATEGORIES.length].id,
  }));

for (const count of [1, 2, 7, 8, 23, 24, 40, 60]) {
  test(`${count} juegos: están todos, separados y dentro de la isla`, () => {
    const { spots, radius } = layoutIsland(makeGames(count));
    assert.equal(new Set(spots.map((spot) => spot.game.id)).size, count);
    for (const a of spots) {
      assert.ok(Math.hypot(a.x, a.z) < radius - 1.5);
      for (const b of spots) {
        if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.3);
      }
    }
  });
}

test("cada categoría queda en un solo gajo", () => {
  const { spots } = layoutIsland(makeGames(23));
  const starts = spots.filter((spot, i) => spot.game.category !== spots[i - 1]?.game.category);
  assert.equal(starts.length, CATEGORIES.length);
});

test("sin juegos no falla", () => {
  assert.deepEqual(layoutIsland([]).spots, []);
});
