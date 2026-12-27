"use client";

import { useEffect, useState } from "react";
import type { IslandGame } from "./layout";
import type { Frame, IslandView } from "./scene";
import { categoriesOf, IslandLabels, toneStyle, useIslandScene } from "./useIslandScene";
import styles from "./GameIsland.module.css";

type Props = {
  games: IslandGame[];
  /** Ids de los juegos del pedido. */
  chosen: string[];
  number: number | string;
  phone: string;
  onRestart: () => void;
  /** El navegador no puede mostrar 3D. */
  onUnavailable: () => void;
};

/** Las islas se corren del comprobante, que va a la izquierda o, en vertical, arriba. */
const besideReceipt = (_: IslandView, width: number, height: number): Frame =>
  width / height > 1.2
    ? { shiftX: width * 0.07, shiftY: 0, width: width * 0.8, height }
    : { shiftX: 0, shiftY: height * 0.03, width, height };

export function GameIsland({ games, chosen, number, phone, onRestart, onUnavailable }: Props) {
  const [view, setView] = useState<IslandView>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const { host, percent, labels, scene, ready } = useIslandScene({
    games,
    chosen,
    frame: besideReceipt,
    onPick: (game) => look(game ? { game } : null),
    onPickCategory: (category) => look({ category }),
    onHover: setHovered,
    onUnavailable,
  });

  const look = (next: IslandView) => {
    setView(next);
    scene.current?.look(next);
  };

  useEffect(() => {
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
    };
  }, []);

  const category = view && "category" in view ? view.category : null;
  const picked = view && "game" in view ? view.game : null;
  const chosenIds = new Set(chosen);

  return (
    <div className={styles.island} data-ready={ready}>
      <div
        ref={host}
        className={styles.stage}
        role="img"
        aria-label={`Islas flotantes en 3D con los ${games.length} juegos, una por categoría`}
      />

      <IslandLabels
        games={games}
        elements={labels}
        category={category}
        picked={picked}
        hovered={hovered}
        onPick={(game) => look({ game })}
      />

      <section className={styles.receipt}>
        <h1 className="display">Pedido enviado</h1>
        <p>
          <strong>Presupuesto N.º {number}</strong>
          <br />
          Te escribimos al {phone} con la disponibilidad y el precio final. Todavía no es una reserva.
        </p>
        <button type="button" className={`cz-btn ${styles.restart}`} onClick={onRestart}>
          Hacer otro presupuesto
        </button>
      </section>

      <div className={styles.panel}>
        <p className={styles.hint}>
          <span className={styles.pin} /> Juegos elegidos
        </p>
        <div className={styles.chips} role="group" aria-label="Categorías">
          <button type="button" className="cz-chip" aria-pressed={!view} onClick={() => look(null)}>
            Todos
          </button>
          {categoriesOf(games).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`cz-chip ${styles.chip}`}
              style={toneStyle(item.id)}
              aria-pressed={category === item.id}
              onClick={() => look(category === item.id ? null : { category: item.id })}
            >
              {item.name}
            </button>
          ))}
        </div>
        <p className="sr-only" role="status">
          {category &&
            games
              .filter((game) => game.category === category)
              .map((game) => (chosenIds.has(game.id) ? `${game.name} (elegido)` : game.name))
              .join(", ")}
        </p>
      </div>

      <div className={ready ? "loading popping hidden" : "loading"} role="status">
        <span className="sr-only">{ready ? "Juegos cargados" : "Pedido enviado. Cargando los juegos."}</span>
        <div className="loader-pct" aria-hidden="true">
          <span ref={percent}>0</span>%
        </div>
        <p className={styles.loaderText} aria-hidden="true">
          <strong>Pedido enviado</strong>
          Cargando los juegos…
        </p>
      </div>
    </div>
  );
}
