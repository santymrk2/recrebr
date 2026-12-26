import { findPlace } from "@/lib/localities";
import { localityMap, provinceMap } from "@/lib/localityMap";
import { PROVINCES } from "@/lib/travel";

// `id` es el de una localidad (la marca en el centro) o el de una provincia.
export function GET(_request: Request, { params }: { params: { id: string } }) {
  const place = findPlace(params.id);
  if (!place && !PROVINCES.some(({ id }) => id === params.id)) return new Response(null, { status: 404 });
  return new Response(place ? localityMap(place) : provinceMap(params.id), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=2592000",
    },
  });
}
