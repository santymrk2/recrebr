import Link from "next/link";
import { notFound } from "next/navigation";
import { BackIcon } from "@/components/quote/icons";
import { adminPath } from "@/lib/adminPath.server";
import { requireAdmin } from "@/lib/auth";
import { formatDays, formatLongDay } from "@/lib/calendar";
import { formatDay, formatMinutes, formatMoment, formatPrice } from "@/lib/format";
import { buildReply, whatsappTo } from "@/lib/quotes/reply";
import { getQuote } from "@/lib/quotes/store";
import { SaleForm } from "./SaleForm";

export default async function QuotePage({ params }: { params: { id: string } }) {
  requireAdmin();
  const id = Number(params.id);
  const quote = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getQuote(id) : null;
  if (!quote) notFound();
  const { details: d } = quote;
  const price = (n: number | null) => (n === null ? "A cotizar" : formatPrice(n));
  // Un pedido para un solo día se muestra igual que un día de colonia, sin la fecha.
  const days = d.days ?? [{ date: "", items: d.items, benefits: d.benefits, travelCost: d.location?.travelCost ?? null }];
  const total = (
    <li className="adm-total"><span>Total calculado{d.saving > 0 && <small> con {formatPrice(d.saving)} de descuento</small>}</span><b>{d.total ? formatPrice(d.total) : "A cotizar"}</b></li>
  );
  return (
    <>
      <p><Link className="adm-back" href={adminPath("/presupuestos")}><BackIcon size={20} /> Presupuestos</Link></p>
      <div className="adm-head">
        <div>
          <h1>{quote.customerName}</h1>
          <p className="adm-muted">Presupuesto Nº {quote.id} · {formatMoment(quote.createdAt)}</p>
        </div>
        <a className="adm-btn" href={whatsappTo(quote.customerPhone, buildReply(quote))} target="_blank" rel="noreferrer">
          Responder por WhatsApp
        </a>
      </div>
      <div className="adm-cols adm-cols-sale">
        <div className="adm-stack">
          <section className="adm-card">
            <h2>{d.days ? "Colonia" : "Evento"}</h2>
            <dl className="adm-dl">
              <dt>Teléfono</dt><dd>{quote.customerPhone}</dd>
              {d.days ? <><dt>Días</dt><dd>{formatDays(d.days.map((day) => day.date))}</dd></> : <><dt>Fecha</dt><dd>{quote.eventDate ? formatDay(quote.eventDate) : "Todavía sin fecha"}</dd></>}
              <dt>Lugar</dt><dd>{d.location?.address ?? "Sin definir"}{d.location?.km != null && ` · ${d.location.km.toLocaleString("es-AR")} km`}</dd>
              {!d.days && <><dt>Festejo</dt><dd>{d.event.type || "—"}</dd></>}
              <dt>Edades</dt><dd>{d.event.ages.join(", ") || "—"}</dd>
              <dt>Personas</dt><dd>{d.event.people || "—"}</dd>
              <dt>Duración</dt><dd>{formatMinutes(d.durationMinutes)}{d.days && " por día"}</dd>
            </dl>
          </section>
          <section className="adm-card">
            <h2>Pedido</h2>
            {days.map((day) => (
              <div key={day.date} className="adm-day">
                {d.days && <h3>{formatLongDay(day.date)}</h3>}
                <ul className="adm-lines">
                  {day.items.map((i) => (
                    <li key={i.gameId}><span>{i.name}{i.mode && <small> {i.mode}</small>}</span><b>{price(i.finalPrice)}</b></li>
                  ))}
                  <li><span>Traslado</span><b>{day.travelCost === 0 ? "Gratis" : price(day.travelCost)}</b></li>
                  {day.benefits.filter((b) => b.kind !== "freeTravel").map((b) => (
                    <li key={b.label}><span>{b.label}</span><b>De regalo</b></li>
                  ))}
                  {!d.days && total}
                </ul>
              </div>
            ))}
            {d.days && <ul className="adm-lines adm-lines-total">{total}</ul>}
          </section>
        </div>
        <SaleForm quote={quote} />
      </div>
    </>
  );
}
