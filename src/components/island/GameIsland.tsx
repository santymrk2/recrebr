"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_TONES, TONES, type CategoryId } from "@/lib/config/types";
import type { IslandGame } from "./layout";
import type { IslandScene, IslandView } from "./scene";
import styles from "./GameIsland.module.css";

/** El 3D pesa: se descarga aparte, y antes de que haga falta. */
export const loadIsland = () => import("./scene");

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

/** Mínimo en pantalla del loader, para que no sea un parpadeo. */
const MIN_LOADER_MS = 1300;

export function GameIsland({ games, chosen, number, phone, onRestart, onUnavailable }: Props) {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<IslandView>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const scene = useRef<IslandScene | null>(null);

  const categories = useMemo(
    () => CATEGORIES.filter((category) => games.some((game) => game.category === category.id)),
    [games],
  );

  const look = (next: IslandView) => {
    setView(next);
    scene.current?.look(next);
  };

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    let real = 0;
    let shown = 0;
    let built: IslandScene | null = null;
    const startedAt = performance.now();

    // El número persigue al avance real, sin saltos.
    const tick = (now: number) => {
      const allowed = Math.min((now - startedAt) / MIN_LOADER_MS, 1);
      const goal = Math.min(real, allowed);
      shown = goal === 1 && shown > 0.985 ? 1 : shown + (goal - shown) * 0.16;
      if (percent.current) percent.current.textContent = String(Math.round(shown * 100));
      if (shown === 1 && built) {
        built.start();
        setReady(true);
      } else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const fail = (error?: unknown) => {
      if (cancelled) return;
      if (error) console.warn("isla 3D:", error);
      onUnavailable();
    };

    loadIsland()
      .then(({ createIslandScene }) => {
        if (cancelled || !host.current) return null;
        return createIslandScene({
          host: host.current,
          games,
          chosen,
          reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onProgress: (progress) => {
            // Lo que falta hasta 1 es la descarga, que ya pasó.
            real = 0.15 + progress * 0.85;
          },
          onPick: (game) => look(game ? { game } : null),
          onHover: setHovered,
          onLost: () => fail(),
        });
      })
      .then((result) => {
        if (!result) return;
        if (cancelled) return result.dispose();
        built = result;
        result.setLabels(labels.current);
        scene.current = result;
      })
      .catch(fail);

    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      document.documentElement.style.overflow = overflow;
      scene.current = null;
      built?.dispose();
    };
    // La isla se arma una sola vez, con el pedido que se acaba de mandar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        aria-label={`Isla flotante en 3D con los ${games.length} juegos, agrupados por color según su categoría`}
      />

      <div className={styles.labels}>
        {games.map((game) => (
          <button
            key={game.id}
            type="button"
            ref={(element) => {
              if (element) labels.current.set(game.id, element);
              else labels.current.delete(game.id);
            }}
            className={styles.label}
            data-show={picked === game.id || hovered === game.id || category === game.category}
            data-picked={picked === game.id}
            // Con solo pasar el mouse por el juego el nombre no se puede tocar:
            // taparía al juego y titilaría.
            data-clickable={category === game.category}
            style={toneStyle(game.category)}
            onClick={() => look({ game: game.id })}
          >
            {game.name}
          </button>
        ))}
      </div>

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
        <div className={styles.chips} role="group" aria-label="Ver una categoría en la isla">
          <button type="button" className="cz-chip" aria-pressed={!view} onClick={() => look(null)}>
            Toda la isla
          </button>
          {categories.map((item) => (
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

function toneStyle(category: CategoryId) {
  return { "--tone": TONES[CATEGORY_TONES[category]] } as React.CSSProperties;
}
