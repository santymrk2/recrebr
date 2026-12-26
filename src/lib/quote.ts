import type { Benefit, GameConfig, PricingConfig } from "@/lib/config/types";
import { formatDays, formatLongDay } from "@/lib/calendar";
import { formatKm, type EventLocation } from "@/lib/travel";

// Cálculo del presupuesto. Funciones puras, sin nada del navegador ni del
// servidor: las usa la calculadora y también el servidor, que recalcula todo
// antes de guardar un pedido.

// Juegos elegidos: id del juego -> nombre de la modalidad (null si el juego
// no tiene modalidades con precio).
export type Selection = Record<string, string | null>;

// Un evento es un solo día; una colonia, varios, cada uno con sus juegos.
export type Kind = "evento" | "colonia";

export const MAX_DAYS = 60;

export type EventDetails = {
  type: string;
  ages: string[];
  people: string;
  // null = el cliente todavía no sabe dónde es.
  place: EventLocation | null;
  // yyyy-mm-dd, o vacío si todavía no hay fecha. En una colonia, siempre vacío.
  date: string;
  name: string;
  phone: string;
};

export type QuoteItem = {
  game: GameConfig;
  mode: string | null;
  // null = a cotizar por el equipo.
  price: number | null;
  final: number | null;
  discounted: boolean;
};

export type Quote = {
  // Primero los que tienen precio (de mayor a menor), después los a cotizar.
  items: QuoteItem[];
  pricedCount: number;
  pendingCount: number;
  subtotal: number;
  // Total de los juegos, sin traslado. Es el que desbloquea los beneficios.
  total: number;
  saving: number;
  unlocked: Benefit[];
  next: Benefit | undefined;
};

export function modePrice(game: GameConfig, mode: string | null, minutes: number) {
  const found = game.modes.find((item) => item.name === mode);
  return found ? Math.round((found.pricePerHour * minutes) / 60) : null;
}

export function applyDiscount(price: number, pricing: PricingConfig) {
  return Math.round(price * (1 - pricing.comboDiscountPct / 100));
}

export const sortedBenefits = (pricing: PricingConfig) =>
  [...pricing.benefits].sort((a, b) => a.above - b.above);

// Los juegos de `selection` que no estén en `games` se ignoran, y una
// modalidad que no existe queda "a cotizar": quien recibe datos de afuera
// tiene que validarlos antes.
export function buildQuote(
  games: GameConfig[],
  pricing: PricingConfig,
  selection: Selection,
  minutes: number,
): Quote {
  const chosen = games
    .filter((game) => Object.hasOwn(selection, game.id))
    .map((game) => ({
      game,
      mode: selection[game.id],
      price: modePrice(game, selection[game.id], minutes),
    }));

  const priced = chosen
    .flatMap((item) => (item.price === null ? [] : [{ ...item, price: item.price }]))
    .sort((a, b) => b.price - a.price)
    .map((item, index) => ({
      ...item,
      discounted: index > 0 && pricing.comboDiscountPct > 0,
      final: index > 0 ? applyDiscount(item.price, pricing) : item.price,
    }));
  const pending = chosen
    .filter((item) => item.price === null)
    .map((item) => ({ ...item, final: null, discounted: false }));

  const subtotal = priced.reduce((sum, item) => sum + item.price, 0);
  const total = priced.reduce((sum, item) => sum + item.final, 0);
  const benefits = sortedBenefits(pricing);

  return {
    items: [...priced, ...pending],
    pricedCount: priced.length,
    pendingCount: pending.length,
    subtotal,
    total,
    saving: subtotal - total,
    unlocked: benefits.filter((benefit) => total > benefit.above),
    next: benefits.find((benefit) => total <= benefit.above),
  };
}

export type Travel = {
  status: "free" | "priced" | "pending";
  cost: number;
  // Beneficio ya desbloqueado que depende de una distancia todavía sin calcular.
  maybeFree: Benefit | undefined;
};

