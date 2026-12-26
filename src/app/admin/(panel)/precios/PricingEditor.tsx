"use client";

import { useState } from "react";
import type { Benefit, PricingConfig } from "@/lib/config/types";
import { formatDuration } from "@/lib/format";
import { saveSection } from "../../actions";
import { NumberField, SaveBar, TextField } from "../fields";
import { useSave } from "../useSave";

const KINDS: Record<Benefit["kind"], string> = {
  gift: "Regalo", extraMinutes: "Tiempo extra", freeTravel: "Traslado gratis",
};

export function PricingEditor({ initial }: { initial: PricingConfig }) {
  const save = useSave();
  const [pricing, setPricing] = useState(initial);
  const [duration, setDuration] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const change = (changes: Partial<PricingConfig>) => { setPricing((p) => ({ ...p, ...changes })); save.touch(); };
  const benefit = (i: number, changes: Partial<Benefit>) =>
    change({ benefits: pricing.benefits.map((b, k) => (k === i ? { ...b, ...changes } : b)) });
  const canAdd = duration !== null && Number.isInteger(duration) && duration >= 15 && duration <= 1440 && !pricing.durations.includes(duration);
  return (
    <>
      <h1>Precios</h1>
      <p className="adm-muted">El precio de cada juego se cambia en Juegos. Acá van las reglas generales.</p>
      <section className="adm-card adm-stack">
        <h2>Descuento por combo</h2>
        <NumberField
          label="Desde el segundo juego" suffix="%" value={pricing.comboDiscountPct}
          onChange={(v) => change({ comboDiscountPct: v ?? 0 })} hint="El juego más caro va siempre a precio completo."
        />
      </section>
      <section className="adm-card adm-stack">
        <h2>Duraciones</h2>
        <ul className="adm-chips">
          {pricing.durations.map((d) => (
            <li key={d}>{formatDuration(d)}
              <button type="button" aria-label={`Quitar ${formatDuration(d)}`} onClick={() => change({ durations: pricing.durations.filter((x) => x !== d) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="adm-mode">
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
        <p className="adm-muted">Se desbloquean cuando el total de juegos supera el monto.</p>
        {pricing.benefits.map((b, i) => (
          <div className="adm-benefit" key={i}>
            <div className="adm-grid">
              <NumberField label="Superando" prefix="$" value={b.above} onChange={(v) => benefit(i, { above: v ?? 0 })} />
              <label className="adm-field"><span>Tipo</span>
                <select value={b.kind} onChange={(e) => benefit(i, { kind: e.target.value as Benefit["kind"] })}>
                  {Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <TextField label="Qué se lleva" maxLength={100} value={b.label} onChange={(label) => benefit(i, { label })} />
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
