"use client";

import { useRef, useState } from "react";
import { QuoteLines } from "@/components/quote/QuoteLines";
import type { PricingConfig } from "@/lib/config/types";
import {
  buildQuoteMessage,
  formatEventDate,
  formatMinutes,
  formatPlace,
  formatPrice,
  giftsOf,
  travelFor,
  type EventDetails,
  type Quote,
} from "@/lib/quote";
import { buildWhatsAppLink } from "@/lib/whatsapp";

type Status = { kind: "idle" | "sending" | "unavailable" } | { kind: "error"; message: string };

type Props = {
  quote: Quote;
  pricing: PricingConfig;
  minutes: number;
  event: EventDetails | null;
  onEditGames: () => void;
  onEditEvent: () => void;
  onSent: (number: number | string) => void;
};

export function BudgetStep({ quote, pricing, minutes, event, onEditGames, onEditEvent, onSent }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  // Trampa para bots: una persona nunca ve ni completa este campo.
  const honeypot = useRef<HTMLInputElement>(null);

  if (!quote.items.length) {
    return (
      <div className="wrap cz-narrow">
        <h1 className="cz-title display">Tu presupuesto</h1>
        <div className="cz-card cz-empty">
          <p>Todavía no elegiste juegos.</p>
          <button type="button" className="cz-btn" onClick={onEditGames}>
            Elegir juegos
          </button>
        </div>
      </div>
    );
  }

  const travel = travelFor(quote, event?.place ?? null);
  const pending = [
    quote.pendingCount > 0 && (quote.pendingCount === 1 ? "1 juego" : `${quote.pendingCount} juegos`),
    travel.status === "pending" && "el traslado",
  ].filter(Boolean);
  const travelNote = {
    free: "",
    priced: "",
    pending: travel.maybeFree
      ? `Gratis hasta ${travel.maybeFree.maxKm} km: lo confirmamos con tu dirección`
      : "",
  }[travel.status];

  const send = async (details: EventDetails) => {
    setStatus({ kind: "sending" });
    try {
      const response = await fetch("/api/presupuestos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          durationMinutes: minutes,
          items: quote.items.map((item) => ({ gameId: item.game.id, mode: item.mode })),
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
          <h2>Tu evento</h2>
          <button type="button" className="cz-edit" onClick={onEditEvent}>
            {event ? "Editar" : "Completar"}
            <span className="sr-only"> evento</span>
          </button>
        </div>
        {event ? (
          <p className="cz-event">
            {event.type} · {event.people} personas
            <br />
            Edades: {event.ages.join(", ")}
            <br />
            {formatPlace(event.place)} · {formatEventDate(event.date)}
            <br />
            {formatMinutes(minutes, "long")} de juego
          </p>
        ) : (
          <p className="cz-event">Faltan los datos del evento.</p>
        )}
      </div>

      <div className="cz-card">
        <div className="cz-card-head">
          <h2>Juegos</h2>
          <button type="button" className="cz-edit" onClick={onEditGames}>
            Editar<span className="sr-only"> juegos</span>
          </button>
        </div>
        <QuoteLines quote={quote} pricing={pricing} />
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
              {travelNote && <small>{travelNote}</small>}
            </span>
            <span className="cz-line-price">
              {travel.status === "free" && "Gratis"}
              {travel.status === "priced" && formatPrice(travel.cost)}
              {travel.status === "pending" && <em>A cotizar</em>}
            </span>
          </li>
        </ul>
        {quote.pricedCount > 0 && (
          <dl className="cz-totals">
            <div className="cz-total">
              <dt>Total estimado</dt>
              <dd>{formatPrice(quote.total + travel.cost)}</dd>
            </div>
            {quote.saving > 0 && (
              <div className="cz-saving">
                <dt>Ahorrás con el combo</dt>
                <dd>{formatPrice(quote.saving)}</dd>
              </div>
            )}
          </dl>
        )}
        {pending.length > 0 && (
          <p className="cz-note">Falta sumar {pending.join(" y ")}: te lo confirmamos nosotros.</p>
        )}
      </div>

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
          Completar datos del evento
        </button>
      )}
      {event && status.kind === "unavailable" && (
        <a
          className="cz-btn cz-btn-send cz-btn-wa"
          href={buildWhatsAppLink(buildQuoteMessage(quote, minutes, event))}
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
