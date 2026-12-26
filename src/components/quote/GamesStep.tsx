"use client";

import { useEffect, useRef, useState } from "react";
import { CategoryIcon, CheckIcon, CloseIcon, GiftIcon, LockIcon, SearchIcon } from "@/components/quote/icons";
import { InfoButton } from "@/components/quote/InfoButton";
import { QuoteLines } from "@/components/quote/QuoteLines";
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
  formatMinutes,
  formatPrice,
  modePrice,
  sortedBenefits,
  type Quote,
  type Selection,
} from "@/lib/quote";

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

type Props = {
  games: GameConfig[];
  pricing: PricingConfig;
  selection: Selection;
  onSelectionChange: (selection: Selection) => void;
  minutes: number;
  onMinutesChange: (minutes: number) => void;
  quote: Quote;
  onNext: () => void;
};

export function GamesStep({
  games,
  pricing,
  selection,
  onSelectionChange,
  minutes,
  onMinutesChange,
  quote,
  onNext,
}: Props) {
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

  const remove = (game: GameConfig) => {
    const { [game.id]: removed, ...rest } = selection;
    setDraftModes({ ...draftModes, [game.id]: removed });
    onSelectionChange(rest);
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
    if (bar && bar.getBoundingClientRect().top <= 0) bar.parentElement?.scrollIntoView();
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

  const count = quote.items.length;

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
          <li>Elegí el tiempo de juego.</li>
          <li>Agregá uno o más juegos. Si dice “a cotizar”, te pasamos el precio después.</li>
          <li>Tocá Siguiente para poner la fecha, el lugar y tus datos.</li>
        </ol>

        <fieldset className="cz-duration">
          <legend className="sr-only">Tiempo de juego</legend>
          <div className="cz-duration-text">
            <strong>Tiempo de juego</strong>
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

        <div className="cz-catalog">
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
              <Goal quote={quote} benefits={benefits} />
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
                  {quote.pricedCount || !count ? formatPrice(quote.total) : "A cotizar"}
                  {quote.pricedCount > 0 && quote.pendingCount > 0 && " +"}
                </strong>
                <span>
                  {count === 0 && "Todavía no elegiste juegos"}
                  {quote.saving > 0 && <b>Ahorrás {formatPrice(quote.saving)} · </b>}
                  {quote.pendingCount > 0 && `${quote.pendingCount} a cotizar · `}
                  {count > 0 && "Ver detalle"}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="cz-btn"
              aria-disabled={count === 0}
              onClick={() => (count ? onNext() : setToast("Elegí al menos un juego para seguir"))}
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
          <QuoteLines quote={quote} pricing={pricing} onRemove={remove} />
          {quote.pricedCount > 0 && (
            <dl className="cz-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatPrice(quote.subtotal)}</dd>
              </div>
              {quote.saving > 0 && (
                <div className="cz-saving">
                  <dt>Descuento combo</dt>
                  <dd>−{formatPrice(quote.saving)}</dd>
                </div>
              )}
              <div className="cz-total">
                <dt>Total estimado</dt>
                <dd>{formatPrice(quote.total)}</dd>
              </div>
            </dl>
          )}
          {quote.pendingCount > 0 && (
            <p className="cz-note">
              {quote.pendingCount === 1
                ? "1 juego se cotiza aparte y no está incluido en el total."
                : `${quote.pendingCount} juegos se cotizan aparte y no están incluidos en el total.`}
            </p>
          )}
          <Benefits benefits={benefits} total={quote.total} />
        </div>
      </dialog>
    </>
  );
}

function Goal({ quote, benefits }: { quote: Quote; benefits: Benefit[] }) {
  const { next, total } = quote;
  const missing = next ? next.above - total : 0;
  return (
    <div className="cz-goal">
      <GiftIcon />
      <span>
        {!next && <strong>Tenés todos los beneficios</strong>}
        {next && missing > 0 && (
          <>
            Te faltan <strong>{formatPrice(missing)}</strong> para {next.short}
          </>
        )}
        {/* El beneficio pide SUPERAR el monto: con el total justo falta sumar algo. */}
        {next && missing <= 0 && (
          <>
            Superá los <strong>{formatPrice(next.above)}</strong> para {next.short}
          </>
        )}
      </span>
      <InfoButton title="Beneficios" label="Ver los beneficios">
        <p className="cz-note">Se suman solos cuando el total de los juegos supera cada monto.</p>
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
  if (price === null) return <p className="cz-price cz-price-pending">Precio a cotizar</p>;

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
