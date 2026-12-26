import type { Benefit } from "@/lib/config/types";

// Las etapas de una venta, en orden.
export const STATUSES = [
  { id: "nuevo", name: "Nuevo" },
  { id: "contactado", name: "Contactado" },
  { id: "enviado", name: "Presupuesto enviado" },
  { id: "confirmado", name: "Confirmado" },
  { id: "realizado", name: "Realizado" },
  { id: "perdido", name: "Perdido" },
] as const;

export type QuoteStatus = (typeof STATUSES)[number]["id"];

export type QuoteItem = {
  gameId: string;
  name: string;
  mode: string | null;
  /** Precio de lista por toda la duración. null = a cotizar. */
  price: number | null;
  /** Con el descuento por combo aplicado. */
  finalPrice: number | null;
};

export type QuoteLocation = {
  address: string;
  /** Id de Google Maps. null = la dirección se escribió a mano. */
  placeId: string | null;
  /** Solo ida. */
  km: number | null;
  /** null = a cotizar. */
  travelCost: number | null;
};

export type QuoteDay = {
  /** yyyy-mm-dd */
  date: string;
  items: QuoteItem[];
  benefits: Benefit[];
  /** null = a cotizar. */
  travelCost: number | null;
};

// Foto del pedido al momento de enviarlo: si después cambian los precios o se
// borra un juego, el presupuesto guardado no se altera.
export type QuoteDetails = {
  /** En una colonia, por día. */
  durationMinutes: number;
  /** Solo en una colonia: cada día con lo suyo, en orden. Lo de abajo (juegos,
   *  beneficios, traslado y totales) es la suma de todos los días. */
  days?: QuoteDay[];
  items: QuoteItem[];
  event: { type: string; ages: string[]; people: string };
  location: QuoteLocation | null;
  benefits: Benefit[];
  gamesTotal: number;
  saving: number;
  /** Juegos + traslado ya cotizados. */
  total: number;
};

export type Quote = {
  id: number;
  createdAt: string;
  status: QuoteStatus;
  customerName: string;
  customerPhone: string;
  /** En una colonia, el primer día. */
  eventDate: string | null;
  details: QuoteDetails;
  finalPrice: number | null;
  deposit: number | null;
  notes: string;
};

/** Los juegos del pedido sin repetir los que van varios días. */
export const gameNames = (details: QuoteDetails) =>
  [...new Set(details.items.map((item) => item.name))].join(", ");
