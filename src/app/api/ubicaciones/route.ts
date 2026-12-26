import { NextResponse, type NextRequest } from "next/server";
import { mapsErrorReason, searchPlaces } from "@/lib/googleMaps";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const session = request.nextUrl.searchParams.get("session") ?? "";
  if (q.length < 3 || q.length > 200 || !/^[\w-]{8,36}$/.test(session)) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  try {
    return NextResponse.json({ suggestions: await searchPlaces(q, session) });
  } catch (error) {
    console.error("[ubicaciones]", error);
    return NextResponse.json({ error: "unavailable", reason: mapsErrorReason(error) }, { status: 503 });
  }
}