export function travelFor(quote: Quote, place: Pick<EventLocation, "km" | "travelCost"> | null): Travel {
  const benefits = quote.unlocked.filter((benefit) => benefit.kind === "freeTravel");
  const km = place?.km ?? null;
  const isFree = benefits.some(({ maxKm }) => maxKm === undefined || (km !== null && km <= maxKm));
  if (isFree) return { status: "free", cost: 0, maybeFree: undefined };
  if (place && place.travelCost !== null)
    return { status: "priced", cost: place.travelCost, maybeFree: undefined };
  return { status: "pending", cost: 0, maybeFree: km === null ? benefits[0] : undefined };
}

// El presupuesto de cada día. Un evento tiene uno solo, y ahí `date` no se usa.
export type QuoteDay = { date: string; quote: Quote };

// El descuento por combo, los beneficios y el traslado se calculan por día: acá
// solo se suman.
export function sumDays(days: QuoteDay[], place: Pick<EventLocation, "km" | "travelCost"> | null) {
  const sum = (value: (day: QuoteDay) => number) => days.reduce((total, day) => total + value(day), 0);
  const travels = days.map(({ quote }) => travelFor(quote, place));
  return {
    gamesCount: sum(({ quote }) => quote.items.length),
    pricedCount: sum(({ quote }) => quote.pricedCount),
    pendingCount: sum(({ quote }) => quote.pendingCount),
    subtotal: sum(({ quote }) => quote.subtotal),
    total: sum(({ quote }) => quote.total),
    saving: sum(({ quote }) => quote.saving),
    travelCost: travels.reduce((total, travel) => total + travel.cost, 0),
    travelPending: travels.some((travel) => travel.status === "pending"),
  };
}

// Regalos que no dependen de la distancia (el traslado se muestra aparte).
export const giftsOf = (quote: Quote) => quote.unlocked.filter((benefit) => benefit.kind !== "freeTravel");

export function formatPrice(value: number) {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export function formatMinutes(minutes: number, style: "short" | "long" = "short") {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (style === "short") return rest ? `${hours} h ${rest}` : `${hours} h`;
  if (rest) return `${hours} h ${rest} min`;
  return hours === 1 ? "1 hora" : `${hours} horas`;
}

export function formatEventDate(date: string) {
  if (!date) return "Sin fecha todavía";
  return new Date(`${date}T12:00`).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatPlace(place: EventLocation | null) {
  if (!place) return "Lugar a definir";
  return place.km === null ? place.address : `${place.address} (${formatKm(place.km)})`;
}

// Mensaje de respaldo: solo se usa si el pedido no se pudo guardar.
export function buildQuoteMessage(kind: Kind, days: QuoteDay[], minutes: number, event: EventDetails) {
  const sum = sumDays(days, event.place);
  const total = sum.pricedCount ? formatPrice(sum.total + sum.travelCost) : "a cotizar";
  const hasPending = sum.pricedCount > 0 && (sum.pendingCount > 0 || sum.travelPending);
  const isColonia = kind === "colonia";

  return [
    "¡Hola! Armé un presupuesto en la web.",
    "",
    `Nombre: ${event.name}`,
    `WhatsApp: ${event.phone}`,
    `Evento: ${event.type}`,
    `Edades: ${event.ages.join(", ")}`,
    `Personas: ${event.people}`,
    `Lugar: ${formatPlace(event.place)}`,
    isColonia ? `Días: ${formatDays(days.map((day) => day.date))}` : `Fecha: ${formatEventDate(event.date)}`,
    `Duración: ${formatMinutes(minutes, "long")} de juego${isColonia ? " por día" : ""}`,
    ...days.flatMap(({ date, quote }) => {
      const travel = travelFor(quote, event.place);
      const travelText = { free: "gratis", priced: formatPrice(travel.cost), pending: "a cotizar" }[travel.status];
      return [
        "",
        isColonia ? `Juegos del ${formatLongDay(date)}:` : "Juegos:",
        ...quote.items.map((item) => {
          const name = `${item.game.name}${item.game.modes.length > 1 ? ` (${item.mode})` : ""}`;
          return `• ${name}: ${item.final === null ? "a cotizar" : formatPrice(item.final)}`;
        }),
        ...giftsOf(quote).map((benefit) => `• Beneficio: ${benefit.label}`),
        `• Traslado: ${travelText}`,
      ];
    }),
    "",
    `Total estimado: ${total}${hasPending ? " + lo que queda por cotizar" : ""}`,
    "¿Tienen disponibilidad?",
  ].join("\n");
}
