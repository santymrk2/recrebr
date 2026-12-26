"use client";

import { useState } from "react";
import type { TravelConfig } from "@/lib/config/types";
import { formatPrice } from "@/lib/format";
import { saveSection } from "../../actions";
import { Check, NumberField, SaveBar, TextField } from "../fields";
import { useSave } from "../useSave";

export function TravelEditor({ initial }: { initial: TravelConfig }) {
  const save = useSave();
  const [travel, setTravel] = useState(initial);
  const change = (changes: Partial<TravelConfig>) => { setTravel((t) => ({ ...t, ...changes })); save.touch(); };
  const example = Math.max(20 - travel.freeKm, 0) * (travel.roundTrip ? 2 : 1) * travel.costPerKm;
  return (
    <>
      <h1>Traslado</h1>
      <section className="adm-card adm-stack">
        <h2>Costo</h2>
        <div className="adm-grid">
          <NumberField label="Costo por km" prefix="$" value={travel.costPerKm || null} onChange={(v) => change({ costPerKm: v ?? 0 })} hint="Vacío = el traslado sale “a cotizar”." />
          <NumberField label="Km sin cargo" suffix="km" value={travel.freeKm} onChange={(v) => change({ freeKm: v ?? 0 })} />
        </div>
        <Check label="Cobrar ida y vuelta" checked={travel.roundTrip} onChange={(roundTrip) => change({ roundTrip })} />
        {example > 0 && <p>Un evento a 20 km paga <b>{formatPrice(example)}</b> de traslado.</p>}
      </section>
      <section className="adm-card adm-stack">
        <h2>Desde dónde salen</h2>
        <TextField label="Dirección" maxLength={200} value={travel.originLabel} onChange={(originLabel) => change({ originLabel })} />
        <div className="adm-grid">
          <NumberField label="Latitud" value={travel.originLat} onChange={(originLat) => change({ originLat })} />
          <NumberField label="Longitud" value={travel.originLng} onChange={(originLng) => change({ originLng })} />
        </div>
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("travel", travel))} />
    </>
  );
}
