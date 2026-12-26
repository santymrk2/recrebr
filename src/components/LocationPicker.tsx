"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  formatKm,
  manualLocation,
  type EventLocation,
  type PlaceSuggestion,
} from "@/lib/travel";
import { PlaceMap } from "./PlaceMap";
import styles from "./LocationPicker.module.css";

type Props = {
  value: EventLocation | null;
  onChange: (value: EventLocation | null) => void;
  label?: string;
  /** Cuando el título del campo ya dice lo mismo: queda solo para lectores de pantalla. */
  hideLabel?: boolean;
  disabled?: boolean;
  /** "origin": la usa el panel para la dirección de salida, sin textos de cotización. */
  purpose?: "event" | "origin";
};

const SEARCH_DELAY_MS = 300;
const MIN_CHARS = 3;

class RequestError extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

export function LocationPicker({ value, onChange, label = "¿Dónde es el evento?", hideLabel, disabled, purpose = "event" }: Props) {
  const id = useId();
  const [text, setText] = useState(value?.address ?? "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<"idle" | "searching" | "quoting" | "empty" | "unavailable">("idle");
  const [reason, setReason] = useState("");
  // Google agrupa la búsqueda y la elección en una sesión para facturarlas juntas.
  const session = useRef<string | null>(null);
  const search = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  function cancelPending() {
    clearTimeout(timer.current);
    search.current?.abort();
  }
  useEffect(() => cancelPending, []);

  // Al marcar "Todavía no sé" se descarta lo escrito y la búsqueda en curso.
  useEffect(() => {
    if (!disabled) return;
    cancelPending();
    setText("");
    setSuggestions([]);
    setOpen(false);
    setStatus("idle");
  }, [disabled]);

  // El padre puede restaurar una ubicación guardada después del primer render.
  useEffect(() => {
    if (value) setText(value.address);
  }, [value]);

  function sessionToken() {
    session.current ??= crypto.randomUUID();
    return session.current;
  }

  function fallBackToManual(address: string, error: unknown) {
    setReason(error instanceof RequestError ? error.reason : "NO_RESPONSE");
    setOpen(false);
    setSuggestions([]);
    setStatus("unavailable");
    onChange(address.trim() ? manualLocation(address) : null);
  }

  async function fetchJson<T>(url: string): Promise<T> {
    const controller = new AbortController();
    search.current = controller;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { reason?: string } | null;
      throw new RequestError(body?.reason ?? "UNKNOWN");
    }
    const data = (await res.json()) as T;
    controller.signal.throwIfAborted();
    return data;
  }

  async function runSearch(query: string) {
    try {
      const params = new URLSearchParams({ q: query, session: sessionToken() });
      const data = await fetchJson<{ suggestions: PlaceSuggestion[] }>(
        `/api/ubicaciones?${params}`,
      );
      // Si el buscador volvió, una dirección escrita a mano ya no alcanza.
      onChange(null);
      setSuggestions(data.suggestions);
      setActive(-1);
      setOpen(data.suggestions.length > 0);
      setStatus(data.suggestions.length ? "idle" : "empty");
    } catch (error) {
      if ((error as Error).name !== "AbortError") fallBackToManual(query, error);
    }
  }

  function handleInput(next: string) {
    cancelPending();
    setText(next);
    setOpen(false);
    // Si el buscador está caído vale lo escrito; si no, hay que elegir de la lista.
    if (status === "unavailable") onChange(next.trim() ? manualLocation(next) : null);
    else {
      setStatus("idle");
      if (value) onChange(null);
    }
    const query = next.trim();
    if (query.length >= MIN_CHARS) {
      if (status !== "unavailable") setStatus("searching");
      timer.current = setTimeout(() => runSearch(query), SEARCH_DELAY_MS);
    }
  }

  async function choose(place: PlaceSuggestion) {
    cancelPending();
    const address = [place.main, place.secondary].filter(Boolean).join(", ");
    setText(address);
    setOpen(false);
    setSuggestions([]);
    setStatus("quoting");
    try {
      const params = new URLSearchParams({ placeId: place.placeId, session: sessionToken() });
      session.current = null;
      const location = await fetchJson<EventLocation>(`/api/traslado?${params}`);
      setStatus("idle");
      // Se conserva el nombre elegido: formattedAddress pierde el del salón o club.
      onChange({ ...location, address });
    } catch (error) {
      if ((error as Error).name !== "AbortError") fallBackToManual(address, error);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + step + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(suggestions[Math.max(active, 0)]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className={styles.picker}>
      <label className={hideLabel ? "sr-only" : styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.field}>
        <input
          id={id}
          className={styles.input}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          aria-describedby={`${id}-status`}
          autoComplete="off"
          placeholder="Calle y número, club, salón o barrio"
          disabled={disabled}
          value={text}
          onChange={(event) => handleInput(event.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(suggestions.length > 0)}
          onBlur={() => setOpen(false)}
        />
        <div className={styles.dropdown} hidden={!open}>
          <ul className={styles.list} id={`${id}-list`} role="listbox" aria-label="Lugares">
            {suggestions.map((place, index) => (
              <li
                key={place.placeId}
                id={`${id}-${index}`}
                className={styles.option}
                role="option"
                aria-selected={index === active}
                // Evita que el blur del input cierre la lista antes del click.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(place)}
              >
                <strong>{place.main}</strong>
                <span>{place.secondary}</span>
              </li>
            ))}
          </ul>
          <p className={styles.attribution} translate="no">
            Google Maps
          </p>
        </div>
      </div>
      <p className={styles.status} id={`${id}-status`} role="status">
        {statusText(status, value, text, purpose, reason)}
      </p>
      {purpose === "event" && value?.placeId && <PlaceMap placeId={value.placeId} address={value.address} />}
    </div>
  );
}

function statusText(
  status: "idle" | "searching" | "quoting" | "empty" | "unavailable",
  value: EventLocation | null,
  text: string,
  purpose: "event" | "origin",
  reason: string,
) {
  if (status === "searching") return "Buscando…";
  if (purpose === "origin" && status !== "empty") {
    if (status === "quoting") return "Buscando la dirección…";
    if (status === "unavailable") return `El buscador no funciona: ${explainReason(reason)} Mientras tanto, podés escribir la dirección completa.`;
    if (value) return "";
  }
  if (status === "quoting") return "Calculando la distancia…";
  if (status === "empty") return "No encontramos ese lugar. Probá con la calle y la localidad.";
  if (status === "unavailable") {
    return "No pudimos calcular la distancia. Escribí la dirección completa y te cotizamos el traslado.";
  }
  if (!value) return text.trim() ? "Elegí el lugar de la lista." : "";
  if (value.km === null) return "Traslado: a cotizar.";
  if (value.travelCost === null) return `A ${formatKm(value.km)}. Traslado: a cotizar.`;
  return `A ${formatKm(value.km)}. Traslado: $${value.travelCost.toLocaleString("es-AR")}.`;
}

// Solo se muestra en el panel: qué tiene que corregir el dueño en Google o Vercel.
function explainReason(reason: string) {
  switch (reason) {
    case "MISSING_KEY":
      return "falta GOOGLE_MAPS_API_KEY en Vercel, o se agregó después del último deploy.";
    case "API_KEY_INVALID":
      return "Google no reconoce la clave. Revisá que esté bien copiada en Vercel.";
    case "SERVICE_DISABLED":
      return "falta habilitar “Places API (New)” en Google Cloud.";
    case "API_KEY_SERVICE_BLOCKED":
      return "la clave no tiene permitida “Places API (New)” en sus restricciones de API.";
    case "API_KEY_HTTP_REFERRER_BLOCKED":
    case "API_KEY_IP_ADDRESS_BLOCKED":
    case "API_KEY_ANDROID_APP_BLOCKED":
    case "API_KEY_IOS_APP_BLOCKED":
      return "la clave está restringida por aplicación. En Google Cloud elegí “Ninguna” en ese tipo de restricción.";
    case "BILLING_DISABLED":
      return "falta asociar una cuenta de facturación al proyecto de Google Cloud.";
    case "RATE_LIMIT_EXCEEDED":
    case "RESOURCE_EXHAUSTED":
      return "se llegó al límite de uso que pusiste en las cuotas de Google Cloud.";
    case "ACCESS_DENIED":
    case "PERMISSION_DENIED":
      return "Google no le da acceso a tu proyecto. Revisá en Google Cloud la facturación y que “Places API (New)” esté habilitada.";
    default:
      return `Google respondió con un error (${reason}).`;
  }
}
