import { NextResponse, type NextRequest } from "next/server";
import { mapsErrorReason, quoteTravel } from "@/lib/googleMaps";
import { getTravelConfig } from "@/lib/travelConfig";

export async function GET(request: NextRequest) {
  const placeId = request.nextUrl.searchParams.get("placeId") ?? "";
  const session = request.nextUrl.searchParams.get("session") ?? "";
  if (!/^[\w-]{10,300}$/.test(placeId) || !/^[\w-]{8,36}$/.test(session)) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  try {
    return NextResponse.json(await quoteTravel(placeId, await getTravelConfig(), session));
  } catch (error) {
    console.error("[traslado]", error);
    return NextResponse.json({ error: "unavailable", reason: mapsErrorReason(error) }, { status: 503 });
  }
}
