import "server-only";
import { getConfig } from "@/lib/config/store";
import type { TravelConfig } from "@/lib/travel";

// Único lugar de donde el servidor saca la base y el precio por km: se cargan
// en /admin/traslado.
export async function getTravelConfig(): Promise<TravelConfig> {
  return (await getConfig()).travel;
}
