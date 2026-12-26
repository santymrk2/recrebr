"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import { PlaceMap } from "@/components/PlaceMap";
import type { EventLocation, TravelConfig } from "@/lib/travel";
import { saveSection } from "../../actions";
import { Check, NumberField, SaveBar } from "../fields";
import { useSave } from "../useSave";

// Guardar la dirección abre la calculadora: "Avenida" sola no alcanza.
const looksComplete = (address: string) => /\p{L}{3}.*\d.*\p{L}{3}/u.test(address);

export function TravelEditor({ initial, hasMaps }: { initial: TravelConfig; hasMaps: boolean }) {
  const save = useSave();
  const [travel, setTravel] = useState(initial);
  const [picked, setPicked] = useState<EventLocation | null>(null);
  const change = (changes: Partial<TravelConfig>) => { setTravel((t) => ({ ...t, ...changes })); save.touch(); };
  const setOrigin = (place: EventLocation) => change({ originPlaceId: place.placeId, originLabel: place.address.trim() });
  const typed = picked && !picked.placeId && picked.address.trim() !== travel.originLabel ? picked : null;
  return (
    <>
      <h1>Traslado</h1>
      <section className="adm-card adm-stack">
        <h2>Dirección de salida</h2>
        {travel.originLabel
          ? (
            <div>
              <p><b>{travel.originLabel}</b></p>
              {travel.originPlaceId && <PlaceMap placeId={travel.originPlaceId} address={travel.originLabel} />}
            </div>
          )
          : <p className="adm-error">Falta la dirección. La calculadora está cerrada hasta que la guardes.</p>}
        <LocationPicker
          purpose="origin" label={travel.originLabel ? "Cambiar dirección" : "Buscar dirección"} value={picked}
          onChange={(place) => {
            setPicked(place);
            // Lo escrito a mano cambia con cada tecla: espera a "Usar esta dirección".
            if (place?.placeId) setOrigin(place);
          }}
        />
        {typed && (
          <div>
            <button type="button" className="adm-btn adm-btn-alt" disabled={!looksComplete(typed.address)} onClick={() => setOrigin(typed)}>
              Usar esta dirección
            </button>
            {!looksComplete(typed.address) && <p><small>Escribí calle, número y localidad.</small></p>}
          </div>
        )}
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
      </section>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("travel", travel))} />
    </>
  );
}
