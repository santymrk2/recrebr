"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  formatAddress,
  formatKm,
  hasStreet,
  PROVINCES,
  provinceOf,
  searchLocalities,
  type EventLocation,
  type Locality,
} from "@/lib/travel";
import { formatPrice } from "@/lib/quote";
import styles from "./LocationPicker.module.css";

type Props = {
  value: EventLocation | null;
  onChange: (location: EventLocation | null) => void;
  disabled?: boolean;
};

type Load = { status: "idle" | "loading" | "error" } | { status: "ready"; list: Locality[] };

const MAX_OPTIONS = 40;

/** Provincia, localidad y dirección. El precio depende solo de la localidad. */
export function LocationPicker({ value, onChange, disabled }: Props) {
  const id = useId();
  const [province, setProvince] = useState(value ? (provinceOf(value.localityId)?.id ?? "") : "");
  const [street, setStreet] = useState(value?.street ?? "");
  const [query, setQuery] = useState(value?.locality ?? "");
  const [load, setLoad] = useState<Load>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!province) return;
    const controller = new AbortController();
    setLoad({ status: "loading" });
    fetch(`/api/localidades?provincia=${province}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((list: Locality[]) => setLoad({ status: "ready", list }))
      .catch(() => {
        if (!controller.signal.aborted) setLoad({ status: "error" });
      });
    return () => controller.abort();
  }, [province, attempt]);

  // "Todavía no sé" borra lo elegido.
  useEffect(() => {
    if (!disabled) return;
    setProvince("");
    setStreet("");
    setQuery("");
    setLoad({ status: "idle" });
  }, [disabled]);

  const matches = load.status === "ready" ? searchLocalities(load.list, value ? "" : query) : [];
  const options = matches.slice(0, MAX_OPTIONS);
  const showList = open && load.status === "ready";

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, showList]);

  const choose = (locality: Locality) => {
    setQuery(locality.name);
    setOpen(false);
    onChange({
      localityId: locality.id,
      locality: locality.name,
      street,
      address: formatAddress(street, locality),
      km: locality.km,
      travelCost: locality.travelCost,
    });
  };

  const changeStreet = (next: string) => {
    setStreet(next);
    if (!value) return;
    const rest = value.street.trim() ? value.address.slice(value.street.trim().length + 2) : value.address;
    onChange({ ...value, street: next, address: [next.trim(), rest].filter(Boolean).join(", ") });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!showList) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + options.length) % Math.max(1, options.length));
    } else if (event.key === "Enter" && showList) {
      event.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (event.key === "Escape") setOpen(false);
  };

  return (
    <div className={styles.picker} data-disabled={disabled}>
      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>Provincia</span>
          <select
            className={styles.input}
            data-missing={!province}
            disabled={disabled}
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setQuery("");
              setOpen(false);
              onChange(null);
            }}
          >
            <option value="" disabled>
              Elegí
            </option>
            {PROVINCES.map(({ id: code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-localidad`}>
            {province === "02" ? "Barrio" : "Localidad"}
          </label>
          <input
            id={`${id}-localidad`}
            className={styles.input}
            role="combobox"
            aria-expanded={showList}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={showList && options.length ? `${id}-${active}` : undefined}
            aria-describedby={`${id}-estado`}
            autoComplete="off"
            data-missing={!value}
            disabled={disabled || !province}
            value={query}
            onFocus={(e) => {
              e.target.select();
              setActive(0);
              setOpen(true);
            }}
            onClick={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setOpen(true);
              if (value) onChange(null);
            }}
          />
          <div className={styles.dropdown} hidden={!showList}>
            {options.length > 0 ? (
              <ul ref={listRef} id={`${id}-lista`} role="listbox" aria-label="Localidades" className={styles.list}>
                {options.map((locality, index) => (
                  <li
                    key={locality.id}
                    id={`${id}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    className={styles.option}
                    // Sin esto el campo pierde el foco y la lista se cierra antes del click.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(locality)}
                  >
                    <strong>{locality.name}</strong>
                    {locality.area && locality.area !== locality.name && <span>{locality.area}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.empty}>No está en la lista. Elegí la localidad más cercana.</p>
            )}
          </div>
        </div>
      </div>

      <label className={styles.field}>
        <span className={styles.label}>Dirección</span>
        <input
          className={styles.input}
          disabled={disabled}
          autoComplete="street-address"
          data-missing={!hasStreet(street)}
          maxLength={150}
          placeholder="Calle y número, barrio o salón"
          value={street}
          onChange={(e) => changeStreet(e.target.value)}
        />
      </label>

      <p id={`${id}-estado`} className={styles.status} role="status">
        {statusText(load, value)}
        {load.status === "error" && (
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Volver a intentar
          </button>
        )}
      </p>

      <figure className={styles.map}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG propio, no hay nada que optimizar */}
        <img
          src={`/api/mapa/${value?.localityId ?? (province || "06")}`}
          alt={value ? `Mapa con ${value.locality} marcada` : ""}
        />
        <figcaption>Mapa: IGN, GCBA y Georef</figcaption>
      </figure>
    </div>
  );
}

function statusText(load: Load, value: EventLocation | null) {
  if (load.status === "error") return "No pudimos cargar las localidades. ";
  if (!value || value.km === null) return "";
  const cost =
    value.travelCost === null ? "a cotizar" : value.travelCost === 0 ? "sin cargo" : formatPrice(value.travelCost);
  return `Traslado: ${cost} (unos ${formatKm(value.km)})`;
}
