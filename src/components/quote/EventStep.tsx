"use client";

import { useEffect, useRef, useState } from "react";
import { LocationPicker } from "@/components/LocationPicker";
import type { EventDetails } from "@/lib/quote";
import type { EventLocation } from "@/lib/travel";

const eventTypes = ["Cumpleaños", "Escuela", "Empresa", "Campamento", "Iglesia", "Otro"];
const ageRanges = ["3–5", "6–9", "10–13", "14–17", "Adultos"];
const peopleRanges = ["Hasta 20", "20–50", "50–100", "Más de 100"];

type Form = {
  type: string;
  ages: string[];
  people: string;
  place: EventLocation | null;
  noPlace: boolean;
  date: string;
  noDate: boolean;
  name: string;
  phone: string;
};

const PHONE_PREFIX = "+54 ";

function toForm(event: EventDetails | null): Form {
  if (!event) {
    return {
      type: "",
      ages: [],
      people: "",
      place: null,
      noPlace: false,
      date: "",
      noDate: false,
      name: "",
      phone: "",
    };
  }
  return {
    type: event.type,
    ages: event.ages,
    people: event.people,
    place: event.place,
    noPlace: !event.place,
    date: event.date,
    noDate: !event.date,
    name: event.name,
    phone: event.phone.replace(PHONE_PREFIX, ""),
  };
}

function toEvent(form: Form): EventDetails {
  return {
    type: form.type,
    ages: ageRanges.filter((age) => form.ages.includes(age)),
    people: form.people,
    place: form.noPlace ? null : form.place,
    date: form.noDate ? "" : form.date,
    name: form.name.trim(),
    phone: PHONE_PREFIX + form.phone.trim(),
  };
}

function today() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

type Field = "type" | "ages" | "people" | "place" | "date" | "contact";

const parts: { name: string; title: string; lead: string; fields: Field[] }[] = [
  {
    name: "El evento",
    title: "Contanos del evento",
    lead: "3 preguntas rápidas.",
    fields: ["type", "ages", "people"],
  },
  {
    name: "Lugar y fecha",
    title: "¿Dónde y cuándo?",
    lead: "Si todavía no lo sabés, no pasa nada.",
    fields: ["place", "date"],
  },
  {
    name: "Contacto",
    title: "¿A quién le escribimos?",
    lead: "Para responderte con la disponibilidad y el precio final.",
    fields: ["contact"],
  },
];

const isValid: Record<Field, (form: Form) => boolean> = {
  type: (form) => form.type !== "",
  ages: (form) => form.ages.length > 0,
  people: (form) => form.people !== "",
  place: (form) => form.noPlace || Boolean(form.place),
  date: (form) => form.noDate || form.date >= today(),
  contact: (form) => form.name.trim().length > 1 && form.phone.replace(/\D/g, "").length >= 8,
};

type Props = {
  initial: EventDetails | null;
  onBack: () => void;
  onDone: (event: EventDetails) => void;
};

