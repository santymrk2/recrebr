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
        {travel.originPlaceId && <p><b>{travel.originLabel}</b></p>}
        {!hasMaps && (
          <p className="adm-muted">Para buscar la dirección y calcular los km falta GOOGLE_MAPS_API_KEY en Vercel. Mientras tanto el traslado sale “a cotizar”.</p>
        )}
        {hasMaps && (
          <LocationPicker
            label={travel.originPlaceId ? "Cambiar la dirección" : "Buscá la dirección"} value={picked}
            onChange={(place) => {
              setPicked(place);
              if (place?.placeId) change({ originPlaceId: place.placeId, originLabel: place.address });
            }}
          />
        )}
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("travel", travel))} />
    </>
  );
}
