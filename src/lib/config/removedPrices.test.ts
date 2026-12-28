import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultConfig } from "./defaults";
import { withoutTestPrice } from "./removedPrices";

const dinos = defaultConfig.games.find((game) => game.id === "dinos-inflables")!;
const at = (pricePerHour: number) => ({ ...dinos, modes: [{ name: "Única", pricePerHour }] });

test("el precio de prueba de Dinos inflables queda a consultar", () => {
  assert.deepEqual(withoutTestPrice(at(10000)).modes, []);
});

test("un precio nuevo de Dinos inflables se respeta", () => {
  assert.deepEqual(withoutTestPrice(at(180000)), at(180000));
});

test("el mismo precio en otro juego no se toca", () => {
  const other = { ...at(10000), id: "sumo" };
  assert.deepEqual(withoutTestPrice(other), other);
});
