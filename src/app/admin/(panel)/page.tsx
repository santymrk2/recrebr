import Link from "next/link";
import { adminPath } from "@/lib/adminPath.server";
import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { rankGames } from "@/lib/gameEvents";
import { formatDay, formatMoment, formatPrice } from "@/lib/format";
import { hasOrigin } from "@/lib/travel";
import { getPushPublicKey } from "@/lib/push";
import { listQuotes, listUpcoming } from "@/lib/quotes/store";
import { gameNames } from "@/lib/quotes/types";
import { GameRanking } from "./GameRanking";
import { Notifications } from "./Notifications";

export default async function HomePage() {
  requireAdmin();
  const [upcoming, fresh, config, publicKey, ranking] = await Promise.all([listUpcoming(), listQuotes({ status: "nuevo" }), getConfig(), getPushPublicKey(), rankGames()]);
  const unpriced = config.games.filter((g) => g.inCalculator && !g.modes.length).length;
  const { travel } = config;
  const open = hasOrigin(travel);
  const todo = [
    !travel.costPerKm && { href: adminPath("/traslado"), text: "Cargá el costo por km para que el traslado se calcule solo." },
    unpriced > 0 && { href: adminPath("/juegos"), text: `${unpriced} juegos de la calculadora no tienen precio y salen “a consultar”.` },
  ].filter((t): t is { href: string; text: string } => Boolean(t));

  return (
    <>
      <h1>Inicio</h1>
      {!open && (
        <section className="adm-card adm-alert" role="alert">
          <div>
            <h2>La calculadora está cerrada</h2>
            <p>Los clientes no pueden pedir presupuestos hasta que cargues la dirección de salida.</p>
          </div>
          <Link className="adm-btn" href={adminPath("/traslado")}>Cargar dirección</Link>
        </section>
      )}
      {todo.length > 0 && (
        <section className="adm-card adm-todo">
          <h2>Falta completar</h2>
          <ul className="adm-list">{todo.map((t) => <li key={t.text}><Link href={t.href}>{t.text}<span aria-hidden="true">→</span></Link></li>)}</ul>
        </section>
      )}
      <div className="adm-cols">
        <section className="adm-card">
          <h2>Pedidos nuevos</h2>
          {fresh.length ? (
            <ul className="adm-list">
              {fresh.slice(0, 6).map((q) => (
                <li key={q.id}><Link href={adminPath(`/presupuestos/${q.id}`)}>
                  <span><b>{q.customerName}</b><small>{formatMoment(q.createdAt)} · {q.details.days && "Colonia · "}{gameNames(q.details)}</small></span>
                  <strong>{q.details.total ? formatPrice(q.details.total) : "A cotizar"}</strong>
                </Link></li>
              ))}
            </ul>
          ) : <p className="adm-muted">No hay pedidos nuevos.</p>}
        </section>
        <section className="adm-card">
          <h2>Próximos eventos</h2>
          {upcoming.length ? (
            <ul className="adm-list">
              {upcoming.map((q) => (
                <li key={q.id}><Link href={adminPath(`/presupuestos/${q.id}`)}>
                  <span><b>{formatDay(q.eventDate!)}</b><small>{q.details.days && "Colonia · "}{q.customerName}{q.details.location ? ` · ${q.details.location.address}` : ""}</small></span>
                  <strong>{formatPrice(q.finalPrice ?? q.details.total)}</strong>
                </Link></li>
              ))}
            </ul>
          ) : <p className="adm-muted">No hay eventos confirmados.</p>}
        </section>
      </div>
      <div className="adm-cols adm-cols-rank">
        <GameRanking title="Juegos más pedidos" games={ranking.requested} empty="Todavía no hay pedidos." />
        <GameRanking title="Más tocados en el mundito" games={ranking.touched} empty="Todavía no hay toques." />
        <GameRanking title="Más jugados en la web" games={ranking.played} empty="Todavía no hay partidas." />
      </div>
      <Notifications publicKey={publicKey} />
    </>
  );
}
