import { NextResponse, type NextRequest } from "next/server";
import { getConfig } from "@/lib/config/store";
import { listLocalities } from "@/lib/localities";
import { PROVINCES } from "@/lib/travel";

// Localidades de una provincia, con sus km y el costo de traslado vigente.
export async function GET(request: NextRequest) {
  const province = request.nextUrl.searchParams.get("provincia");
  if (!PROVINCES.some(({ id }) => id === province)) {
    return NextResponse.json({ error: "Provincia inválida" }, { status: 400 });
  }
  try {
    const { travel } = await getConfig();
    return NextResponse.json(listLocalities(province!, travel), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[localidades]", error);
    return NextResponse.json({ error: "No disponible" }, { status: 503 });
  }
}
