import type { SiteConfig } from "@/lib/config/types";
import { quoteLocality } from "@/lib/localities";
import { normalizePhone } from "@/lib/phone";
import { buildQuote, giftsOf, MAX_DAYS, sumDays, travelFor, type Selection } from "@/lib/quote";
import { hasStreet } from "@/lib/travel";
import type { QuoteDetails } from "./types";

// Arma el presupuesto que se guarda. El navegador solo manda QUÉ se eligió: los
// precios salen siempre de la configuración vigente.
export class QuoteError extends Error {}

type RequestItem = { gameId: string; mode: string | null };

export type QuoteRequest = {
  durationMinutes: number;
  /** Un evento es un solo día, con o sin fecha. */
  days: { date: string | null; items: RequestItem[] }[];
  isColonia: boolean;
  event: { type: string; ages: string[]; people: string };
  location: { localityId: string; street: string } | null;
  customer: { name: string; phone: string };
};

type Raw = Record<string, unknown>;
const asObject = (v: unknown): Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const asText = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function parseDate(value: unknown) {
  const date = asText(value, 10);
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new QuoteError("La fecha no es válida.");
  }
  return date;
}

function parseItems(value: unknown, emptyMessage: string): RequestItem[] {
  if (!Array.isArray(value) || !value.length || value.length > 60) throw new QuoteError(emptyMessage);
  return value.map((item) => {
    const row = asObject(item);
    return { gameId: asText(row.gameId, 100), mode: asText(row.mode, 40) || null };
  });
}

function parseDays(value: unknown[]) {
  if (!value.length) throw new QuoteError("Elegí los días de la colonia.");
  if (value.length > MAX_DAYS) throw new QuoteError(`Podés pedir hasta ${MAX_DAYS} días.`);
  const days = value.map((item) => {
    const row = asObject(item);
    const date = parseDate(row.date);
    if (!date) throw new QuoteError("La fecha no es válida.");
    return { date, items: parseItems(row.items, "Elegí al menos un juego para cada día.") };
  });
  if (new Set(days.map((day) => day.date)).size < days.length) throw new QuoteError("Hay un día repetido.");
  return days.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function parseQuoteRequest(input: unknown): QuoteRequest {
  const body = asObject(input);
  const event = asObject(body.event);
  const customer = asObject(body.customer);
  const location = asObject(body.location);

  const name = asText(customer.name, 120);
  const phone = normalizePhone(asText(customer.phone, 40));
  if (name.length < 2) throw new QuoteError("Completá tu nombre.");
  if (!phone) throw new QuoteError("Revisá tu WhatsApp: va con código de área.");

  const localityId = asText(location.localityId, 40);
  return {
    durationMinutes: typeof body.durationMinutes === "number" ? body.durationMinutes : 0,
    days: Array.isArray(body.days)
      ? parseDays(body.days)
      : [{ date: parseDate(event.date), items: parseItems(body.items, "Elegí al menos un juego.") }],
    isColonia: Array.isArray(body.days),
    event: {
      type: asText(event.type, 60),
      ages: Array.isArray(event.ages) ? event.ages.slice(0, 10).map((a) => asText(a, 20)).filter(Boolean) : [],
      people: asText(event.people, 40),
    },
    location: localityId ? { localityId, street: asText(location.street, 150) } : null,
    customer: { name, phone },
  };
}

/** Todo lo que se eligió tiene que existir hoy en la configuración. */
function toSelection(items: RequestItem[], config: SiteConfig): Selection {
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
  const { durationMinutes, event, isColonia } = request;
  if (!config.pricing.durations.includes(durationMinutes)) {
    throw new QuoteError("Elegí una duración de la lista.");
  }
  const location = request.location && quoteLocality(request.location.localityId, request.location.street, config.travel);
  if (request.location && !location) throw new QuoteError("Elegí la localidad de la lista.");
  if (request.location && !hasStreet(request.location.street)) throw new QuoteError("Completá la dirección del evento.");
  const quotes = request.days.map(({ date, items }) => ({
    date: date ?? "",
    quote: buildQuote(config.games, config.pricing, toSelection(items, config), durationMinutes),
  }));
  const days = quotes.map(({ date, quote }) => {
    const travel = travelFor(quote, location);
    return {
      date,
      items: quote.items.map(({ game, mode, price, final }) => ({
        gameId: game.id,
        name: game.name,
        mode: game.modes.length > 1 ? mode : null,
        price,
        finalPrice: final,
      })),
      benefits: [...giftsOf(quote), ...quote.unlocked.filter((b) => b.kind === "freeTravel" && travel.status === "free")],
      travelCost: travel.status === "pending" ? null : travel.cost,
    };
  });
  const sum = sumDays(quotes, location);
  return {
    durationMinutes,
    ...(isColonia ? { days } : {}),
    items: days.flatMap((day) => day.items),
    event: { type: event.type, ages: event.ages, people: event.people },
    location: location && {
      ...location,
      travelCost: sum.travelPending ? null : sum.travelCost,
    },
    benefits: days.flatMap((day) => day.benefits),
    gamesTotal: sum.total,
    saving: sum.saving,
    total: sum.total + sum.travelCost,
  };
}
