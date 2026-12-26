import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatDay, formatMoment, formatPrice } from "@/lib/format";
import { countByStatus, listQuotes } from "@/lib/quotes/store";
import { STATUSES } from "@/lib/quotes/types";
import { StatusSelect } from "./StatusSelect";

type Search = { estado?: string | string[]; q?: string | string[] };
const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function QuotesPage({ searchParams }: { searchParams: Search }) {
  requireAdmin();
  const status = STATUSES.find((s) => s.id === one(searchParams.estado))?.id;
  const search = one(searchParams.q).slice(0, 80);
  const [quotes, counts] = await Promise.all([listQuotes({ status, search }), countByStatus()]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const tab = (id?: string) => {
    const params = new URLSearchParams({ ...(id ? { estado: id } : {}), ...(search ? { q: search } : {}) });
    return `/admin/presupuestos${params.size ? `?${params}` : ""}`;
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
        <Link href={tab()} aria-current={status ? undefined : "page"}>Todos <small>{total}</small></Link>
        {STATUSES.map((s) => (
          <Link key={s.id} href={tab(s.id)} aria-current={status === s.id ? "page" : undefined}>
            {s.name} <small>{counts[s.id] ?? 0}</small>
          </Link>
        ))}
      </nav>
      {quotes.length ? (
        <ul className="adm-quotes">
          {quotes.map((q) => (
            <li key={q.id} className="adm-card">
              <Link className="adm-quote-main" href={`/admin/presupuestos/${q.id}`}>
                <b>{q.customerName}</b>
                <small>Nº {q.id} · {formatMoment(q.createdAt)}</small>
                <span>{q.details.items.map((i) => i.name).join(", ")}</span>
              </Link>
              <div className="adm-quote-event">
                <span>{q.eventDate ? formatDay(q.eventDate) : "Sin fecha"}</span>
                <small>{q.details.location?.address ?? "Sin lugar"}</small>
              </div>
              <strong>{q.finalPrice ?? q.details.total ? formatPrice(q.finalPrice ?? q.details.total) : "A cotizar"}</strong>
              <StatusSelect id={q.id} status={q.status} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="adm-card adm-muted">
          {search || status ? "No hay presupuestos con ese filtro." : "Cuando un cliente pida un presupuesto en la web, aparece acá."}
        </p>
      )}
      {quotes.length === 300 && <p className="adm-muted">Se muestran los últimos 300. Usá el buscador para encontrar anteriores.</p>}
    </>
  );
}
