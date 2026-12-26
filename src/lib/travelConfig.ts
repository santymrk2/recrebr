import type { TravelConfig } from "@/lib/travel";

function readNumber(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// Único lugar de donde el servidor saca la base y el precio por km. Hoy son
// variables de entorno; cuando exista el panel, se lee desde ahí.
export async function getTravelConfig(): Promise<TravelConfig> {
  return {
    originLabel: process.env.TRAVEL_ORIGIN_LABEL ?? "",
    originLat: readNumber(process.env.TRAVEL_ORIGIN_LAT),
    originLng: readNumber(process.env.TRAVEL_ORIGIN_LNG),
    costPerKm: readNumber(process.env.TRAVEL_COST_PER_KM) ?? 0,
    freeKm: 0,
    roundTrip: false,
  };
}
