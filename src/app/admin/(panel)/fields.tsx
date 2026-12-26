"use client";

import { useEffect, useState } from "react";
import type { useSave } from "./useSave";

const parse = (raw: string) => {
  const clean = raw.trim().replace(",", ".");
  return clean === "" ? null : Number(clean);
};

/** Número editable; vacío = null. Acepta coma decimal. */
export function NumberField({ label, value, onChange, prefix, suffix, hint }: {
  label: string; value: number | null; onChange: (v: number | null) => void;
  prefix?: string; suffix?: string; hint?: string;
}) {
  const [raw, setRaw] = useState(value === null ? "" : String(value).replace(".", ","));
  // Si el valor cambia desde afuera se refleja, sin pisar lo que se está tipeando.
  useEffect(() => {
    setRaw((current) => (parse(current) === value || (value !== null && Number.isNaN(value)) ? current : value === null ? "" : String(value).replace(".", ",")));
  }, [value]);
  return (
    <label className="adm-field">
      <span>{label}</span>
      <span className="adm-affix">
        {prefix && <i>{prefix}</i>}
        <input inputMode="decimal" value={raw} onChange={(e) => { setRaw(e.target.value); onChange(parse(e.target.value)); }} />
        {suffix && <i>{suffix}</i>}
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function TextField({ label, value, onChange, placeholder, maxLength, hint }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; hint?: string;
}) {
  return (
    <label className="adm-field">
      <span>{label}</span>
      <input value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="adm-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

export function SaveBar({ state, onSave }: { state: ReturnType<typeof useSave>; onSave: () => void }) {
  return (
    <div className="adm-savebar" data-idle={!state.dirty && !state.message}>
      <span role="status" className={state.message && !state.message.ok ? "adm-error" : ""}>
        {state.message?.text ?? (state.dirty ? "Sin guardar" : "")}
      </span>
      <button type="button" className="adm-btn" disabled={!state.dirty || state.saving} onClick={onSave}>
        {state.saving ? "Guardando…" : "Guardar cambios"}
      </button>
    </div>
  );
}
