"use client";

import { useRef, useState } from "react";
import { QuoteLines } from "@/components/quote/QuoteLines";
import { formatDays } from "@/lib/calendar";
import type { PricingConfig } from "@/lib/config/types";
import {
  buildQuoteMessage,
  formatEventDate,
  formatMinutes,
  formatPlace,
  formatPrice,
  giftsOf,
  sumDays,
  travelFor,
  type EventDetails,
  type Kind,
  type Quote,
  type QuoteDay,
} from "@/lib/quote";
import type { EventLocation } from "@/lib/travel";
import { buildWhatsAppLink } from "@/lib/whatsapp";

const itemsOf = (quote: Quote) => quote.items.map((item) => ({ gameId: item.game.id, mode: item.mode }));

type Status = { kind: "idle" | "sending" | "unavailable" } | { kind: "error"; message: string };

type Props = {
  kind: Kind;
  days: QuoteDay[];
  pricing: PricingConfig;
  minutes: number;
  event: EventDetails | null;
  /** Con la fecha, en una colonia, abre los juegos de ese día. */
  onEditGames: (date?: string) => void;
  onEditEvent: () => void;
  onSent: (number: number | string) => void;
};

export function BudgetStep({ kind, days, pricing, minutes, event, onEditGames, onEditEvent, onSent }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  // Trampa para bots: una persona nunca ve ni completa este campo.
  const honeypot = useRef<HTMLInputElement>(null);

  const isColonia = kind === "colonia";
  const emptyDay = days.find((day) => !day.quote.items.length);
  if (!days.length || emptyDay) {
    return (
      <div className="wrap cz-narrow">
        <h1 className="cz-title display">Tu presupuesto</h1>
        <div className="cz-card cz-empty">
          <p>
            {isColonia && emptyDay
              ? `Faltan los juegos del ${formatEventDate(emptyDay.date)}.`
              : "Todavía no elegiste juegos."}
          </p>
          <button type="button" className="cz-btn" onClick={() => onEditGames(emptyDay?.date)}>
            Elegir juegos
          </button>
        </div>
      </div>
    );
  }

  const place = event?.place ?? null;
  const sum = sumDays(days, place);
  const pending = [
    sum.pendingCount > 0 && (sum.pendingCount === 1 ? "1 juego" : `${sum.pendingCount} juegos`),
    sum.travelPending && "el traslado",
  ].filter(Boolean);
  const totals = (
    <>
      {sum.pricedCount > 0 && (
        <dl className="cz-totals">
          <div className="cz-total">
            <dt>Total estimado</dt>
            <dd>{formatPrice(sum.total + sum.travelCost)}</dd>
          </div>
          {sum.saving > 0 && (
            <div className="cz-saving">
              <dt>Ahorrás con el combo</dt>
              <dd>{formatPrice(sum.saving)}</dd>
            </div>
          )}
        </dl>
      )}
      {pending.length > 0 && (
        <p className="cz-note">Falta sumar {pending.join(" y ")}: te lo confirmamos nosotros.</p>
      )}
    </>
  );

  const send = async (details: EventDetails) => {
    setStatus({ kind: "sending" });
    try {
      const response = await fetch("/api/presupuestos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          durationMinutes: minutes,
          ...(isColonia
            ? { days: days.map(({ date, quote }) => ({ date, items: itemsOf(quote) })) }
            : { items: itemsOf(days[0].quote) }),
          event: {
            type: details.type,
            ages: details.ages,
            people: details.people,
            date: details.date || null,
          },
          location: details.place && {
            placeId: details.place.placeId,
            address: details.place.address,
            lat: details.place.lat,
            lng: details.place.lng,
          },
          customer: { name: details.name, phone: details.phone },
          website: honeypot.current?.value ?? "",
        }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.number !== undefined) onSent(result.number);
      else if ((response.status === 400 || response.status === 429) && result?.error) {
        setStatus({ kind: "error", message: result.error });
      } else setStatus({ kind: "unavailable" });
    } catch {
      setStatus({ kind: "unavailable" });
    }
  };

  return (
    <div className="wrap cz-narrow">
      <h1 className="cz-title display">Tu presupuesto</h1>

      <div className="cz-card">
        <div className="cz-card-head">
          <h2>{isColonia ? "Tu colonia" : "Tu evento"}</h2>
          <button type="button" className="cz-edit" onClick={onEditEvent}>
            {event ? "Editar" : "Completar"}
            <span className="sr-only"> datos</span>
          </button>
        </div>
        {event ? (
          <p className="cz-event">
            {!isColonia && `${event.type} · `}{event.people} personas
            <br />
            Edades: {event.ages.join(", ")}
            <br />
            {formatPlace(event.place)} · {isColonia ? formatDays(days.map((day) => day.date)) : formatEventDate(event.date)}
            <br />
            {formatMinutes(minutes, "long")} de juego{isColonia && " por día"}
          </p>
        ) : (
          <p className="cz-event">Faltan los datos {isColonia ? "de la colonia" : "del evento"}.</p>
        )}
      </div>

      {days.map((day) => (
        <div key={day.date} className="cz-card">
          <div className="cz-card-head">
            <h2>{isColonia ? formatEventDate(day.date) : "Juegos"}</h2>
            <button type="button" className="cz-edit" onClick={() => onEditGames(day.date)}>
              Editar<span className="sr-only"> juegos{isColonia && ` del ${formatEventDate(day.date)}`}</span>
            </button>
          </div>
          <QuoteLines quote={day.quote} pricing={pricing} />
          <ExtraLines quote={day.quote} place={place} />
          {!isColonia && totals}
        </div>
      ))}
      {isColonia && <div className="cz-card">{totals}</div>}

      <input
        ref={honeypot}
        className="cz-trap"
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />

      <div role="status">
        {status.kind === "error" && <p className="cz-error">{status.message}</p>}
        {status.kind === "unavailable" && (
          <p className="cz-error">
            No pudimos registrar tu pedido. Mandanos el presupuesto por WhatsApp y seguimos por ahí.
          </p>
        )}
      </div>

      {!event && (
        <button type="button" className="cz-btn cz-btn-send" onClick={onEditEvent}>
          Completar datos {isColonia ? "de la colonia" : "del evento"}
        </button>
      )}
      {event && status.kind === "unavailable" && (
        <a
          className="cz-btn cz-btn-send cz-btn-wa"
          href={buildWhatsAppLink(buildQuoteMessage(kind, days, minutes, event))}
          target="_blank"
          rel="noopener"
        >
          Enviar por WhatsApp
        </a>
      )}
      {event && status.kind !== "unavailable" && (
        <button
          type="button"
          className="cz-btn cz-btn-send"
          disabled={status.kind === "sending"}
          onClick={() => send(event)}
        >
          {status.kind === "sending" ? "Enviando…" : "Pedir presupuesto"}
        </button>
      )}
      <p className="cz-disclaimer">
        Todavía no es una reserva: te respondemos con disponibilidad y precio final.
      </p>
    </div>
  );
}

// Regalos y traslado de un día.
function ExtraLines({ quote, place }: { quote: Quote; place: EventLocation | null }) {
  const travel = travelFor(quote, place);
  return (
    <ul className="cz-lines">
      {giftsOf(quote).map((benefit) => (
        <li key={benefit.label} className="cz-saving">
          <span className="cz-line-name">
            <strong>{benefit.label}</strong>
          </span>
          <span className="cz-line-price">Gratis</span>
        </li>
      ))}
      <li className={travel.status === "free" ? "cz-saving" : undefined}>
        <span className="cz-line-name">
          <strong>Traslado</strong>
          {travel.maybeFree && (
            <small>Gratis hasta {travel.maybeFree.maxKm} km: lo confirmamos con tu dirección</small>
          )}
        </span>
        <span className="cz-line-price">
          {travel.status === "free" && "Gratis"}
          {travel.status === "priced" && formatPrice(travel.cost)}
          {travel.status === "pending" && <em>A cotizar</em>}
        </span>
      </li>
    </ul>
  );
}
