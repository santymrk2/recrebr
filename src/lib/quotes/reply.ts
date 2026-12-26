import { formatDay, formatPrice } from "@/lib/format";
import type { Quote } from "./types";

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
  const total = quote.finalPrice ?? d.total;
  return [
    `¡Hola ${quote.customerName}! Somos B&R. Recibimos tu pedido de presupuesto Nº ${quote.id}.`,
    "",
    ...(quote.eventDate ? [`Fecha: ${formatDay(quote.eventDate)}`] : []),
    ...(d.location ? [`Lugar: ${d.location.address}`] : []),
    `Juegos: ${d.items.map((i) => i.name + (i.mode ? ` (${i.mode})` : "")).join(", ")}`,
    ...(total ? [`Total: ${formatPrice(total)}${quote.finalPrice === null && pending ? " + lo que queda por cotizar" : ""}`] : []),
  ].join("\n");
}
