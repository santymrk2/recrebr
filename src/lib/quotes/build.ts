import type { SiteConfig } from "@/lib/config/types";
import { quoteLocality } from "@/lib/localities";
import { hasStreet } from "@/lib/travel";
import { buildQuote, giftsOf, travelFor, type Selection } from "@/lib/quote";
import type { QuoteDetails } from "./types";

// Arma el presupuesto que se guarda. El navegador solo manda QUÉ se eligió: los
// precios salen siempre de la configuración vigente.
export class QuoteError extends Error {}

export type QuoteRequest = {
  durationMinutes: number;
  items: { gameId: string; mode: string | null }[];
  event: { type: string; ages: string[]; people: string; date: string | null };
  location: { localityId: string; street: string } | null;
  customer: { name: string; phone: string };
};

type Raw = Record<string, unknown>;
const asObject = (v: unknown): Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const asText = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseQuoteRequest(input: unknown): QuoteRequest {
  const body = asObject(input);
  const event = asObject(body.event);
  const customer = asObject(body.customer);
  const location = asObject(body.location);

  const name = asText(customer.name, 120);
  const phone = asText(customer.phone, 40);
  if (name.length < 2) throw new QuoteError("Completá tu nombre.");
  if (phone.replace(/\D/g, "").length < 8) throw new QuoteError("Completá un WhatsApp válido.");

  const date = asText(event.date, 10);
  if (date) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new QuoteError("La fecha no es válida.");
    }
  }
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 60) {
    throw new QuoteError("Elegí al menos un juego.");
  }
  const localityId = asText(location.localityId, 40);
  return {
    durationMinutes: typeof body.durationMinutes === "number" ? body.durationMinutes : 0,
    items: body.items.map((item) => {
      const row = asObject(item);
      return { gameId: asText(row.gameId, 100), mode: asText(row.mode, 40) || null };
    }),
    event: {
      type: asText(event.type, 60),
      ages: Array.isArray(event.ages) ? event.ages.slice(0, 10).map((a) => asText(a, 20)).filter(Boolean) : [],
      people: asText(event.people, 40),
      date: date || null,
    },
    location: localityId ? { localityId, street: asText(location.street, 150) } : null,
    customer: { name, phone },
  };
}

/** Todo lo que se eligió tiene que existir hoy en la configuración. */
function toSelection({ items, durationMinutes }: QuoteRequest, config: SiteConfig): Selection {
  if (!config.pricing.durations.includes(durationMinutes)) {
    throw new QuoteError("Elegí una duración de la lista.");
  }
  return Object.fromEntries(
    items.map(({ gameId, mode }) => {
      const game = config.games.find((g) => g.id === gameId && g.inCalculator);
      if (!game) throw new QuoteError("Uno de los juegos ya no está disponible. Volvé a elegirlos.");
      if (!game.modes.length) return [gameId, null];
      // Con un solo precio no hay nada que elegir: la página pudo quedar abierta
      // desde antes de que el dueño lo cargara.
      if (game.modes.length === 1) return [gameId, game.modes[0].name];
      if (!game.modes.some((m) => m.name === mode)) throw new QuoteError(`Elegí la modalidad de ${game.name}.`);
      return [gameId, mode];
    }),
  );
}

export function buildDetails(
  request: QuoteRequest,
  config: SiteConfig,
): QuoteDetails {
  const { durationMinutes, event } = request;
  const location = request.location && quoteLocality(request.location.localityId, request.location.street, config.travel);
  if (request.location && !location) throw new QuoteError("Elegí la localidad de la lista.");
  if (request.location && !hasStreet(request.location.street)) throw new QuoteError("Completá la dirección del evento.");
  const quote = buildQuote(config.games, config.pricing, toSelection(request, config), durationMinutes);
  const travel = travelFor(quote, location);
  return {
    durationMinutes,
    items: quote.items.map(({ game, mode, price, final }) => ({
      gameId: game.id,
      name: game.name,
      mode: game.modes.length > 1 ? mode : null,
      price,
      finalPrice: final,
    })),
    event: { type: event.type, ages: event.ages, people: event.people },
    location: location && {
      ...location,
      travelCost: travel.status === "pending" ? null : travel.cost,
    },
    benefits: [...giftsOf(quote), ...quote.unlocked.filter((b) => b.kind === "freeTravel" && travel.status === "free")],
    gamesTotal: quote.total,
    saving: quote.saving,
    total: quote.total + travel.cost,
  };
}
