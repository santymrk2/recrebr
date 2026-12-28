import assert from "node:assert/strict";
import { test } from "node:test";
import { reelsOf } from "@/lib/instagram";
import { defaultConfig } from "./defaults";
import { withInitialReels } from "./initialReels";
import { parseGames } from "./validate";

const kermesse = defaultConfig.games.find((game) => game.id === "kermesse")!;

test("un juego sin reels guardados toma los iniciales, y todos son links válidos", () => {
  const { reels, ...old } = kermesse;
  assert.equal(reels?.length, 2);
  assert.deepEqual(reelsOf(withInitialReels(old)), reels);
});

test("si en el panel se quitan todos, no vuelven", () => {
  const [saved] = parseGames([{ ...kermesse, reels: [] }]);
  assert.deepEqual(withInitialReels(saved).reels, []);
});
