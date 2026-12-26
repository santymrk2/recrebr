import { hasDatabase } from "@/lib/db";
import { readPhoto } from "@/lib/photos";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const photo = hasDatabase() ? await readPhoto(params.id) : null;
  if (!photo) return new Response("No encontrada", { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.type,
      "X-Content-Type-Options": "nosniff",
      // Una foto nunca cambia: reemplazarla genera otro id. s-maxage la deja en la CDN.
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}
