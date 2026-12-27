import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES } from "@/lib/config/types";
import { layoutArchipelago, layoutIsland, type IslandGame } from "./layout";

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

for (const count of [1, 2, 5, 12, 23, 60]) {
  test(`${count} juegos: una isla por categoría, sin tocarse`, () => {
    const games = makeGames(count);
    const { islands, radius } = layoutArchipelago(games);
    assert.equal(islands.length, new Set(games.map((game) => game.category)).size);
    assert.equal(islands.flatMap((island) => island.spots).length, count);
    for (const a of islands) {
      assert.ok(a.spots.every((spot) => spot.game.category === a.category));
      assert.ok(Math.hypot(a.x, a.z) + a.radius < radius + 0.1);
      for (const spot of a.spots) {
        assert.ok(Math.hypot(spot.x, spot.z) < a.radius - 1.5);
        assert.ok(a.spots.every((other) => other === spot || Math.hypot(spot.x - other.x, spot.z - other.z) > 2.3));
      }
      for (const b of islands) {
        if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.radius + b.radius + 0.5);
      }
    }
  });
}
