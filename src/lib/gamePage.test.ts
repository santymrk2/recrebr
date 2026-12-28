import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultConfig } from "@/lib/config/defaults";
import { relatedGames } from "./gamePage";

const { games } = defaultConfig;
const sumo = games.find((game) => game.id === "sumo")!;

test("sugiere primero los de la misma categoría, sin el actual", () => {
  const related = relatedGames(games, sumo);
  assert.equal(related.length, 3);
  assert.ok(related.every((game) => game.category === "accion" && game.id !== "sumo"));
});

test("completa con otras categorías y no muestra los ocultos", () => {
  const hidden = { ...games[0], inCatalog: false, inCalculator: false };
  const agua = games.find((game) => game.category === "agua")!;
  assert.deepEqual(relatedGames([hidden, sumo, agua], sumo), [agua]);
});
