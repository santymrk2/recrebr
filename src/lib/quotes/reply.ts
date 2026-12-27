import { formatDays, formatShortDay } from "@/lib/calendar";
import { formatDay, formatPrice } from "@/lib/format";
import { normalizePhone } from "@/lib/phone";
import type { Quote, QuoteItem } from "./types";

/** Link a WhatsApp del cliente. Un número argentino se toma como celular (54 9). */
export function whatsappTo(phone: string, message: string) {
  // Los pedidos viejos pueden tener un número incompleto: va como lo escribieron.
  const digits = (normalizePhone(phone) ?? phone).replace(/\D/g, "").replace(/^54(?!9)/, "549");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildReply(quote: Quote) {
  const { details: d } = quote;
  const pending = d.items.some((i) => i.finalPrice === null) || d.location?.travelCost == null;
  const names = (items: QuoteItem[]) => items.map((i) => i.name + (i.mode ? ` (${i.mode})` : "")).join(", ");
  const total = quote.finalPrice ?? d.total;
  return [
    `¡Hola ${quote.customerName}! Somos B&R. Recibimos tu pedido de presupuesto Nº ${quote.id}.`,
    "",
    ...(d.days
      ? [`Días: ${formatDays(d.days.map((day) => day.date))}`]
      : quote.eventDate ? [`Fecha: ${formatDay(quote.eventDate)}`] : []),
    ...(d.location ? [`Lugar: ${d.location.address}`] : []),
    ...(d.days
      ? ["Juegos:", ...d.days.map((day) => `• ${formatShortDay(day.date)}: ${names(day.items)}`)]
      : [`Juegos: ${names(d.items)}`]),
    ...(total ? [`Total: ${formatPrice(total)}${quote.finalPrice === null && pending ? " + lo que queda por cotizar" : ""}`] : []),
  ].join("\n");
}
