"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameIsland } from "@/components/island/GameIsland";
import { loadIsland } from "@/components/island/useIslandScene";
import { BrandLink } from "@/components/quote/BrandLink";
import { BudgetStep } from "@/components/quote/BudgetStep";
import { EventStep, isEventFor, toForm, type EventForm } from "@/components/quote/EventStep";
import { GamesStep } from "@/components/quote/GamesStep";
import type { GameConfig, PricingConfig } from "@/lib/config/types";
import { todayLocal } from "@/lib/calendar";
import type { EventLocation, Locality } from "@/lib/travel";
import { buildQuote, type EventDetails, type Kind, type QuoteDay, type Selection } from "@/lib/quote";

// El paso vive en el hash: así el botón "atrás" del celular vuelve al paso
// anterior en vez de salir de la calculadora.
const steps = [
  { hash: "", label: "Juegos" },
  { hash: "#evento", label: "Datos" },
  { hash: "#presupuesto", label: "Presupuesto" },
];

// Cada parte de "Datos" también: #evento, #evento-2, #evento-3.
const EVENT_PARTS = 3;
const partHash = (part: number) => (part ? `#evento-${part + 1}` : "#evento");

const STORAGE_KEY = "br-calculadora";

// Juegos de cada día de la colonia. Puede tener días que se desmarcaron: si se
// vuelven a marcar, recuperan sus juegos.
type DaySelections = Record<string, Selection>;

type Saved = {
  kind: Kind;
  selection: Selection;
  days: string[];
  daySelections: DaySelections;
  minutes: number;
  event: EventDetails | null;
  /** Falta en lo guardado por versiones anteriores. */
  form?: EventForm;
};

function readSaved(games: GameConfig[]): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Saved | null;
    if (!saved) return null;
    // Los juegos y modalidades pueden haber cambiado desde que se guardó: se
    // descarta lo que ya no existe.
    const refresh = (old: Selection | undefined) => {
      const selection: Selection = {};
      for (const game of games) {
        const mode = old?.[game.id];
        if (mode === undefined) continue;
        const stillExists = game.modes.some((item) => item.name === mode);
        selection[game.id] = stillExists ? mode : (game.modes[0]?.name ?? null);
      }
      return selection;
    };
    return {
      kind: saved.kind === "colonia" ? "colonia" : "evento",
      selection: refresh(saved.selection),
      days: (saved.days ?? []).filter((day) => day >= todayLocal()),
      daySelections: Object.fromEntries(
        Object.entries(saved.daySelections ?? {}).map(([day, selection]) => [day, refresh(selection)]),
      ),
      minutes: saved.minutes,
      event: saved.event ?? null,
      form: saved.form ?? toForm(saved.event ?? null),
    };
  } catch {
    return null;
  }
}

function readStep() {
  const { hash } = window.location;
  const part = Math.max(Array.from({ length: EVENT_PARTS }, (_, index) => partHash(index)).indexOf(hash), 0);
  return { part, step: part ? 1 : Math.max(steps.findIndex((step) => step.hash === hash), 0) };
}

/** El mismo lugar con los km y el precio de hoy: el guardado puede ser de otro día. */
async function refreshPlace(place: EventLocation): Promise<EventLocation | null> {
  try {
    const response = await fetch(`/api/localidades?provincia=${place.localityId.slice(0, 2)}`);
    if (!response.ok) throw new Error(String(response.status));
    const list = (await response.json()) as Locality[];
    const current = list.find((locality) => locality.id === place.localityId);
    return current ? { ...place, km: current.km, travelCost: current.travelCost } : null;
  } catch {
    return { ...place, km: null, travelCost: null }; // queda "a cotizar"
  }
}

type Props = {
  /** Los que se pueden elegir. */
  games: GameConfig[];
  /** Todos los publicados: los que aparecen en la isla 3D del final. */
  islandGames: GameConfig[];
  pricing: PricingConfig;
};

