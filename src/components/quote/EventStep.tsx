"use client";

import { useEffect, useRef, useState } from "react";
import { DatePicker } from "@/components/DatePicker";
import { LocationPicker } from "@/components/LocationPicker";
import { todayLocal } from "@/lib/calendar";
import { normalizePhone } from "@/lib/phone";
import type { EventDetails, Kind } from "@/lib/quote";
import { hasStreet, type EventLocation } from "@/lib/travel";

const eventTypes = ["Cumpleaños", "Escuela", "Empresa", "Campamento", "Iglesia", "Otro"];
const ageRanges = ["3–5", "6–9", "10–13", "14–17", "Adultos"];
const peopleRanges = ["Hasta 20", "20–50", "50–100", "Más de 100"];

/** Lo cargado hasta ahora, completo o no. */
export type EventForm = {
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
const COLONIA = "Colonia";

/** Los datos cargados sirven para un tipo de pedido (el otro pide otras cosas) y
 *  mientras la fecha no haya pasado. */
export const isEventFor = (kind: Kind, event: EventDetails) =>
  (event.type === COLONIA) === (kind === "colonia") && (!event.date || event.date >= todayLocal());

export function toForm(event: EventDetails | null): EventForm {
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
    type: event.type === COLONIA ? "" : event.type,
    ages: event.ages,
    people: event.people,
    place: event.place,
    noPlace: !event.place,
    date: event.date,
    noDate: !event.date && event.type !== COLONIA,
    name: event.name,
    phone: event.phone.replace(PHONE_PREFIX, ""),
  };
}

function toEvent(form: EventForm, kind: Kind): EventDetails {
  return {
    type: kind === "colonia" ? COLONIA : form.type,
    ages: ageRanges.filter((age) => form.ages.includes(age)),
    people: form.people,
    place: form.noPlace ? null : form.place,
    date: form.noDate || kind === "colonia" ? "" : form.date,
    name: form.name.trim(),
    phone: normalizePhone(form.phone) ?? "",
  };
}

type Field = "type" | "ages" | "people" | "place" | "date" | "contact";

type Part = { title: string; lead?: string; fields: Field[] };

const eventParts: Part[] = [
  { title: "Tu evento", fields: ["type", "ages", "people"] },
  { title: "Lugar y fecha", fields: ["place", "date"] },
  {
    title: "Contacto",
    lead: "Te escribimos por WhatsApp con la disponibilidad y el precio final.",
    fields: ["contact"],
  },
];

// Los días de una colonia ya se eligieron con los juegos.
const coloniaParts: Part[] = [
  { title: "Tu colonia", fields: ["ages", "people"] },
  { title: "Lugar", fields: ["place"] },
  eventParts[2],
];

const hasName = (form: EventForm) => form.name.trim().length > 1;

const isValid: Record<Field, (form: EventForm) => boolean> = {
  type: (form) => form.type !== "",
  ages: (form) => form.ages.length > 0,
  people: (form) => form.people !== "",
  place: (form) => form.noPlace || (form.place !== null && hasStreet(form.place.street)),
  date: (form) => form.noDate || form.date >= todayLocal(),
  contact: (form) => hasName(form) && normalizePhone(form.phone) !== null,
};

type Props = {
  kind: Kind;
  form: EventForm;
  onFormChange: (update: (latest: EventForm) => EventForm) => void;
  /** Desde 0. */
  part: number;
  onPartChange: (part: number) => void;
  onBack: () => void;
  onDone: (event: EventDetails) => void;
};

