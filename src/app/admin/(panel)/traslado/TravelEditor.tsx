"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { calcTravelCost, type EventLocation, type TravelConfig } from "@/lib/travel";
import { formatPrice } from "@/lib/format";
import { saveSection } from "../../actions";
import { Check, NumberField, SaveBar } from "../fields";
import { useSave } from "../useSave";

export function TravelEditor({ initial, hasMaps }: { initial: TravelConfig; hasMaps: boolean }) {
  const save = useSave();
  const [travel, setTravel] = useState(initial);
  const [picked, setPicked] = useState<EventLocation | null>(null);
  const change = (changes: Partial<TravelConfig>) => { setTravel((t) => ({ ...t, ...changes })); save.touch(); };
  const example = calcTravelCost(20, travel) ?? 0;
  return (
    <>
      <h1>Traslado</h1>
      <section className="adm-card adm-stack">
        <h2>Desde dónde salen</h2>
        {travel.originLabel
          ? <p><b>{travel.originLabel}</b></p>
          : <p className="adm-error">Falta la dirección. La calculadora está cerrada hasta que la guardes.</p>}
        <LocationPicker
          purpose="origin" label={travel.originLabel ? "Cambiar la dirección" : "Dirección de salida"} value={picked}
          onChange={(place) => {
            setPicked(place);
            if (place) change({ originPlaceId: place.placeId, originLabel: place.address });
          }}
        />
        {!hasMaps && (
          <p className="adm-muted">Podés escribir la dirección y abrir la calculadora. Para que los km se calculen solos falta GOOGLE_MAPS_API_KEY en Vercel; hasta entonces el traslado sale “a cotizar”.</p>
        )}
        {hasMaps && travel.originLabel && !travel.originPlaceId && (
          <p className="adm-muted">Esta dirección se escribió a mano: elegila de la lista para que se calculen los km.</p>
        )}
      </section>
      <section className="adm-card adm-stack">
        <h2>Costo</h2>
        <div className="adm-grid">
          <NumberField label="Costo por km" prefix="$" value={travel.costPerKm || null} onChange={(v) => change({ costPerKm: v ?? 0 })} hint="Vacío = el traslado sale “a cotizar”." />
          <NumberField label="Km sin cargo" suffix="km" value={travel.freeKm} onChange={(v) => change({ freeKm: v ?? 0 })} />
        </div>
        <Check label="Cobrar ida y vuelta" checked={travel.roundTrip} onChange={(roundTrip) => change({ roundTrip })} />
        {example > 0 && <p>Un evento a 20 km paga <b>{formatPrice(example)}</b> de traslado.</p>}
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("travel", travel))} />
    </>
  );
}