type Sent = { number: number | string; chosen: string[] };

export function Calculadora({ games, islandGames, pricing }: Props) {
  const [ready, setReady] = useState(false);
  const [{ step, part }, setPosition] = useState({ step: 0, part: 0 });
  const [kind, setKind] = useState<Kind>("evento");
  const [selection, setSelection] = useState<Selection>({});
  const [days, setDays] = useState<string[]>([]);
  const [daySelections, setDaySelections] = useState<DaySelections>({});
  const [pickedDay, setPickedDay] = useState("");
  const [minutes, setMinutes] = useState(pricing.durations[0]);
  const [event, setEvent] = useState<EventDetails | null>(null);
  const [form, setForm] = useState<EventForm>(() => toForm(null));
  // El pedido recién enviado.
  const [sent, setSent] = useState<Sent | null>(null);
  // Sin WebGL queda la confirmación simple.
  const [has3d, setHas3d] = useState(true);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const saved = readSaved(games);
    if (saved) {
      setKind(saved.kind);
      setSelection(saved.selection);
      setDays(saved.days);
      setDaySelections(saved.daySelections);
      if (pricing.durations.includes(saved.minutes)) setMinutes(saved.minutes);
      setEvent(saved.event);
      if (saved.form) setForm(saved.form);
      // Las dos copias pueden ser lugares distintos: el formulario quizás cambió después.
      const places = [saved.event?.place, saved.form?.place].flatMap((place) => place ?? []);
      for (const place of new Map(places.map((item) => [item.localityId, item])).values()) {
        void refreshPlace(place).then((fresh) => {
          // Si mientras tanto eligió otro lugar, vale ese.
          const refresh = <T extends { place: EventLocation | null }>(latest: T): T =>
            latest.place?.localityId === place.localityId
              ? { ...latest, place: fresh && { ...latest.place, km: fresh.km, travelCost: fresh.travelCost } }
              : latest;
          setEvent((latest) => latest && refresh(latest));
          setForm(refresh);
        });
      }
    }
    // Desde la página de un juego se llega con ese juego: se suma a lo ya elegido.
    const asked = games.find((game) => game.id === new URLSearchParams(window.location.search).get("juego"));
    if (asked) {
      const add = (chosen: Selection = {}) =>
        asked.id in chosen ? chosen : { ...chosen, [asked.id]: asked.modes[0]?.name ?? null };
      const day = saved?.kind === "colonia" ? [...saved.days].sort()[0] : undefined;
      if (day) setDaySelections((latest) => ({ ...latest, [day]: add(latest[day]) }));
      else setSelection(add);
      // Sin el parámetro, recargar no vuelve a sumar un juego que se quitó.
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
    }
    setPosition(readStep());
    setReady(true);

    const onHashChange = () => {
      setPosition(readStep());
      setSent(null);
      window.scrollTo({ top: 0, behavior: "instant" });
      main.current?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
    // games y pricing vienen del servidor y no cambian con la página abierta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const saved: Saved = { kind, selection, days, daySelections, minutes, event, form };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Sin almacenamiento (modo privado): la calculadora funciona igual.
    }
  }, [ready, kind, selection, days, daySelections, minutes, event, form]);

  // En el último paso ya se va bajando el 3D, así el loader dura poco.
  useEffect(() => {
    if (step === 2) loadIsland().catch(() => {});
  }, [step]);

  const quoteDays = useMemo<QuoteDay[]>(() => {
    const build = (chosen: Selection) => buildQuote(games, pricing, chosen, minutes);
    if (kind === "evento") return [{ date: "", quote: build(selection) }];
    return days.map((date) => ({ date, quote: build(daySelections[date] ?? {}) }));
  }, [games, pricing, kind, selection, days, daySelections, minutes]);

  const isColonia = kind === "colonia";
  const activeDay = days.includes(pickedDay) ? pickedDay : (days[0] ?? "");
  const readyEvent = event && isEventFor(kind, event) ? event : null;

  const goTo = (index: number) => {
    window.location.hash = steps[index].hash || "#juegos";
  };

  return (
    <div className="cz">
      <header className="cz-top" hidden={sent !== null && has3d}>
        <div className="wrap cz-top-row">
          <BrandLink />
          <ol className="cz-stepper" aria-label="Pasos">
            {steps.map((item, index) => (
              <li
                key={item.label}
                className={index < step ? "is-done" : undefined}
                aria-current={index === step ? "step" : undefined}
              >
                <span className="cz-dot">{index + 1}</span>
                <span className="cz-step-label">{item.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </header>

      <main ref={main} tabIndex={-1} className={ready ? "cz-main" : "cz-main is-pending"}>
        {sent !== null && has3d && (
          <GameIsland
            games={islandGames}
            chosen={sent.chosen}
            number={sent.number}
            phone={event?.phone ?? ""}
            onRestart={() => goTo(0)}
            onUnavailable={() => setHas3d(false)}
          />
        )}
        {sent !== null && !has3d && (
          <SentStep number={sent.number} phone={event?.phone ?? ""} onRestart={() => goTo(0)} />
        )}
        {sent === null && step === 0 && (
          <GamesStep
            games={games}
            pricing={pricing}
            kind={kind}
            onKindChange={setKind}
            days={quoteDays}
            onDaysChange={setDays}
            activeDay={activeDay}
            onActiveDayChange={setPickedDay}
            onRepeatGames={() => {
              const empty = quoteDays.filter((day) => !day.quote.items.length);
              setDaySelections({
                ...daySelections,
                ...Object.fromEntries(empty.map((day) => [day.date, daySelections[activeDay]])),
              });
            }}
            selection={isColonia ? (daySelections[activeDay] ?? {}) : selection}
            onSelectionChange={(next, date = activeDay) =>
              isColonia ? setDaySelections({ ...daySelections, [date]: next }) : setSelection(next)
            }
            minutes={minutes}
            onMinutesChange={setMinutes}
            onNext={() => goTo(1)}
          />
        )}
        {sent === null && step === 1 && (
          <EventStep
            kind={kind}
            form={form}
            onFormChange={setForm}
            part={part}
            onPartChange={(index) => {
              window.location.hash = partHash(index);
            }}
            onBack={() => goTo(0)}
            onDone={(details) => {
              setEvent(details);
              goTo(2);
            }}
          />
        )}
        {sent === null && step === 2 && (
          <BudgetStep
            kind={kind}
            days={quoteDays}
            pricing={pricing}
            minutes={minutes}
            event={readyEvent}
            onEditGames={(date) => {
              if (date) setPickedDay(date);
              goTo(0);
            }}
            onEditEvent={() => goTo(1)}
            onSent={(number) => {
              const chosen = quoteDays.flatMap((day) => day.quote.items.map((item) => item.game.id));
              setSent({ number, chosen: [...new Set(chosen)] });
              // Se vacía la selección para no pedir dos veces lo mismo.
              if (isColonia) {
                setDays([]);
                setDaySelections({});
              } else setSelection({});
              window.scrollTo({ top: 0, behavior: "instant" });
              main.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </main>
    </div>
  );
}

function SentStep({
  number,
  phone,
  onRestart,
}: {
  number: number | string;
  phone: string;
  onRestart: () => void;
}) {
  return (
    <div className="wrap cz-narrow">
      <h1 className="cz-title display">Pedido enviado</h1>
      <div className="cz-card">
        <p className="cz-hint">Número de presupuesto</p>
        <p className="cz-sent-number display">{number}</p>
        <p className="cz-event">
          Te escribimos al {phone} con la disponibilidad y el precio final. Todavía no es una reserva.
        </p>
      </div>
      <button type="button" className="cz-btn cz-btn-soft cz-btn-send" onClick={onRestart}>
        Hacer otro presupuesto
      </button>
    </div>
  );
}
