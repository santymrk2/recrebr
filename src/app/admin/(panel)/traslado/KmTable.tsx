"use client";

import { useEffect, useMemo, useState } from "react";
import { PROVINCES, searchLocalities, type Locality } from "@/lib/travel";

/** Todas las localidades de una provincia, de la más cercana a la más lejana. */
export function KmTable({ overrides, onChange }: {
  overrides: Record<string, number>; onChange: (id: string, km: number | null) => void;
}) {
  const [province, setProvince] = useState<string>(PROVINCES[0].id);
  const [query, setQuery] = useState("");
  const [list, setList] = useState<Locality[] | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setList("loading");
    fetch(`/api/localidades?provincia=${province}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((rows: Locality[]) => setList(rows.sort((a, b) => estimated(a) - estimated(b))))
      .catch(() => { if (!controller.signal.aborted) setList("error"); });
    return () => controller.abort();
  }, [province, attempt]);

  const rows = useMemo(() => (Array.isArray(list) ? searchLocalities(list, query) : []), [list, query]);

  return (
    <>
      <div className="adm-grid">
        <label className="adm-field">
          <span>Provincia</span>
          <select value={province} onChange={(e) => setProvince(e.target.value)}>
            {PROVINCES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="adm-field">
          <span>Buscar localidad</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <p className="adm-muted">Son km estimados, solo de ida. Escribí encima para corregirlos; si lo borrás, vuelve el estimado.</p>
      {list === "error" ? (
        <div className="adm-km adm-km-message">
          <p className="adm-error">No se pudieron cargar las localidades.</p>
          <button type="button" className="adm-btn adm-btn-alt" onClick={() => setAttempt((n) => n + 1)}>Volver a intentar</button>
        </div>
      ) : list === "loading" ? (
        <div className="adm-km" role="status" aria-label="Cargando localidades">
          {Array.from({ length: 7 }, (_, i) => <div key={i} className="adm-km-row"><i className="adm-skel" /><i className="adm-skel" /></div>)}
        </div>
      ) : rows.length === 0 ? (
        <div className="adm-km adm-km-message"><p>Ninguna localidad coincide con “{query}”.</p></div>
      ) : (
        <ul className="adm-km">
          {rows.map((row) => <Row key={row.id} row={row} km={overrides[row.id]} onChange={onChange} />)}
        </ul>
      )}
    </>
  );
}

const estimated = (row: Locality) => row.estimatedKm ?? row.km;

function Row({ row, km, onChange }: { row: Locality; km: number | undefined; onChange: (id: string, km: number | null) => void }) {
  return (
    <li>
      <label className="adm-km-row">
        <span><b>{row.name}</b>{row.area && row.area !== row.name && <small>{row.area}</small>}</span>
        {km !== undefined && <em>Corregido</em>}
        <span className="adm-affix">
          <input
            inputMode="numeric" maxLength={4} aria-label={`Km a ${row.name}`}
            placeholder={String(estimated(row))} value={km ?? ""}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "");
              onChange(row.id, digits ? Number(digits) : null);
            }}
          />
          <i>km</i>
        </span>
      </label>
    </li>
  );
}
