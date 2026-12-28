"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DatePicker } from "@/components/DatePicker";
import { CategoryIcon, CheckIcon, CloseIcon, GiftIcon, LockIcon, SearchIcon } from "@/components/quote/icons";
import { InfoButton } from "@/components/quote/InfoButton";
import { QuoteLines } from "@/components/quote/QuoteLines";
import { formatLongDay, formatShortDay, todayLocal } from "@/lib/calendar";
import {
  CATEGORIES,
  CATEGORY_TONES,
  TONES,
  type Benefit,
  type CategoryId,
  type GameConfig,
  type PricingConfig,
} from "@/lib/config/types";
import {
  applyDiscount,
  buildQuote,
  formatEventDate,
  formatMinutes,
  formatPrice,
  MAX_DAYS,
  modePrice,
  sortedBenefits,
  sumDays,
  type Kind,
  type Quote,
  type QuoteDay,
  type Selection,
} from "@/lib/quote";

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const kinds: { id: Kind; name: string; detail: string }[] = [
  { id: "evento", name: "Evento", detail: "Un día" },
  { id: "colonia", name: "Colonia", detail: "Varios días" },
];

type Props = {
  games: GameConfig[];
  pricing: PricingConfig;
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  /** Un evento tiene un solo día, sin fecha. */
  days: QuoteDay[];
  onDaysChange: (dates: string[]) => void;
  /** El día de la colonia al que se le están eligiendo juegos. */
  activeDay: string;
  onActiveDayChange: (date: string) => void;
  /** Copia los juegos del día activo a los días que no tienen. */
  onRepeatGames: () => void;
  selection: Selection;
  onSelectionChange: (selection: Selection, date?: string) => void;
  minutes: number;
  onMinutesChange: (minutes: number) => void;
  onNext: () => void;
};

