import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { dayRange } from "@/lib/calendar";
import { defaultConfig } from "@/lib/config/defaults";
import { parseGames, parsePricing, parseTravel } from "@/lib/config/validate";
import { buildDetails, parseQuoteRequest } from "./build";
import { whatsappTo } from "./reply";
import { gameNames } from "./types";

const body = (changes = {}) => ({
  durationMinutes: 90,
  items: [{ gameId: "gel-blaster", mode: "Pro" }, { gameId: "burbu-futbol", mode: "Medio" }, { gameId: "sumo", mode: null }],
  event: { type: "Cumpleaños", ages: ["6–9"], people: "20–50", date: "2027-01-16" },
  location: { address: "Club X, Escobar", placeId: "abc" },
  customer: { name: "Ana", phone: "+54 11 2345 6789" },
  ...changes,
});
const build = (changes = {}, distance: { km: number | null; travelCost: number | null } = { km: 20, travelCost: 10000 }) =>
  buildDetails(parseQuoteRequest(body(changes)), defaultConfig, distance);

describe("presupuesto guardado", () => {
  test("calcula precios, descuento, traslado y beneficios", () => {
    const d = build();
    assert.deepEqual(d.gamesTotal, 675000 + 540000);
    assert.deepEqual(d.total, 1215000 + 10000);
    assert.equal(d.items.find((i) => i.gameId === "sumo")!.finalPrice, null);
    assert.deepEqual(d.benefits.map((b) => b.kind), ["gift", "extraMinutes"]);
  });
  test("traslado gratis solo dentro de los km", () => {
    assert.deepEqual(build({}, { km: 15, travelCost: 9000 }).location!.travelCost, 0);
    assert.equal(build({}, { km: null, travelCost: null }).location!.travelCost, null);
  });
  test("ignora los precios que mande el navegador", () => {
    const items = [{ gameId: "gel-blaster", mode: "Pro", price: 1, finalPrice: 1 }];
    assert.deepEqual(build({ items, total: 1 }).gamesTotal, 675000);
  });
  test("rechaza lo que no existe", () => {
    assert.throws(() => build({ durationMinutes: 1 }));
    assert.throws(() => build({ items: [{ gameId: "__proto__", mode: null }] }));
    assert.throws(() => build({ items: [{ gameId: "gel-blaster", mode: "Gratis" }] }));
    assert.throws(() => build({ event: { date: "2027-02-31" } }));
    assert.throws(() => parseQuoteRequest(null));
  });
});

describe("colonia", () => {
  const days = [
    { date: "2027-01-07", items: [{ gameId: "gel-blaster", mode: "Pro" }] },
    { date: "2027-01-04", items: [{ gameId: "gel-blaster", mode: "Pro" }, { gameId: "burbu-futbol", mode: "Medio" }] },
  ];
  test("cada día tiene sus juegos, su descuento y su traslado", () => {
    const d = build({ days, items: undefined });
    assert.deepEqual(d.days!.map((day) => [day.date, day.items.length, day.travelCost]), [["2027-01-04", 2, 10000], ["2027-01-07", 1, 10000]]);
    assert.equal(d.gamesTotal, 675000 + 540000 + 675000);
    assert.equal(d.location!.travelCost, 20000);
    assert.equal(d.total, d.gamesTotal + 20000);
    assert.equal(gameNames(d), "Gel Blaster, Burbu Fútbol");
  });
  test("si falta cotizar el traslado de un día, no se muestra como completo", () => {
    assert.equal(build({ days }, { km: null, travelCost: null }).location!.travelCost, null);
  });
  test("un evento no lleva días", () => assert.equal(build().days, undefined));
  test("rechaza días vacíos, repetidos, sin fecha o de más", () => {
    assert.throws(() => build({ days: [] }));
    assert.throws(() => build({ days: [days[0], days[0]] }));
    assert.throws(() => build({ days: [{ ...days[0], items: [] }] }));
    assert.throws(() => build({ days: [{ ...days[0], date: "" }] }));
    assert.throws(() => build({ days: dayRange("2027-01-01", "2027-03-02").map((date) => ({ ...days[0], date })) }));
  });
});

describe("configuración", () => {
  test("los valores por defecto pasan la validación sin cambios", () => {
    assert.deepEqual(parseGames(defaultConfig.games), defaultConfig.games);
    assert.deepEqual(parsePricing(defaultConfig.pricing), defaultConfig.pricing);
    assert.deepEqual(parseTravel(defaultConfig.travel), defaultConfig.travel);
  });
  test("un juego nuevo recibe un id propio", () => {
    const sumo = defaultConfig.games.find((g) => g.id === "sumo")!;
    assert.deepEqual(parseGames([{ ...sumo, id: "" }, sumo]).map((g) => g.id), ["sumo-2", "sumo"]);
  });
  test("solo acepta Instagram y fotos del sitio", () => {
    const sumo = defaultConfig.games.find((g) => g.id === "sumo")!;
    assert.deepEqual(parseGames([{ ...sumo, instagramUrl: "instagram.com/reel/abc/?igsh=1" }])[0].instagramUrl, "https://instagram.com/reel/abc/");
    assert.throws(() => parseGames([{ ...sumo, instagramUrl: "https://evil.com/instagram.com" }]));
    assert.equal(parseGames([{ ...sumo, photo: { src: "https://evil.com/x.png", alt: "" } }])[0].photo, undefined);
  });
});

test("arma el WhatsApp del cliente", () => {
  for (const phone of ["11 2345 6789", "+54 11 2345 6789", "+54 9 11 2345-6789", "011 2345 6789"]) {
    assert.ok(whatsappTo(phone, "").startsWith("https://wa.me/5491123456789?"));
  }
  assert.ok(whatsappTo("+598 99 123 456", "").startsWith("https://wa.me/59899123456?"));
});
