import type { SiteConfig } from "@/lib/config/types";
import type { QuoteDetails, QuoteItem, QuoteLocation } from "./types";

// Arma el presupuesto que se guarda. El navegador solo manda QUÉ se eligió: los
// precios salen siempre de la configuración vigente.
export class QuoteError extends Error {}

export type QuoteRequest = {
  durationMinutes: number;
  items: { gameId: string; mode: string | null }[];
  event: { type: string; ages: string[]; people: string; date: string | null };
  location: { address: string; placeId: string | null } | null;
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
  const address = asText(location.address, 250);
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
    location: address ? { address, placeId: asText(location.placeId, 400) || null } : null,
    customer: { name, phone },
  };
}

export function priceGames(request: Pick<QuoteRequest, "items" | "durationMinutes">, config: SiteConfig) {
  if (!config.pricing.durations.includes(request.durationMinutes)) {
    throw new QuoteError("Elegí una duración de la lista.");
  }
  const seen = new Set<string>();
  const items: QuoteItem[] = request.items.map(({ gameId, mode }) => {
    const game = config.games.find((g) => g.id === gameId && g.inCalculator);
    if (!game) throw new QuoteError("Uno de los juegos ya no está disponible. Volvé a elegirlos.");
    if (seen.has(gameId)) throw new QuoteError(`${game.name} está repetido.`);
    seen.add(gameId);
    if (!game.modes.length) return { gameId, name: game.name, mode: null, price: null, finalPrice: null };
    const chosen = game.modes.find((m) => m.name === mode) ?? (game.modes.length === 1 ? game.modes[0] : undefined);
    if (!chosen) throw new QuoteError(`Elegí la modalidad de ${game.name}.`);
    const price = Math.round((chosen.pricePerHour * request.durationMinutes) / 60);
    return { gameId, name: game.name, mode: game.modes.length > 1 ? chosen.name : null, price, finalPrice: price };
  });
  // El más caro va a precio completo; el resto, con el descuento por combo.
  const priced = items.filter((i) => i.price !== null).sort((a, b) => b.price! - a.price!);
  for (const item of priced.slice(1)) {
    item.finalPrice = Math.round(item.price! * (1 - config.pricing.comboDiscountPct / 100));
  }
  const gamesTotal = priced.reduce((sum, i) => sum + i.finalPrice!, 0);
  const saving = priced.reduce((sum, i) => sum + i.price!, 0) - gamesTotal;
  return { items, gamesTotal, saving };
}

export function buildDetails(
  request: QuoteRequest,
  config: SiteConfig,
  travel: { km: number | null; travelCost: number | null },
): QuoteDetails {
  const { items, gamesTotal, saving } = priceGames(request, config);
  const benefits = config.pricing.benefits.filter(
    (b) =>
      gamesTotal > b.above &&
      (b.kind !== "freeTravel" || (travel.km !== null && travel.km <= (b.maxKm ?? Infinity))),
  );
  const travelCost = benefits.some((b) => b.kind === "freeTravel") ? 0 : travel.travelCost;
  const location: QuoteLocation | null = request.location && { ...request.location, km: travel.km, travelCost };
  return {
    durationMinutes: request.durationMinutes,
    items,
    event: { type: request.event.type, ages: request.event.ages, people: request.event.people },
    location,
    benefits,
    gamesTotal,
    saving,
    total: gamesTotal + Math.round(location?.travelCost ?? 0),
  };
}
