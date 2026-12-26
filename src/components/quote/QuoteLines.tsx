import { CloseIcon } from "@/components/quote/icons";
import type { GameConfig, PricingConfig } from "@/lib/config/types";
import { formatPrice, type Quote } from "@/lib/quote";

type Props = { quote: Quote; pricing: PricingConfig; onRemove?: (game: GameConfig) => void };

// Renglones de juegos: los comparten el detalle del paso 1 y el presupuesto.
export function QuoteLines({ quote, pricing, onRemove }: Props) {
  return (
    <ul className="cz-lines">
      {quote.items.map((item) => {
        const notes = [
          item.game.modes.length > 1 && item.mode,
          item.price === null && "Te pasamos el precio",
          item.discounted && `−${pricing.comboDiscountPct}% por combo`,
          item.price !== null && !item.discounted && quote.saving > 0 && "Precio completo",
        ].filter(Boolean);
        return (
          <li key={item.game.id}>
            <span className="cz-line-name">
              <strong>{item.game.name}</strong>
              <small>{notes.join(" · ")}</small>
            </span>
            <span className="cz-line-price">
              {item.final === null ? <em>A cotizar</em> : formatPrice(item.final)}
              {item.discounted && item.price !== null && <s>{formatPrice(item.price)}</s>}
            </span>
            {onRemove && (
              <button
                type="button"
                className="cz-icon-btn"
                aria-label={`Quitar ${item.game.name}`}
                onClick={() => onRemove(item.game)}
              >
                <CloseIcon />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
