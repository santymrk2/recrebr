// Costo de traslado: km en auto desde la base hasta el evento, por precio por km.
// Este archivo no toca la red, así que se puede importar desde el cliente.

export type TravelConfig = {
  originLabel: string;
  // null = todavía no se cargó la dirección de salida.
  // Lugar de Google elegido en /admin. Tiene prioridad sobre las coordenadas.
  originPlaceId?: string | null;
  originLat: number | null;
  originLng: number | null;
  // En pesos. 0 = todavía no se definió: el traslado queda "a cotizar".
  costPerKm: number;
  // Primeros km que no se cobran.
  freeKm: number;
  // true = se cobra ida y vuelta.
  roundTrip: boolean;
};

// Sin dirección de salida no se toman pedidos: la calculadora queda cerrada.
export const hasOrigin = (travel: TravelConfig) => travel.originLabel.trim() !== "";

// Lugar elegido por el cliente. `km` es solo de ida. `km` y `travelCost` en
// null significan "a cotizar"; `placeId` en null, que la dirección se escribió
// a mano porque el buscador no estaba disponible.
export type EventLocation = {
  placeId: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  km: number | null;
  travelCost: number | null;
};

export type PlaceSuggestion = { placeId: string; main: string; secondary: string };

export function calcTravelCost(km: number | null, travel: TravelConfig): number | null {
  if (km === null || !(travel.costPerKm > 0)) return null;
  const charged = Math.max(0, km - travel.freeKm) * (travel.roundTrip ? 2 : 1);
  return Math.round(charged * travel.costPerKm);
}

export function manualLocation(address: string): EventLocation {
  return { placeId: null, address, lat: null, lng: null, km: null, travelCost: null };
}

export function formatKm(km: number) {
  return `${km.toLocaleString("es-AR", { maximumFractionDigits: 1 })} km`;
}
