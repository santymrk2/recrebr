"use client";

import { useState } from "react";
import type { TravelConfig } from "@/lib/travel";
import { saveSection } from "../../actions";
import { Check, NumberField, SaveBar, TextField } from "../fields";
import { useSave } from "../useSave";
import { KmTable } from "./KmTable";

/** "-34.6037, -58.3816", tal como las copia Google Maps. */
function parseCoordinates(raw: string) {
  const [lat, lng, ...rest] = raw.split(",").map((part) => (part.trim() ? Number(part) : NaN));
  return rest.length ? { originLat: NaN, originLng: NaN } : { originLat: lat, originLng: lng ?? NaN };
}

export function TravelEditor({ initial }: { initial: TravelConfig }) {
  const save = useSave();
  const [travel, setTravel] = useState(initial);
  const [coordinates, setCoordinates] = useState(`${initial.originLat}, ${initial.originLng}`);
  const change = (changes: Partial<TravelConfig>) => { setTravel((t) => ({ ...t, ...changes })); save.touch(); };
  const changeKm = (id: string, km: number | null) => {
    const { [id]: _, ...others } = travel.kmOverrides;
    change({ kmOverrides: km === null ? others : { ...others, [id]: km } });
  };
  return (
    <>
      <h1>Traslado</h1>
      <section className="adm-card adm-stack">
        <h2>Salida</h2>
        {!initial.originLabel && (
          <p className="adm-error">Falta la dirección. La calculadora está cerrada hasta que la guardes.</p>
        )}
        <div className="adm-grid">
          <TextField label="Dirección" value={travel.originLabel} maxLength={250} onChange={(originLabel) => change({ originLabel })} />
          <TextField
            label="Coordenadas" value={coordinates} maxLength={60}
            hint="Los km se miden desde acá. En Google Maps: clic derecho en el lugar y tocá los números para copiarlos."
            onChange={(raw) => { setCoordinates(raw); change(parseCoordinates(raw)); }}
          />
        </div>
      </section>
      <section className="adm-card adm-stack">
        <h2>Costo</h2>
        <div className="adm-grid">
          <NumberField label="Costo por km" prefix="$" value={travel.costPerKm || null} onChange={(v) => change({ costPerKm: v ?? 0 })} hint="Vacío = el traslado sale “a cotizar”." />
          <NumberField label="Km sin cargo" suffix="km" value={travel.freeKm} onChange={(v) => change({ freeKm: v ?? 0 })} />
        </div>
        <Check label="Cobrar ida y vuelta" checked={travel.roundTrip} onChange={(roundTrip) => change({ roundTrip })} />
      </section>
      <section className="adm-card adm-stack">
        <h2>Km por localidad</h2>
        <KmTable
          key={`${initial.originLat},${initial.originLng}`}
          overrides={travel.kmOverrides} onChange={changeKm}
        />
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("travel", travel))} />
    </>
  );
}