export function GamesStep({
  games,
  pricing,
  kind,
  onKindChange,
  days,
  onDaysChange,
  activeDay,
  onActiveDayChange,
  onRepeatGames,
  selection,
  onSelectionChange,
  minutes,
  onMinutesChange,
  onNext,
}: Props) {
  const isColonia = kind === "colonia";
  // Los precios y beneficios que se ven son los del día activo.
  const quote = useMemo(
    () => days.find((day) => day.date === activeDay)?.quote ?? days[0]?.quote ?? buildQuote(games, pricing, {}, minutes),
    [days, activeDay, games, pricing, minutes],
  );
  const sum = sumDays(days, null);
  const emptyDay = days.find((day) => !day.quote.items.length);
  const benefits = sortedBenefits(pricing);
  // La barra termina un poco después del último beneficio.
  const trackMax = (benefits[benefits.length - 1]?.above ?? 0) * 1.08;
  const [category, setCategory] = useState<CategoryId | "todos">("todos");
  const [query, setQuery] = useState("");
  // Modalidad marcada en juegos que todavía no se agregaron.
  const [draftModes, setDraftModes] = useState<Selection>({});
  const [toast, setToast] = useState("");
  const sheet = useRef<HTMLDialogElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const remove = (game: GameConfig, day?: QuoteDay) => {
    const from = day ? Object.fromEntries(day.quote.items.map((item) => [item.game.id, item.mode])) : selection;
    const { [game.id]: removed, ...rest } = from;
    setDraftModes({ ...draftModes, [game.id]: removed });
    onSelectionChange(rest, day?.date);
    setToast(`Quitaste ${game.name}`);
  };

  const add = (game: GameConfig) => {
    const nextSelection = { ...selection, [game.id]: draftModes[game.id] ?? game.modes[0]?.name ?? null };
    const after = buildQuote(games, pricing, nextSelection, minutes);
    const reached = after.unlocked[after.unlocked.length - 1];
    onSelectionChange(nextSelection);
    if (reached && after.unlocked.length > quote.unlocked.length)
      setToast(`Sumaste ${reached.short}`);
    else if (after.saving > quote.saving) setToast(`Ahorrás ${formatPrice(after.saving)}`);
    else setToast(`Agregaste ${game.name}`);
  };

  const chooseMode = (game: GameConfig, mode: string) => {
    if (game.id in selection) onSelectionChange({ ...selection, [game.id]: mode });
    else setDraftModes({ ...draftModes, [game.id]: mode });
  };

  const chooseCategory = (id: CategoryId | "todos") => {
    setCategory(id);
    // Si la lista ya se scrolleó, volver a su comienzo.
    const bar = toolbar.current;
    if (bar && bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(bar).top) || 0)) bar.parentElement?.scrollIntoView();
  };

  const words = normalize(query.trim());
  const groups = CATEGORIES.filter((item) => category === "todos" || item.id === category)
    .map((item) => ({
      category: item,
      games: games.filter(
        (game) =>
          game.category === item.id && normalize(`${game.name} ${game.tagline} ${item.name}`).includes(words),
      ),
    }))
    .filter((group) => group.games.length > 0);

  const count = sum.gamesCount;

  const repeatGames = () => {
    if (!quote.items.length) setToast("Primero elegí juegos para este día");
    else if (!emptyDay) setToast("Todos los días ya tienen juegos");
    else {
      onRepeatGames();
      setToast("Copiaste los juegos a los días vacíos");
    }
  };

  const next = () => {
    if (isColonia && !days.length) setToast("Elegí los días de la colonia para seguir");
    else if (days.length > MAX_DAYS) setToast(`Podés elegir hasta ${MAX_DAYS} días`);
    else if (!count) setToast("Elegí al menos un juego para seguir");
    else if (emptyDay) {
      onActiveDayChange(emptyDay.date);
      setToast(`Faltan los juegos del ${formatShortDay(emptyDay.date)}`);
    } else onNext();
  };

  return (
    <>
      <div className="wrap cz-games">
        <h1 className="cz-title display">Elegí los juegos</h1>
        {pricing.comboDiscountPct > 0 && (
          <p className="lede">
            Desde el segundo juego, {pricing.comboDiscountPct}% de descuento. El más caro va a precio completo.
          </p>
        )}

        <ol className="cz-howto">
          <li>Elegí si es un evento o una colonia, y el tiempo de juego.</li>
          <li>Agregá uno o más juegos{isColonia && " a cada día"}. Si dice “a consultar”, te pasamos el precio después.</li>
          <li>Tocá Siguiente para poner {isColonia ? "el lugar" : "la fecha, el lugar"} y tus datos.</li>
        </ol>

        <div className="cz-setup">
          <fieldset className="cz-duration">
            <legend className="sr-only">Tipo de pedido</legend>
            <div className="cz-duration-text">
              <strong>¿Es un evento o una colonia?</strong>
            </div>
            <div className="cz-seg">
              {kinds.map((item) => (
                <label key={item.id}>
                  <input
                    type="radio"
                    name="tipo-de-pedido"
                    checked={item.id === kind}
                    onChange={() => onKindChange(item.id)}
                  />
                  <span>
                    {item.name}
                    <small>{item.detail}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {isColonia && (
            <div className="cz-duration">
              <div className="cz-duration-text">
                <strong>Días</strong>
              </div>
              <div className="cz-duration-field">
                <DatePicker
                  multiple
                  label="Días de la colonia"
                  className="cz-input"
                  min={todayLocal()}
                  value={days.map((day) => day.date)}
                  onChange={onDaysChange}
                />
              </div>
            </div>
          )}
          <fieldset className="cz-duration">
            <legend className="sr-only">Tiempo de juego</legend>
            <div className="cz-duration-text">
              <strong>Tiempo de juego{isColonia && " por día"}</strong>
            </div>
            <div className="cz-seg">
              {pricing.durations.map((item) => (
                <label key={item}>
                  <input
                    type="radio"
                    name="duracion"
                    checked={item === minutes}
                    onChange={() => onMinutesChange(item)}
                  />
                  <span>{formatMinutes(item)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {isColonia && !days.length && <p className="cz-empty">Elegí los días para ver los juegos.</p>}

        <div className="cz-catalog" data-days={isColonia} hidden={!days.length}>
          {isColonia && (
            <div className="cz-days">
              <div className="cz-chips" role="group" aria-label="Día">
                {days.map(({ date, quote: { items } }) => (
                  <button
                    key={date}
                    type="button"
                    className="cz-chip"
                    aria-pressed={date === activeDay}
                    aria-label={`${formatLongDay(date)}, ${items.length === 1 ? "1 juego" : `${items.length} juegos`}`}
                    onClick={() => onActiveDayChange(date)}
                  >
                    {formatShortDay(date)}
                    <span className="cz-chip-count">{items.length}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {days.length > 1 && (
            <button
              type="button"
              className="cz-edit"
              aria-disabled={!quote.items.length || !emptyDay}
              onClick={repeatGames}
            >
              Repetir estos juegos en los días vacíos
            </button>
          )}
          <div className="cz-toolbar" ref={toolbar}>
            <label className="cz-search">
              <span className="sr-only">Buscar juego</span>
              <SearchIcon />
              <input
                type="search"
                className="cz-input"
                placeholder="Buscar juego"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="cz-chips" role="group" aria-label="Filtrar por categoría">
              {[{ id: "todos" as const, name: "Todos" }, ...CATEGORIES].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="cz-chip"
                  aria-pressed={category === item.id}
                  onClick={() => chooseCategory(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          {groups.map((group) => (
            <div
              key={group.category.id}
              className="cz-group"
              style={{ "--tone": TONES[CATEGORY_TONES[group.category.id]] } as React.CSSProperties}
            >
              <h2>
                <span className="cz-group-icon">
                  <CategoryIcon id={group.category.id} />
                </span>
                {group.category.name}
              </h2>
              <div className="cz-grid">
                {group.games.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    pricing={pricing}
                    mode={selection[game.id] ?? draftModes[game.id] ?? null}
                    selected={game.id in selection}
                    minutes={minutes}
                    quote={quote}
                    onMode={(mode) => chooseMode(game, mode)}
                    onToggle={() => (game.id in selection ? remove(game) : add(game))}
                  />
                ))}
              </div>
            </div>
          ))}

          {groups.length === 0 && (
            <div className="cz-empty">
              <p>
                No encontramos juegos para “{query}”.
              </p>
              <button
                type="button"
                className="cz-btn cz-btn-soft"
                onClick={() => {
                  setQuery("");
                  setCategory("todos");
                }}
              >
                Ver todos los juegos
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="cz-toast" role="status" data-show={toast !== ""}>
        {toast}
      </div>

      <div className="cz-dock">
        <div className="wrap">
          {benefits.length > 0 && (
            <>
              <Goal quote={quote} benefits={benefits} day={isColonia ? activeDay : ""} />
              <div className="cz-track" aria-hidden="true">
                <span
                  className="cz-track-fill"
                  style={{ width: `${Math.min((quote.total / trackMax) * 100, 100)}%` }}
                />
                {benefits.map((benefit) => (
                  <span
                    key={benefit.label}
                    className="cz-milestone"
                    data-on={quote.total > benefit.above}
                    style={{ left: `${(benefit.above / trackMax) * 100}%` }}
                  >
                    <CheckIcon size={10} />
                  </span>
                ))}
              </div>
            </>
          )}
          <div className="cz-dock-row">
            <button
              type="button"
              className="cz-sum"
              aria-haspopup="dialog"
              onClick={() => sheet.current?.showModal()}
            >
              <span className="cz-count">{count}</span>
              <span className="cz-sum-text">
                <strong>
                  {sum.pricedCount || !count ? formatPrice(sum.total) : "A consultar"}
                  {sum.pricedCount > 0 && sum.pendingCount > 0 && " +"}
                </strong>
                <span>
                  {count === 0 && "Todavía no elegiste juegos"}
                  {sum.saving > 0 && <b>Ahorrás {formatPrice(sum.saving)} · </b>}
                  {sum.pendingCount > 0 && `${sum.pendingCount} a consultar · `}
                  {count > 0 && "Ver detalle"}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="cz-btn"
              aria-disabled={count === 0 || Boolean(emptyDay)}
              onClick={next}
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {/* El clic en el fondo oscuro llega con el propio <dialog> como target. */}
      <dialog
        ref={sheet}
        className="cz-sheet"
        aria-labelledby="cz-sheet-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="cz-sheet-body">
          <div className="cz-card-head">
            <h2 id="cz-sheet-title">Tu selección</h2>
            <button
              type="button"
              className="cz-icon-btn"
              aria-label="Cerrar"
              onClick={() => sheet.current?.close()}
            >
              <CloseIcon />
            </button>
          </div>
          {count === 0 && <p className="cz-note">Todavía no agregaste juegos.</p>}
          {days
            .filter((day) => day.quote.items.length > 0)
            .map((day) => (
              <div key={day.date}>
                {isColonia && <h3 className="cz-day-title">{formatEventDate(day.date)}</h3>}
                <QuoteLines
                  quote={day.quote}
                  pricing={pricing}
                  onRemove={(game) => remove(game, isColonia ? day : undefined)}
                />
              </div>
            ))}
          {sum.pricedCount > 0 && (
            <dl className="cz-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatPrice(sum.subtotal)}</dd>
              </div>
              {sum.saving > 0 && (
                <div className="cz-saving">
                  <dt>Descuento combo</dt>
                  <dd>−{formatPrice(sum.saving)}</dd>
                </div>
              )}
              <div className="cz-total">
                <dt>Total estimado</dt>
                <dd>{formatPrice(sum.total)}</dd>
              </div>
            </dl>
          )}
          {sum.pendingCount > 0 && (
            <p className="cz-note">
              {sum.pendingCount === 1
                ? "1 juego se cotiza aparte y no está incluido en el total."
                : `${sum.pendingCount} juegos se cotizan aparte y no están incluidos en el total.`}
            </p>
          )}
          {isColonia && activeDay && <h3 className="cz-day-title">Beneficios del {formatEventDate(activeDay)}</h3>}
          <Benefits benefits={benefits} total={quote.total} />
        </div>
      </dialog>
    </>
  );
}

function Goal({ quote, benefits, day }: { quote: Quote; benefits: Benefit[]; day: string }) {
  const { next, total } = quote;
  const missing = next ? next.above - total : 0;
  const prefix = day && `${formatShortDay(day)}: `;
  return (
    <div className="cz-goal">
      <GiftIcon />
      <span>
        {!next && <strong>{prefix}{day ? "tenés" : "Tenés"} todos los beneficios</strong>}
        {next && missing > 0 && (
          <>
            {prefix}{day ? "te" : "Te"} faltan <strong>{formatPrice(missing)}</strong> para {next.short}
          </>
        )}
        {/* El beneficio pide SUPERAR el monto: con el total justo falta sumar algo. */}
        {next && missing <= 0 && (
          <>
            {prefix}{day ? "superá" : "Superá"} los <strong>{formatPrice(next.above)}</strong> para {next.short}
          </>
        )}
      </span>
      <InfoButton title="Beneficios" label="Ver los beneficios">
        <p className="cz-note">Se suman solos cuando el total de los juegos{day && " del día"} supera cada monto.</p>
        <Benefits benefits={benefits} total={total} />
      </InfoButton>
    </div>
  );
}

function Benefits({ benefits, total }: { benefits: Benefit[]; total: number }) {
  return (
    <ul className="cz-benefits">
      {benefits.map((benefit) => {
        const on = total > benefit.above;
        return (
          <li key={benefit.label} data-on={on}>
            {on ? <CheckIcon /> : <LockIcon />}
            <span>
              <strong>{benefit.label}</strong>
              <small>{on ? "Incluido" : `Superando ${formatPrice(benefit.above)}`}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Compara las modalidades de un juego. Solo aparece si alguna tiene cargado qué
// incluye (se edita en el panel, en Juegos).
function ModesInfo({ game, minutes }: { game: GameConfig; minutes: number }) {
  if (!game.modes.some((mode) => mode.description)) return null;
  const several = game.modes.length > 1;
  const text = several ? "Qué incluye cada modalidad" : "Qué incluye";
  return (
    <div className="cz-game-info">
      <InfoButton title={game.name} label={`${text}: ${game.name}`} text={text}>
        <dl className="cz-modes">
          {game.modes.map((mode) => (
            <div key={mode.name}>
              <dt>
                {several && <span>{mode.name}</span>}
                <span>
                  {formatPrice(modePrice(game, mode.name, minutes) ?? 0)} / {formatMinutes(minutes)}
                </span>
              </dt>
              {mode.description && <dd>{mode.description}</dd>}
            </div>
          ))}
        </dl>
      </InfoButton>
    </div>
  );
}

type GameCardProps = {
  game: GameConfig;
  pricing: PricingConfig;
  // null = el cliente todavía no tocó ninguna modalidad.
  mode: string | null;
  selected: boolean;
  minutes: number;
  quote: Quote;
  onMode: (mode: string) => void;
  onToggle: () => void;
};

function GameCard({ game, pricing, mode, selected, minutes, quote, onMode, onToggle }: GameCardProps) {
  return (
    <article className="cz-game" data-selected={selected}>
      <div className="cz-game-photo">
        {game.photo ? (
          <img
            src={game.photo.src}
            alt={game.photo.alt}
            width={1200}
            height={800}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <CategoryIcon id={game.category} size={34} />
        )}
        {selected && (
          <span className="cz-game-check">
            <CheckIcon size={16} />
          </span>
        )}
      </div>
      <div className="cz-game-body">
        <h3>{game.name}</h3>
        <p className="cz-game-desc">{game.tagline}</p>
        <GamePrice
          game={game}
          pricing={pricing}
          mode={mode}
          selected={selected}
          minutes={minutes}
          quote={quote}
        />
        <button
          type="button"
          className={selected ? "cz-btn cz-btn-soft" : "cz-btn cz-btn-line"}
          onClick={onToggle}
        >
          {selected ? "Quitar" : "Agregar"}
          <span className="sr-only"> {game.name}</span>
        </button>
      </div>
      <ModesInfo game={game} minutes={minutes} />
      {game.modes.length > 1 && (
        <fieldset className="cz-seg cz-game-options">
          <legend className="sr-only">Modalidad de {game.name}</legend>
          {game.modes.map((item, index) => (
            <label key={item.name}>
              <input
                type="radio"
                name={`modalidad-${game.id}`}
                checked={mode === null ? index === 0 : mode === item.name}
                onChange={() => onMode(item.name)}
              />
              <span>
                {item.name}
                <small>{formatPrice(modePrice(game, item.name, minutes) ?? 0)}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </article>
  );
}

function GamePrice({
  game,
  pricing,
  mode,
  selected,
  minutes,
  quote,
}: Pick<GameCardProps, "game" | "pricing" | "mode" | "selected" | "minutes" | "quote">) {
  const price = modePrice(game, mode ?? game.modes[0]?.name ?? null, minutes);
  if (price === null) return <p className="cz-price cz-price-pending">Precio a consultar</p>;

  // Sin agregar todavía: ya se muestra el precio con descuento si hay otro
  // juego elegido que quedaría como el de mayor valor.
  const top = quote.items[0]?.price ?? null;
  const discounted = selected
    ? quote.items.some((item) => item.game.id === game.id && item.discounted)
    : pricing.comboDiscountPct > 0 && top !== null && top >= price;

  return (
    <p className="cz-price">
      {discounted ? (
        <>
          {formatPrice(applyDiscount(price, pricing))} <s>{formatPrice(price)}</s>{" "}
          <b>−{pricing.comboDiscountPct}%</b>
        </>
      ) : (
        <>
          {!selected && mode === null && game.modes.length > 1 && <small>desde </small>}
          {formatPrice(price)}
        </>
      )}
      <small> / {formatMinutes(minutes)}</small>
    </p>
  );
}