export function EventStep({ initial, onBack, onDone }: Props) {
  const [form, setForm] = useState(() => toForm(initial));
  const [part, setPart] = useState(0);
  const [errors, setErrors] = useState<Field[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = parts[part];

  const update = (field: Field, changes: Partial<Form>) => {
    // Con función: el buscador de direcciones avisa después de esperar a la red.
    setForm((latest) => ({ ...latest, ...changes }));
    setErrors((latest) => latest.filter((item) => item !== field));
  };

  const showPart = (index: number) => {
    setPart(index);
    setErrors([]);
  };

  // Al cambiar de parte (no al entrar) el foco va al título nuevo.
  const shownPart = useRef(part);
  useEffect(() => {
    if (shownPart.current === part) return;
    shownPart.current = part;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [part]);

  useEffect(() => {
    if (!errors.length) return;
    const field = formRef.current?.querySelector(`[data-field="${errors[0]}"]`);
    field?.scrollIntoView({ block: "center" });
    field?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus({ preventScroll: true });
    // Solo al intentar avanzar: corregir un campo no debe mover el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors.length > 0]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = current.fields.filter((field) => !isValid[field](form));
    if (invalid.length) setErrors(invalid);
    else if (part < parts.length - 1) showPart(part + 1);
    else onDone(toEvent(form));
  };

  const fieldProps = (field: Field, message: string) => ({
    field,
    error: errors.includes(field) ? message : "",
  });

  return (
    <form ref={formRef} className="wrap cz-narrow" noValidate onSubmit={submit}>
      <div className="cz-progress">
        <p>
          <strong>{current.name}</strong>
          <span>
            Parte {part + 1} de {parts.length}
          </span>
        </p>
        <div className="cz-bars" aria-hidden="true">
          {parts.map((item, index) => (
            <span key={item.name} data-on={index <= part} />
          ))}
        </div>
      </div>

      <h1 ref={heading} tabIndex={-1} className="cz-title display">
        {current.title}
      </h1>
      <p className="lede">{current.lead}</p>

      {part === 0 && (
        <>
          <Fieldset legend="¿Qué festejan?" {...fieldProps("type", "Elegí una opción.")}>
            <div className="cz-options">
              {eventTypes.map((value) => (
                <Option
                  key={value}
                  name="tipo"
                  checked={form.type === value}
                  onChange={() => update("type", { type: value })}
                >
                  {value}
                </Option>
              ))}
            </div>
          </Fieldset>
          <Fieldset
            legend="¿Qué edades tienen?"
            hint="Podés marcar varias."
            {...fieldProps("ages", "Marcá al menos una edad.")}
          >
            <div className="cz-options">
              {ageRanges.map((value) => (
                <Option
                  key={value}
                  type="checkbox"
                  name="edad"
                  checked={form.ages.includes(value)}
                  onChange={() =>
                    update("ages", {
                      ages: form.ages.includes(value)
                        ? form.ages.filter((age) => age !== value)
                        : [...form.ages, value],
                    })
                  }
                >
                  {value}
                </Option>
              ))}
            </div>
          </Fieldset>
          <Fieldset legend="¿Cuántas personas, más o menos?" {...fieldProps("people", "Elegí una opción.")}>
            <div className="cz-options">
              {peopleRanges.map((value) => (
                <Option
                  key={value}
                  name="personas"
                  checked={form.people === value}
                  onChange={() => update("people", { people: value })}
                >
                  {value}
                </Option>
              ))}
            </div>
          </Fieldset>
        </>
      )}

      {part === 1 && (
        <>
          <Fieldset
            legend="¿Dónde es?"
            {...fieldProps("place", "Elegí un lugar de la lista o marcá “Todavía no sé”.")}
          >
            {!form.noPlace && (
              <LocationPicker
                label="Dirección, salón o barrio"
                value={form.place}
                onChange={(place) => update("place", { place })}
              />
            )}
            <div className="cz-options">
              <Option
                type="checkbox"
                name="sin-lugar"
                checked={form.noPlace}
                onChange={() => update("place", { noPlace: !form.noPlace, place: null })}
              >
                Todavía no sé
              </Option>
            </div>
          </Fieldset>
          <Fieldset
            legend="¿Cuándo?"
            {...fieldProps("date", "Elegí una fecha desde hoy o marcá “Todavía no tengo fecha”.")}
          >
            <input
              type="date"
              className="cz-input"
              aria-label="Fecha del evento"
              min={today()}
              disabled={form.noDate}
              value={form.date}
              onChange={(e) => update("date", { date: e.target.value })}
            />
            <div className="cz-options">
              <Option
                type="checkbox"
                name="sin-fecha"
                checked={form.noDate}
                onChange={() => update("date", { noDate: !form.noDate, date: "" })}
              >
                Todavía no tengo fecha
              </Option>
            </div>
          </Fieldset>
        </>
      )}

      {part === 2 && (
        <Fieldset legend="Tus datos" {...fieldProps("contact", "Completá tu nombre y un WhatsApp válido.")}>
          <label className="cz-field">
            <span className="cz-hint">Nombre o institución</span>
            <input
              type="text"
              className="cz-input"
              autoComplete="name"
              value={form.name}
              onChange={(e) => update("contact", { name: e.target.value })}
            />
          </label>
          <label className="cz-field">
            <span className="cz-hint">WhatsApp</span>
            <span className="cz-phone">
              <span>+54</span>
              <input
                type="tel"
                className="cz-input"
                placeholder="11 2345 6789"
                autoComplete="tel-national"
                value={form.phone}
                onChange={(e) => update("contact", { phone: e.target.value })}
              />
            </span>
          </label>
        </Fieldset>
      )}

      <div className="cz-dock">
        <div className="wrap cz-narrow cz-dock-row">
          <button
            type="button"
            className="cz-btn cz-btn-soft"
            onClick={() => (part === 0 ? onBack() : showPart(part - 1))}
          >
            {part === 0 ? "Juegos" : "Atrás"}
          </button>
          <button type="submit" className="cz-btn cz-btn-grow">
            {part === parts.length - 1 ? "Ver presupuesto" : "Siguiente"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Fieldset({
  field,
  legend,
  hint,
  error,
  children,
}: {
  field: Field;
  legend: string;
  hint?: string;
  error: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="cz-fieldset" data-field={field} data-invalid={error !== ""}>
      <legend>{legend}</legend>
      {hint && <p className="cz-hint">{hint}</p>}
      {children}
      {error && (
        <p className="cz-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Option({
  type = "radio",
  name,
  checked,
  onChange,
  children,
}: {
  type?: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label className="cz-option">
      <input type={type} name={name} checked={checked} onChange={onChange} />
      <span>{children}</span>
    </label>
  );
}
