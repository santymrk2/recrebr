import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { defaultConfig } from "@/lib/config/defaults";
import { DEFAULT_ORIGIN, estimateKm, findPlace, listLocalities, places, quoteLocality } from "./localities";
import { localityMap, provinceMap } from "./localityMap";
import { calcTravelCost, PROVINCES, searchLocalities, type TravelConfig } from "./travel";

const travel: TravelConfig = { ...defaultConfig.travel, originLabel: "Depósito", costPerKm: 1000 };
const named = (name: string, province = "06") => places.find((p) => p.name === name && p.id.startsWith(province))!;
const km = (name: string, province?: string) => estimateKm(DEFAULT_ORIGIN, named(name, province));

describe("costo", () => {
  test("descuenta los km sin cargo y cobra ida y vuelta", () => {
    assert.equal(calcTravelCost(20, travel), 20000);
    assert.equal(calcTravelCost(20, { ...travel, freeKm: 15, roundTrip: true }), 10000);
    assert.equal(calcTravelCost(10, { ...travel, freeKm: 15 }), 0);
    assert.equal(calcTravelCost(20, { ...travel, costPerKm: 0 }), null);
  });
});

describe("localidades", () => {
  test("cada una tiene id propio, provincia cubierta y coordenadas razonables", () => {
    assert.equal(new Set(places.map((p) => p.id)).size, places.length);
    for (const p of places) {
      assert.ok(PROVINCES.some(({ id }) => p.id.startsWith(id)), p.name);
      assert.ok(p.lat > -43 && p.lat < -27 && p.lng > -73 && p.lng < -56, p.name);
    }
  });
  // Rangos amplios alrededor de la distancia por ruta conocida.
  test("los km estimados se parecen a los de ruta", () => {
    const near = (value: number, low: number, high: number) => assert.ok(value >= low && value <= high, String(value));
    near(km("Presidente Derqui"), 1, 5);
    near(km("Luján"), 28, 40);
    near(km("Palermo", "02"), 45, 58);
    near(km("La Plata"), 105, 125);
    near(km("Rosario", "82"), 250, 285);
    near(km("Mar del Plata"), 440, 480);
  });
  test("a Entre Ríos cuenta el rodeo por los puentes", () => {
    assert.ok(km("Victoria", "30") > 280);
  });
  test("los km corregidos reemplazan a los estimados", () => {
    const id = named("Pilar").id;
    const list = listLocalities("06", { ...travel, kmOverrides: { [id]: 9 } });
    const pilar = list.find((l) => l.id === id)!;
    assert.deepEqual([pilar.km, pilar.estimatedKm, pilar.travelCost], [9, km("Pilar"), 9000]);
    assert.equal(quoteLocality(id, "", { ...travel, kmOverrides: { [id]: 9 } })!.travelCost, 9000);
  });
  test("los km se miden desde las coordenadas cargadas en el panel", () => {
    const { lat, lng } = named("Mar del Plata");
    const list = listLocalities("06", { ...travel, originLat: lat, originLng: lng });
    assert.equal(list.find((l) => l.name === "Mar del Plata")!.km, 1);
  });
  test("busca sin tildes, primero el nombre y después el partido", () => {
    const list = places.filter((p) => p.id.startsWith("06"));
    assert.equal(searchLocalities(list, "garin")[0].name, "Garín");
    assert.equal(searchLocalities(list, "PILAR")[0].name, "Pilar");
    assert.ok(searchLocalities(list, "pilar").some((p) => p.name === "Villa Rosa"));
    assert.deepEqual(searchLocalities(list, "zzz"), []);
  });
  test("busca sin puntos y con abreviaturas", () => {
    const list = places.filter((p) => p.id.startsWith("06"));
    for (const [query, name] of [
      ["jose c paz", "José C. Paz"], ["José C. Paz", "José C. Paz"], ["gral pacheco", "General Pacheco"],
      ["Gral. Pacheco", "General Pacheco"], ["ing maschwitz", "Ingeniero Maschwitz"],
    ]) {
      assert.equal(searchLocalities(list, query)[0]?.name, name, query);
    }
  });
});

test("los mapas marcan el lugar y no dejan números rotos", () => {
  assert.match(localityMap(findPlace("06638040")!), />Pilar</);
  for (const { id } of PROVINCES) assert.doesNotMatch(provinceMap(id), /NaN|Infinity|undefined/);
});
