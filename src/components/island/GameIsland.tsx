"use client";

import { useEffect, useRef, useState } from "react";
import { isPlayable, playUrl } from "@/lib/playable";
import { trackGame } from "@/lib/trackGame";
import type { IslandGame } from "./layout";
import { IslandPager, neighbor, useIsPhone } from "./IslandPager";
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

export function GameIsland({ games, chosen, number, phone, onRestart, onUnavailable }: Props) {
  const [view, setView] = useState<IslandView>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const receipt = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const isPhone = useIsPhone();
  const ids = categoriesOf(games).map(({ id }) => id);

  /** Lo que dejan libre el comprobante (a la izquierda o, en vertical, arriba) y las categorías. */
  const freeSpace = (_: IslandView, width: number, height: number): Frame => {
    if (width / height > 1.2) return { shiftX: width * 0.07, shiftY: 0, width: width * 0.8, height };
    const top = receipt.current ? receipt.current.offsetTop + receipt.current.offsetHeight : 0;
    const bottom = panel.current?.offsetTop ?? height;
    return { shiftX: 0, shiftY: (top + bottom - height) / 2, width, height: bottom - top };
  };

  const { host, percent, labels, scene, ready } = useIslandScene({
    games,
    chosen,
    frame: freeSpace,
    // En el celular, donde se ven de a una, tocar el cielo sigue en la misma isla.
    onPick: (game) => (game ? touch(game) : look(isPhone && island ? { category: island } : null)),
    onPickCategory: (category) => look({ category }),
    onSwipe: (step) => category && look({ category: neighbor(ids, category, step) }),
    onHover: setHovered,
    onUnavailable,
  });

  const look = (next: IslandView) => {
    setView(next);
    scene.current?.look(next);
  };

  const touch = (game: string) => {
    trackGame("toque", game);
    look({ game });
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
  const island = category ?? games.find(({ id }) => id === picked)?.category;

  // En el celular se ven de a una, empezando por la del primer juego elegido.
  useEffect(() => {
    if (!isPhone || !ready || view) return;
    const first = games.find(({ id }) => chosen.includes(id))?.category ?? ids[0];
    if (first) look({ category: first });
  });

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
        onPick={touch}
      />

      <section ref={receipt} className={styles.receipt}>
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

      <div ref={panel} className={styles.panel}>
        {picked && isPlayable(picked) ? (
          // En otra pestaña: acá queda el comprobante del pedido.
          <a className={`cz-btn ${styles.play}`} href={playUrl(picked)} target="_blank">
            Jugar a {games.find(({ id }) => id === picked)?.name}
          </a>
        ) : (
          <p className={styles.hint}>
            <span className={styles.pin} /> Juegos elegidos
          </p>
        )}
        {isPhone && island ? (
          <IslandPager
            games={games}
            category={island}
            onChange={(next) => look({ category: next })}
          />
        ) : (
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
        )}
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
