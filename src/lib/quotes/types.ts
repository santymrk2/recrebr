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

// Foto del pedido al momento de enviarlo: si después cambian los precios o se
// borra un juego, el presupuesto guardado no se altera.
export type QuoteDetails = {
  durationMinutes: number;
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
  eventDate: string | null;
  details: QuoteDetails;
  finalPrice: number | null;
  deposit: number | null;
  notes: string;
};
