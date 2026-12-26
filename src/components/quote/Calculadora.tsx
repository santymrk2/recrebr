"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameIsland, loadIsland } from "@/components/island/GameIsland";
import { BudgetStep } from "@/components/quote/BudgetStep";
import { EventStep } from "@/components/quote/EventStep";
import { GamesStep } from "@/components/quote/GamesStep";
import type { GameConfig, PricingConfig } from "@/lib/config/types";
import { buildQuote, type EventDetails, type Selection } from "@/lib/quote";

// El paso vive en el hash: así el botón "atrás" del celular vuelve al paso
// anterior en vez de salir de la calculadora.
const steps = [
  { hash: "", label: "Juegos" },
  { hash: "#evento", label: "Tu evento" },
  { hash: "#presupuesto", label: "Presupuesto" },
];

const STORAGE_KEY = "br-calculadora";

type Saved = { selection: Selection; minutes: number; event: EventDetails | null };

function readSaved(games: GameConfig[]): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Saved | null;
    if (!saved) return null;
    // Los juegos y modalidades pueden haber cambiado desde que se guardó: se
    // descarta lo que ya no existe.
    const selection: Selection = {};
    for (const game of games) {
      const mode = saved.selection?.[game.id];
      if (mode === undefined) continue;
      const stillExists = game.modes.some((item) => item.name === mode);
      selection[game.id] = stillExists ? mode : (game.modes[0]?.name ?? null);
    }
    return { selection, minutes: saved.minutes, event: saved.event ?? null };
  } catch {
    return null;
  }
}

function readStep() {
  return Math.max(
    steps.findIndex((step) => step.hash === window.location.hash),
    0,
  );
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
  const [step, setStep] = useState(0);
  const [selection, setSelection] = useState<Selection>({});
  const [minutes, setMinutes] = useState(pricing.durations[0]);
  const [event, setEvent] = useState<EventDetails | null>(null);
  // El pedido recién enviado.
  const [sent, setSent] = useState<Sent | null>(null);
  // Sin WebGL queda la confirmación simple.
  const [has3d, setHas3d] = useState(true);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const saved = readSaved(games);
    if (saved) {
      setSelection(saved.selection);
      if (pricing.durations.includes(saved.minutes)) setMinutes(saved.minutes);
      setEvent(saved.event);
    }
    setStep(readStep());
    setReady(true);

    const onHashChange = () => {
      setStep(readStep());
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
      const saved: Saved = { selection, minutes, event };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Sin almacenamiento (modo privado): la calculadora funciona igual.
    }
  }, [ready, selection, minutes, event]);

  // En el último paso ya se va bajando el 3D, así el loader dura poco.
  useEffect(() => {
    if (step === 2) loadIsland().catch(() => {});
  }, [step]);

  const quote = useMemo(
    () => buildQuote(games, pricing, selection, minutes),
    [games, pricing, selection, minutes],
  );

  const goTo = (index: number) => {
    window.location.hash = steps[index].hash || "#juegos";
  };

  return (
    <div className="cz">
      <header className="cz-top" hidden={sent !== null && has3d}>
        <div className="wrap cz-top-row">
          <a className="cz-brand display" href="/" aria-label="B&R, volver al inicio">
            B&amp;R
          </a>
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
            selection={selection}
            onSelectionChange={setSelection}
            minutes={minutes}
            onMinutesChange={setMinutes}
            quote={quote}
            onNext={() => goTo(1)}
          />
        )}
        {sent === null && step === 1 && (
          <EventStep
            initial={event}
            onBack={() => goTo(0)}
            onDone={(details) => {
              setEvent(details);
              goTo(2);
            }}
          />
        )}
        {sent === null && step === 2 && (
          <BudgetStep
            quote={quote}
            pricing={pricing}
            minutes={minutes}
            event={event}
            onEditGames={() => goTo(0)}
            onEditEvent={() => goTo(1)}
            onSent={(number) => {
              setSent({ number, chosen: Object.keys(selection) });
              // Se vacía la selección para no pedir dos veces lo mismo.
              setSelection({});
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
      <p className="kicker">Pedido enviado</p>
      <h1 className="cz-title display">¡Ya lo tenemos!</h1>
      <div className="cz-card">
        <p className="cz-hint">Tu número de presupuesto</p>
        <p className="cz-sent-number display">{number}</p>
        <p className="cz-event">
          Lo revisamos y te escribimos al {phone} con la disponibilidad y el precio final. Todavía no es una
          reserva.
        </p>
      </div>
      <button type="button" className="cz-btn cz-btn-soft cz-btn-send" onClick={onRestart}>
        Hacer otro presupuesto
      </button>
    </div>
  );
}
