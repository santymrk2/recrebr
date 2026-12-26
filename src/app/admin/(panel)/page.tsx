import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { formatDay, formatMoment, formatPrice } from "@/lib/format";
import { getSummary, listQuotes } from "@/lib/quotes/store";

export default async function SummaryPage() {
  requireAdmin();
  const [summary, fresh, config] = await Promise.all([getSummary(), listQuotes({ status: "nuevo" }), getConfig()]);
  const unpriced = config.games.filter((g) => g.inCalculator && !g.modes.length).length;
  const { travel } = config;
  const todo = [
    !travel.costPerKm && { href: "/admin/traslado", text: "Cargá el costo por km para que el traslado se calcule solo." },
    !travel.originPlaceId && { href: "/admin/traslado", text: "Cargá desde dónde salen, así se calculan los km." },
    unpriced > 0 && { href: "/admin/juegos", text: `${unpriced} juegos de la calculadora no tienen precio y salen “a cotizar”.` },
  ].filter((t): t is { href: string; text: string } => Boolean(t));

  return (
    <>
      <h1>Resumen</h1>
      <div className="adm-stats">
        <div className="adm-stat"><span>Pedidos sin atender</span><b>{fresh.length}</b></div>
        <div className="adm-stat"><span>Ventas por cerrar</span><b>{formatPrice(summary.open)}</b></div>
        <div className="adm-stat"><span>Eventos de este mes</span><b>{formatPrice(summary.month)}</b></div>
        <div className="adm-stat"><span>Falta cobrar</span><b>{formatPrice(summary.owed)}</b></div>
      </div>
      {todo.length > 0 && (
        <section className="adm-card adm-todo">
          <h2>Para completar</h2>
          <ul>{todo.map((t) => <li key={t.text}><Link href={t.href}>{t.text}</Link></li>)}</ul>
        </section>
      )}
      <div className="adm-cols">
        <section className="adm-card">
          <h2>Pedidos nuevos</h2>
          {fresh.length ? (
            <ul className="adm-list">
              {fresh.slice(0, 6).map((q) => (
                <li key={q.id}><Link href={`/admin/presupuestos/${q.id}`}>
                  <span><b>{q.customerName}</b><small>{formatMoment(q.createdAt)} · {q.details.items.map((i) => i.name).join(", ")}</small></span>
                  <strong>{q.details.total ? formatPrice(q.details.total) : "A cotizar"}</strong>
                </Link></li>
              ))}
            </ul>
          ) : <p className="adm-muted">No hay pedidos sin atender.</p>}
        </section>
        <section className="adm-card">
          <h2>Próximos eventos</h2>
          {summary.upcoming.length ? (
            <ul className="adm-list">
              {summary.upcoming.map((q) => (
                <li key={q.id}><Link href={`/admin/presupuestos/${q.id}`}>
                  <span><b>{formatDay(q.eventDate!)}</b><small>{q.customerName}{q.details.location ? ` · ${q.details.location.address}` : ""}</small></span>
                  <strong>{formatPrice(q.finalPrice ?? q.details.total)}</strong>
                </Link></li>
              ))}
            </ul>
          ) : <p className="adm-muted">Los pedidos confirmados con fecha aparecen acá.</p>}
        </section>
      </div>
    </>
  );
}
