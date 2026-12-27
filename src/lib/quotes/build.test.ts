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
  location: { localityId: "06638040", street: " Club X " },
  customer: { name: "Ana", phone: "+54 11 2345 6789" },
  ...changes,
});
const travel = { ...defaultConfig.travel, costPerKm: 500 };
const build = (changes = {}, km = 20) =>
  buildDetails(parseQuoteRequest(body(changes)), { ...defaultConfig, travel: { ...travel, kmOverrides: { "06638040": km } } });

describe("presupuesto guardado", () => {
  test("calcula precios, descuento, traslado y beneficios", () => {
    const d = build();
    assert.deepEqual(d.gamesTotal, 675000 + 540000);
    assert.deepEqual(d.total, 1215000 + 10000);
    assert.equal(d.items.find((i) => i.gameId === "sumo")!.finalPrice, null);
    assert.deepEqual(d.benefits.map((b) => b.kind), ["gift", "extraMinutes"]);
  });
  test("traslado gratis solo dentro de los km", () => {
    assert.deepEqual(build({}, 15).location!.travelCost, 0);
    assert.equal(build({}, 16).location!.travelCost, 8000);
  });
  test("arma la dirección con la localidad y no acepta una que no existe", () => {
    assert.deepEqual(build().location, { localityId: "06638040", address: "Club X, Pilar, Buenos Aires", km: 20, travelCost: 10000 });
    assert.equal(build({ location: null }).location, null);
    assert.throws(() => build({ location: { localityId: "06638999", street: "" } }), /localidad/);
    assert.throws(() => build({ location: { localityId: "06638040", street: "  " } }), /dirección/);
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
  test("sin lugar, el traslado de cada día queda a cotizar", () => {
    assert.deepEqual(build({ days, location: null }).days!.map((day) => day.travelCost), [null, null]);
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
  test("traslado: revisa las coordenadas y los km corregidos", () => {
    const save = (changes: object) => parseTravel({ ...defaultConfig.travel, ...changes });
    assert.equal(save({ originLat: -34.4, originLng: -58.8 }).originLat, -34.4);
    assert.throws(() => save({ originLat: NaN, originLng: -58.8 }), /Coordenadas/);
    assert.throws(() => save({ originLat: -58.8, originLng: -34.4 }), /Coordenadas/);
    assert.deepEqual(save({ kmOverrides: { "06638040": 9, borrada: 3 } }).kmOverrides, { "06638040": 9 });
    assert.throws(() => save({ kmOverrides: { "06638040": -1 } }), /Pilar/);
  });
  test("un juego nuevo recibe un id propio", () => {
    const sumo = defaultConfig.games.find((g) => g.id === "sumo")!;
    assert.deepEqual(parseGames([{ ...sumo, id: "" }, sumo]).map((g) => g.id), ["sumo-2", "sumo"]);
  });
  test("guarda qué incluye cada modalidad solo si tiene texto", () => {
    const sumo = defaultConfig.games.find((g) => g.id === "sumo")!;
    const modes = [{ name: "Básico", pricePerHour: 1, description: " 10 jugadores " }, { name: "Pro", pricePerHour: 2, description: " " }];
    assert.deepEqual(parseGames([{ ...sumo, modes }])[0].modes, [
      { name: "Básico", pricePerHour: 1, description: "10 jugadores" },
      { name: "Pro", pricePerHour: 2 },
    ]);
  });
  test("solo acepta Instagram y fotos del sitio", () => {
    const sumo = defaultConfig.games.find((g) => g.id === "sumo")!;
    assert.deepEqual(parseGames([{ ...sumo, instagramUrl: "instagram.com/reel/abc/?igsh=1" }])[0].instagramUrl, "https://instagram.com/reel/abc/");
    assert.throws(() => parseGames([{ ...sumo, instagramUrl: "https://evil.com/instagram.com" }]));
    assert.equal(parseGames([{ ...sumo, photo: { src: "https://evil.com/x.png", alt: "" } }])[0].photo, undefined);
  });
});

test("guarda el teléfono en un solo formato y no acepta uno sin código de área", () => {
  const phoneOf = (phone: string) => parseQuoteRequest(body({ customer: { name: "Ana", phone } })).customer.phone;
  assert.equal(phoneOf("+54 011 15 2345 6789"), "+54 11 2345 6789");
  assert.throws(() => phoneOf("+54 2345 6789"), /código de área/);
});

test("arma el WhatsApp del cliente", () => {
  for (const phone of ["11 2345 6789", "+54 11 2345 6789", "+54 9 11 2345-6789", "011 2345 6789", "+54 011 15 2345 6789", "+54 +54 9 11 2345-6789"]) {
    assert.ok(whatsappTo(phone, "").startsWith("https://wa.me/5491123456789?"));
  }
  assert.ok(whatsappTo("+598 99 123 456", "").startsWith("https://wa.me/59899123456?"));
});
