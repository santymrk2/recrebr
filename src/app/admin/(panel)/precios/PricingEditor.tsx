"use client";

import Link from "next/link";
import { useState } from "react";
import type { Benefit, PricingConfig } from "@/lib/config/types";
import { formatMinutes } from "@/lib/format";
import { saveSection } from "../../actions";
import { useAdminPath } from "../../AdminBase";
import { NumberField, SaveBar, TextField } from "../fields";
import { useSave } from "../useSave";

const KINDS: Record<Benefit["kind"], string> = {
  gift: "Regalo", extraMinutes: "Tiempo extra", freeTravel: "Traslado gratis",
};

export function PricingEditor({ initial }: { initial: PricingConfig }) {
  const save = useSave();
  const adminPath = useAdminPath();
  const [pricing, setPricing] = useState(initial);
  const [duration, setDuration] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const change = (changes: Partial<PricingConfig>) => { setPricing((p) => ({ ...p, ...changes })); save.touch(); };
  const benefit = (i: number, changes: Partial<Benefit>) =>
    change({ benefits: pricing.benefits.map((b, k) => (k === i ? { ...b, ...changes } : b)) });
  const canAdd = duration !== null && Number.isInteger(duration) && duration >= 15 && duration <= 1440 && !pricing.durations.includes(duration);
  return (
    <>
      <div>
        <h1>Precios</h1>
        <p className="adm-muted">El precio de cada juego se cambia en <Link href={adminPath("/juegos")}>Juegos</Link>.</p>
      </div>
      <section className="adm-card adm-stack">
        <h2>Descuento por combo</h2>
        <div className="adm-grid adm-grid-4">
          <NumberField
            label="Desde el segundo juego" suffix="%" value={pricing.comboDiscountPct}
            onChange={(v) => change({ comboDiscountPct: v ?? 0 })} hint="El más caro va a precio completo."
          />
        </div>
      </section>
      <section className="adm-card adm-stack">
        <h2>Duraciones</h2>
        <ul className="adm-chips">
          {pricing.durations.map((d) => (
            <li key={d}>{formatMinutes(d)}
              <button type="button" aria-label={`Quitar ${formatMinutes(d)}`} onClick={() => change({ durations: pricing.durations.filter((x) => x !== d) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="adm-grid adm-grid-4 adm-mode">
          <NumberField key={round} label="Otra duración" suffix="min" value={duration} onChange={setDuration} />
          <button type="button" className="adm-btn adm-btn-alt" disabled={!canAdd} onClick={() => {
            change({ durations: [...pricing.durations, duration!].sort((a, b) => a - b) });
            setDuration(null);
            setRound((r) => r + 1);
          }}>Agregar</button>
        </div>
      </section>
      <section className="adm-card adm-stack">
        <h2>Beneficios</h2>
        {pricing.benefits.map((b, i) => (
          <div className="adm-benefit" key={i}>
            <div className="adm-grid adm-grid-4">
              <NumberField label="Si los juegos suman más de" prefix="$" value={b.above} onChange={(v) => benefit(i, { above: v ?? 0 })} />
              <label className="adm-field"><span>Tipo</span>
                <select value={b.kind} onChange={(e) => benefit(i, { kind: e.target.value as Benefit["kind"] })}>
                  {Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <TextField label="Qué recibe el cliente" maxLength={100} value={b.label} onChange={(label) => benefit(i, { label })} />
              <TextField label="Nombre corto" maxLength={40} value={b.short} onChange={(short) => benefit(i, { short })} />
              {b.kind === "freeTravel" && (
                <NumberField label="Hasta" suffix="km" value={b.maxKm ?? null} onChange={(v) => benefit(i, { maxKm: v ?? undefined })} hint="Vacío = a cualquier distancia." />
              )}
            </div>
            <button type="button" className="adm-link adm-danger" onClick={() => change({ benefits: pricing.benefits.filter((_, k) => k !== i) })}>Quitar beneficio</button>
          </div>
        ))}
        <button type="button" className="adm-btn adm-btn-alt" onClick={() => change({ benefits: [...pricing.benefits, { above: 0, label: "", short: "", kind: "gift" }] })}>
          Agregar beneficio
        </button>
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("pricing", pricing))} />
    </>
  );
}
