import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultConfig } from "./config/defaults";
import { buildQuote, travelFor, type Selection } from "./quote";
import type { EventLocation } from "./travel";

const { games, pricing } = defaultConfig;
const quote = (selection: Selection, minutes = 60) => buildQuote(games, pricing, selection, minutes);
const place = (km: number | null, travelCost: number | null): EventLocation => ({
  localityId: "06638040",
  locality: "Pilar",
  street: "",
  address: "Pilar",
  km,
  travelCost,
});

test("el juego más caro va a precio completo y el resto con 20% off", () => {
  const result = quote({ "futbol-pool": "Única", "gel-blaster": "Pro", "laser-shot": "Básico" });
  assert.deepEqual(
    result.items.map((item) => [item.game.id, item.final]),
    [
      ["gel-blaster", 450000],
      ["laser-shot", 200000],
      ["futbol-pool", 120000],
    ],
  );
  assert.equal(result.subtotal, 850000);
  assert.equal(result.total, 770000);
  assert.equal(result.saving, 80000);
});

test("el precio es por hora", () => {
  assert.equal(quote({ "gel-blaster": "Básico" }, 90).total, 412500);
  assert.equal(quote({ "gel-blaster": "Básico" }, 120).total, 550000);
});

test("los juegos sin precio quedan a cotizar y no suman", () => {
  const result = quote({ sumo: null, "futbol-pool": "Única" });
  assert.equal(result.total, 150000);
  assert.equal(result.pendingCount, 1);
});

test("el beneficio se desbloquea al superar el monto, no al igualarlo", () => {
  const exact = quote({ "laser-shot": "Básico" }, 120);
  assert.equal(exact.total, 500000);
  assert.equal(exact.unlocked.length, 0);
  assert.equal(quote({ "burbu-futbol": "Pro" }).unlocked.length, 1);
});

test("el traslado es gratis solo con el beneficio y dentro del límite de km", () => {
  const big = quote({ "burbu-futbol": "Pro" }, 120);
  assert.equal(travelFor(big, place(15, 9000)).status, "free");
  assert.deepEqual(travelFor(big, place(15.1, 9000)), { status: "priced", cost: 9000, maybeFree: undefined });
  assert.equal(travelFor(big, place(null, null)).status, "pending");
  assert.equal(travelFor(big, null).status, "pending");
  assert.equal(travelFor(quote({ "futbol-pool": "Única" }), place(5, 0)).status, "priced");
});