export function EventStep({ kind, form, onFormChange, part, onPartChange, onBack, onDone }: Props) {
  const parts = kind === "colonia" ? coloniaParts : eventParts;
  const [errors, setErrors] = useState<Field[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = parts[part];

  const update = (field: Field, changes: Partial<EventForm>) => {
    onFormChange((latest) => ({ ...latest, ...changes }));
    setErrors((latest) => latest.filter((item) => item !== field));
  };

  const invalidIn = (item: Part) => item.fields.filter((field) => !isValid[field](form));
  // Al volver a una parte porque le falta algo, se marca qué.
  const markInvalid = useRef(false);

  // Al cambiar de parte (no al entrar) el foco va al título nuevo.
  const shownPart = useRef(part);
  useEffect(() => {
    if (shownPart.current === part) return;
    shownPart.current = part;
    setErrors(markInvalid.current ? invalidIn(current) : []);
    markInvalid.current = false;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
    // Solo al cambiar de parte, no con cada letra que se escribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  useEffect(() => {
    if (!errors.length) return;
    const field = formRef.current?.querySelector(`[data-field="${errors[0]}"]`);
    field?.scrollIntoView({ block: "center" });
    const input =
      field?.querySelector<HTMLElement>('[data-missing="true"]:not(:disabled)') ??
      field?.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled)");
    input?.focus({ preventScroll: true });
    // Solo al intentar avanzar: corregir un campo no debe mover el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors.length > 0]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = invalidIn(current);
    if (invalid.length) setErrors(invalid);
    else if (part < parts.length - 1) onPartChange(part + 1);
    else {
      // Se puede llegar directo a la última parte (recargando, por ejemplo).
      const incomplete = parts.findIndex((item) => invalidIn(item).length > 0);
      if (incomplete !== -1) {
        markInvalid.current = true;
        onPartChange(incomplete);
      } else onDone(toEvent(form, kind));
    }
  };

  const fieldProps = (field: Field, message: string) => ({
    field,
    error: errors.includes(field) ? message : "",
  });

  return (
    <form ref={formRef} className="wrap cz-narrow" noValidate onSubmit={submit}>
      <div className="cz-progress">
        <p>
          Parte {part + 1} de {parts.length}
        </p>
        <div className="cz-bars" aria-hidden="true">
          {parts.map((item, index) => (
            <span key={item.title} data-on={index <= part} />
          ))}
        </div>
      </div>

      <h1 ref={heading} tabIndex={-1} className="cz-title display">
        {current.title}
      </h1>
      {current.lead && <p className="lede">{current.lead}</p>}

      {part === 0 && (
        <>
          {current.fields.includes("type") && (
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
          )}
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
            {...fieldProps(
              "place",
              form.place
                ? "Completá la dirección."
                : "Completá la provincia, la localidad y la dirección, o marcá “Todavía no sé”.",
            )}
          >
            <LocationPicker
              disabled={form.noPlace}
              value={form.place}
              onChange={(place) => update("place", { place })}
            />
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
          {current.fields.includes("date") && (
            <Fieldset
              legend="¿Cuándo?"
              {...fieldProps("date", "Elegí una fecha desde hoy o marcá “Todavía no tengo fecha”.")}
            >
              <DatePicker
                label="Fecha del evento"
                className="cz-input"
                min={todayLocal()}
                disabled={form.noDate}
                value={form.date}
                onChange={(date) => update("date", { date })}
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
          )}
        </>
      )}

      {part === 2 && (
        <Fieldset legend="Tus datos" hideLegend {...fieldProps("contact", hasName(form) ? "Revisá tu WhatsApp: va con código de área." : "Completá tu nombre y tu WhatsApp con código de área.")}>
          <label className="cz-field">
            <span className="cz-hint">Nombre o institución</span>
            <input
              type="text"
              className="cz-input"
              autoComplete="name"
              data-missing={!hasName(form)}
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
                data-missing={normalizePhone(form.phone) === null}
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
            onClick={() => (part === 0 ? onBack() : onPartChange(part - 1))}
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
  hideLegend,
  hint,
  error,
  children,
}: {
  field: Field;
  legend: string;
  hideLegend?: boolean;
  hint?: string;
  error: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="cz-fieldset" data-field={field} data-invalid={error !== ""}>
      <legend className={hideLegend ? "sr-only" : undefined}>{legend}</legend>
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
