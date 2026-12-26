import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { MapsUnavailableError, quoteTravel, searchPlaces } from "./googleMaps";
import { calcTravelCost, type TravelConfig } from "./travel";

const travel: TravelConfig = {
  originLabel: "Base",
  originLat: -34.5,
  originLng: -58.5,
  costPerKm: 1000,
  freeKm: 0,
  roundTrip: false,
};

const realFetch = globalThis.fetch;
let calls: string[] = [];

function mockGoogle(route: () => Response) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("computeRoutes")) return route();
    return Response.json({
      formattedAddress: "Calle 1",
      location: { latitude: -34.4, longitude: -58.6 },
    });
  }) as typeof fetch;
}

beforeEach(() => {
  calls = [];
  process.env.GOOGLE_MAPS_API_KEY = "test";
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.GOOGLE_MAPS_API_KEY;
});

test("cobra km por precio por km", () => {
  assert.equal(calcTravelCost(12.5, travel), 12500);
  assert.equal(calcTravelCost(12.5, { ...travel, roundTrip: true }), 25000);
  assert.equal(calcTravelCost(12.5, { ...travel, freeKm: 10 }), 2500);
  assert.equal(calcTravelCost(5, { ...travel, freeKm: 10 }), 0);
});

test("queda a cotizar sin km o sin precio", () => {
  assert.equal(calcTravelCost(null, travel), null);
  assert.equal(calcTravelCost(10, { ...travel, costPerKm: 0 }), null);
});

test("convierte los metros de la ruta en km y costo", async () => {
  mockGoogle(() => Response.json({ routes: [{ distanceMeters: 18349 }] }));
  const quote = await quoteTravel("place-1", travel);
  assert.equal(quote.km, 18.3);
  assert.equal(quote.travelCost, 18300);
});

test("sin dirección de salida no pide la ruta", async () => {
  mockGoogle(() => Response.json({}));
  const quote = await quoteTravel("place-1", { ...travel, originLat: null });
  assert.equal(quote.km, null);
  assert.equal(quote.travelCost, null);
  assert.equal(calls.length, 1);
});

test("si no hay ruta, el lugar vale y el traslado queda a cotizar", async () => {
  for (const response of [() => Response.json({}), () => new Response("x", { status: 500 })]) {
    mockGoogle(response);
    const quote = await quoteTravel("place-1", travel);
    assert.equal(quote.address, "Calle 1");
    assert.equal(quote.km, null);
    assert.equal(quote.travelCost, null);
  }
});

test("sin clave avisa que el buscador no está disponible", async () => {
  delete process.env.GOOGLE_MAPS_API_KEY;
  await assert.rejects(searchPlaces("Pilar", "session-1"), MapsUnavailableError);
});

test("informa el motivo que da Google cuando rechaza la clave", async () => {
  const reject = (error: object) => {
    globalThis.fetch = (async () => Response.json({ error }, { status: 403 })) as typeof fetch;
  };
  reject({ status: "PERMISSION_DENIED", details: [{ reason: "SERVICE_DISABLED" }] });
  await assert.rejects(searchPlaces("Pilar", "session-1"), { reason: "SERVICE_DISABLED" });
  reject({ status: "PERMISSION_DENIED" });
  await assert.rejects(searchPlaces("Pilar", "session-1"), { reason: "PERMISSION_DENIED" });
});
