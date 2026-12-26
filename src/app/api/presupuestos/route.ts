import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config/store";
import { hasDatabase } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { MapsUnavailableError, quoteTravel } from "@/lib/googleMaps";
import { notify } from "@/lib/push";
import { buildDetails, parseQuoteRequest, QuoteError } from "@/lib/quotes/build";
import { createQuote } from "@/lib/quotes/store";
import { gameNames } from "@/lib/quotes/types";
import { allowAttempt, clientKey } from "@/lib/rateLimit";
import { hasOrigin, type TravelConfig } from "@/lib/travel";

// Si Google no responde, el pedido se guarda igual y el traslado se cotiza a mano.
async function getTravel(placeId: string | null | undefined, travel: TravelConfig) {
  if (!placeId) return { km: null, travelCost: null };
  try {
    return await quoteTravel(placeId, travel);
  } catch (error) {
    if (!(error instanceof MapsUnavailableError)) throw error;
    console.error("[presupuestos] traslado sin calcular", error);
    return { km: null, travelCost: null };
  }
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (!hasDatabase()) return fail("Todavía no podemos recibir pedidos por acá.", 503);
  const raw = await request.text();
  if (raw.length > 100_000) return fail("El pedido es demasiado grande.", 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("El pedido no se pudo leer.", 400);
  }
  // Campo trampa: una persona no lo ve, así que solo lo completa un bot.
  if ((body as { website?: unknown } | null)?.website) return fail("El pedido no se pudo leer.", 400);

  try {
    const quote = parseQuoteRequest(body);
    if (!(await allowAttempt(clientKey("quote"), 10, 60))) {
      return fail("Recibimos muchos pedidos seguidos. Probá de nuevo en un rato.", 429);
    }
    const config = await getConfig();
    if (!hasOrigin(config.travel)) return fail("Todavía no podemos recibir pedidos por acá.", 503);
    const details = buildDetails(quote, config, await getTravel(quote.location?.placeId, config.travel));
    const number = await createQuote({
      customerName: quote.customer.name,
      customerPhone: quote.customer.phone,
      eventDate: quote.days[0].date,
      details,
    });
    // El pedido ya está guardado: si el aviso falla, no se le muestra al cliente.
    await notify({
      title: `Nuevo presupuesto Nº ${number}`,
      body: [
        quote.customer.name,
        details.days && `Colonia de ${details.days.length} ${details.days.length === 1 ? "día" : "días"}`,
        gameNames(details),
        details.total ? formatPrice(details.total) : "a cotizar",
      ].filter(Boolean).join(" · ").slice(0, 300),
      url: `/presupuestos/${number}`,
      tag: `presupuesto-${number}`,
    }).catch((error) => console.error("[avisos]", error));
    return NextResponse.json({ number }, { status: 201 });
  } catch (error) {
    if (error instanceof QuoteError) return fail(error.message, 400);
    console.error("No se pudo guardar el presupuesto", error);
    return fail("No pudimos guardar tu pedido.", 503);
  }
}
