import {
  calcTravelCost,
  type EventLocation,
  type PlaceSuggestion,
  type TravelConfig,
} from "@/lib/travel";

// Solo servidor: usa GOOGLE_MAPS_API_KEY, que nunca tiene que llegar al navegador.

export class MapsUnavailableError extends Error {
  // Código corto para que el panel explique qué hay que corregir en Google Cloud.
  constructor(
    readonly reason: string,
    message: string,
  ) {
    super(message);
  }
}

export const mapsErrorReason = (error: unknown) =>
  error instanceof MapsUnavailableError ? error.reason : "UNKNOWN";

// Google manda el motivo exacto en details (API_KEY_INVALID, SERVICE_DISABLED…)
// y, si no, uno más general en status (PERMISSION_DENIED, RESOURCE_EXHAUSTED…).
function readReason(body: string) {
  try {
    const { error } = JSON.parse(body) as {
      error?: { status?: string; details?: { reason?: string }[] };
    };
    return error?.details?.find((detail) => detail.reason)?.reason ?? error?.status ?? "UNKNOWN";
  } catch {
    return "UNKNOWN";
  }
}

type LatLng = { latitude: number; longitude: number };

// Prioriza resultados del AMBA sin descartar el resto del país.
const AMBA_CENTER: LatLng = { latitude: -34.6, longitude: -58.45 };
const BIAS_RADIUS_M = 50_000;

async function callGoogle<T>(url: string, fieldMask: string, body?: unknown): Promise<T> {
  // trim: al pegar la clave en Vercel es fácil sumar un espacio o un salto de línea.
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!key) throw new MapsUnavailableError("MISSING_KEY", "Falta GOOGLE_MAPS_API_KEY");

  let res: Response;
  try {
    res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": fieldMask,
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    throw new MapsUnavailableError("NO_RESPONSE", `Google Maps no respondió: ${String(error)}`);
  }
  if (!res.ok) {
    const body = await res.text();
    throw new MapsUnavailableError(readReason(body), `Google Maps respondió ${res.status}: ${body}`);
  }
  return (await res.json()) as T;
}

export async function searchPlaces(
  input: string,
  sessionToken: string,
): Promise<PlaceSuggestion[]> {
  type Response = {
    suggestions?: {
      placePrediction?: {
        placeId: string;
        text?: { text: string };
        structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
      };
    }[];
  };
  const data = await callGoogle<Response>(
    "https://places.googleapis.com/v1/places:autocomplete",
    "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
    {
      input,
      sessionToken,
      languageCode: "es-419",
      includedRegionCodes: ["ar"],
      locationBias: { circle: { center: AMBA_CENTER, radius: BIAS_RADIUS_M } },
    },
  );
  return (data.suggestions ?? []).flatMap(({ placePrediction: p }) => {
    const main = p?.structuredFormat?.mainText?.text ?? p?.text?.text;
    if (!p || !main) return [];
    return [{ placeId: p.placeId, main, secondary: p.structuredFormat?.secondaryText?.text ?? "" }];
  });
}

function originWaypoint(travel: TravelConfig) {
  if (travel.originPlaceId) return { placeId: travel.originPlaceId };
  if (travel.originLat === null || travel.originLng === null) return null;
  return { location: { latLng: { latitude: travel.originLat, longitude: travel.originLng } } };
}

async function getDrivingKm(travel: TravelConfig, destination: LatLng): Promise<number | null> {
  const origin = originWaypoint(travel);
  if (!origin) return null;
  const data = await callGoogle<{ routes?: { distanceMeters?: number }[] }>(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    "routes.distanceMeters",
    {
      origin,
      destination: { location: { latLng: destination } },
      travelMode: "DRIVE",
      // Sin tránsito: el mismo lugar da siempre los mismos km, a cualquier hora.
      routingPreference: "TRAFFIC_UNAWARE",
    },
  );
  const route = data.routes?.[0];
  if (!route) return null;
  // Google omite distanceMeters cuando vale 0 (el evento es en la base).
  return Math.round((route.distanceMeters ?? 0) / 100) / 10;
}

// Resuelve el lugar y calcula km y costo. Quien guarde un presupuesto tiene que
// volver a llamarla con el placeId, en vez de confiar en los números del navegador.
export async function quoteTravel(
  placeId: string,
  travel: TravelConfig,
  sessionToken?: string,
): Promise<EventLocation> {
  const params = new URLSearchParams({ languageCode: "es-419" });
  if (sessionToken) params.set("sessionToken", sessionToken);
  const place = await callGoogle<{ formattedAddress?: string; location?: LatLng }>(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?${params}`,
    "formattedAddress,location",
  );
  if (!place.location) throw new MapsUnavailableError("NO_LOCATION", "El lugar no tiene coordenadas");

  // Si solo falla la ruta, el lugar sigue siendo válido y el traslado se cotiza a mano.
  let km: number | null = null;
  try {
    km = await getDrivingKm(travel, place.location);
  } catch (error) {
    console.error("[traslado]", error);
  }
  return {
    placeId,
    address: place.formattedAddress ?? "",
    lat: place.location.latitude,
    lng: place.location.longitude,
    km,
    travelCost: calcTravelCost(km, travel),
  };
}
