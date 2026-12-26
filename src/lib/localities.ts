import rows from "@/data/localidades.json";
import { calcTravelCost, formatAddress, type Locality, type TravelConfig } from "./travel";

// Listado oficial de localidades (INDEC, publicado por Georef Argentina, CC BY 4.0)
// guardado en el sitio: no se consulta ningún servicio. Solo servidor, por el peso.

export type Point = { lat: number; lng: number };
export type Place = Pick<Locality, "id" | "name" | "area"> & Point;

// Centro de Presidente Derqui: desde acá se mide hasta que se carguen en el panel
// las coordenadas del depósito. El repo es público, así que las exactas no van acá.
export const DEFAULT_ORIGIN: Point = { lat: -34.4923, lng: -58.839 };

export const places: Place[] = (rows as [string, string, string, number, number][]).map(
  ([id, name, area, lat, lng]) => ({ id, name, area, lat, lng }),
);
const byId = new Map(places.map((place) => [place.id, place]));

export const findPlace = (id: string) => byId.get(id);

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function straightKm(a: Point, b: Point) {
  const h =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Cruces del Paraná: a Entre Ríos se entra por alguno de estos.
const CROSSINGS: Point[] = [
  { lat: -34.0, lng: -58.94 }, // Zárate - Brazo Largo
  { lat: -32.87, lng: -60.69 }, // Rosario - Victoria
  { lat: -31.7, lng: -60.51 }, // Túnel Santa Fe - Paraná
];

/**
 * Km aproximados por ruta: la línea recta más lo que agregan las calles, que
 * pesa más en los viajes cortos. El dueño corrige en el panel los que no cierren.
 */
export function estimateKm(from: Point, to: Place) {
  const straight =
    to.id.startsWith("30")
      ? Math.min(...CROSSINGS.map((bridge) => straightKm(from, bridge) + straightKm(bridge, to)))
      : straightKm(from, to);
  const road = straight <= 40 ? straight * 1.3 : 52 + (straight - 40) * 1.13;
  return Math.max(1, Math.round(road));
}

function toLocality(place: Place, travel: TravelConfig): Locality {
  const origin =
    travel.originLat === null || travel.originLng === null
      ? DEFAULT_ORIGIN
      : { lat: travel.originLat, lng: travel.originLng };
  const estimatedKm = estimateKm(origin, place);
  const fixed = travel.kmOverrides[place.id];
  const km = fixed ?? estimatedKm;
  return {
    id: place.id,
    name: place.name,
    area: place.area,
    km,
    ...(fixed !== undefined && { estimatedKm }),
    travelCost: calcTravelCost(km, travel),
  };
}

export const listLocalities = (provinceId: string, travel: TravelConfig) =>
  places.filter((place) => place.id.startsWith(provinceId)).map((place) => toLocality(place, travel));

/** Lo que se guarda en el pedido. null = la localidad no existe. */
export function quoteLocality(id: string, street: string, travel: TravelConfig) {
  const place = findPlace(id);
  if (!place) return null;
  const { km, travelCost } = toLocality(place, travel);
  return { localityId: id, address: formatAddress(street, place), km, travelCost };
}
