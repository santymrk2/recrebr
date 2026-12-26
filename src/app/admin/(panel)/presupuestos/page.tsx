import Link from "next/link";
import { adminPath } from "@/lib/adminPath.server";
import { requireAdmin } from "@/lib/auth";
import { formatDays } from "@/lib/calendar";
import { formatDay, formatPrice } from "@/lib/format";
import { listQuotes } from "@/lib/quotes/store";
import { gameNames, STATUSES } from "@/lib/quotes/types";
import { StatusSelect } from "./StatusSelect";

type Search = { estado?: string | string[]; q?: string | string[] };
const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function QuotesPage({ searchParams }: { searchParams: Search }) {
  requireAdmin();
  const status = STATUSES.find((s) => s.id === one(searchParams.estado))?.id;
  const search = one(searchParams.q).slice(0, 80);
  const quotes = await listQuotes({ status, search });
  const tab = (id?: string) => {
    const params = new URLSearchParams({ ...(id ? { estado: id } : {}), ...(search ? { q: search } : {}) });
    return adminPath(`/presupuestos${params.size ? `?${params}` : ""}`);
  };
  return (
    <>
      <div className="adm-head">
        <h1>Presupuestos</h1>
        <form className="adm-search" role="search">
          {status && <input type="hidden" name="estado" value={status} />}
          <input type="search" name="q" defaultValue={search} placeholder="Buscar por nombre o teléfono" aria-label="Buscar por nombre o teléfono" />
        </form>
      </div>
      <nav className="adm-tabs" aria-label="Etapas">
        <Link href={tab()} aria-current={status ? undefined : "page"}>Todos</Link>
        {STATUSES.map((s) => (
          <Link key={s.id} href={tab(s.id)} aria-current={status === s.id ? "page" : undefined}>
            {s.name}
          </Link>
        ))}
      </nav>
      {quotes.length ? (
        <ul className="adm-quotes">
          {quotes.map((q) => (
            <li key={q.id} className="adm-card">
              <Link className="adm-quote-main" href={adminPath(`/presupuestos/${q.id}`)}>
                <span><b>{q.customerName}</b> <small>Nº {q.id}</small></span>
                <span>{gameNames(q.details)}</span>
              </Link>
              <div className="adm-quote-event">
                <span>
                  {q.details.days
                    ? `Colonia: ${formatDays(q.details.days.map((day) => day.date))}`
                    : q.eventDate ? formatDay(q.eventDate) : "Sin fecha"}
                </span>
                <small>{q.details.location?.address ?? "Sin lugar"}</small>
              </div>
              <strong>{q.finalPrice ?? q.details.total ? formatPrice(q.finalPrice ?? q.details.total) : "A cotizar"}</strong>
              <StatusSelect id={q.id} status={q.status} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="adm-card adm-muted">
          {search || status ? "No hay presupuestos que coincidan." : "Todavía no hay presupuestos."}
        </p>
      )}
      {quotes.length === 300 && <p className="adm-muted">Se muestran los últimos 300. Usá el buscador para encontrar anteriores.</p>}
    </>
  );
}
