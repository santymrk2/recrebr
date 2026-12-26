import { formatDays, formatShortDay } from "@/lib/calendar";
import { formatDay, formatPrice } from "@/lib/format";
import type { Quote, QuoteItem } from "./types";

/** Link a WhatsApp del cliente. Un número argentino sin prefijo se toma como celular. */
export function whatsappTo(phone: string, message: string) {
  let digits = phone.replace(/\D/g, "").replace(/^00/, "");
  if (!digits.startsWith("54") || digits.length <= 10) {
    // "+" adelante y otro código de país: se respeta tal cual.
    if (!phone.trim().startsWith("+")) digits = `549${digits.replace(/^0/, "")}`;
  } else if (!digits.startsWith("549")) {
    digits = `549${digits.slice(2).replace(/^0/, "")}`;
  }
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
