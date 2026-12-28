"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { CATEGORIES, CATEGORY_TONES, TONES, type CategoryId } from "@/lib/config/types";
import type { IslandGame } from "./layout";
import type { Frame, IslandScene, IslandView } from "./scene";
import styles from "./IslandLabels.module.css";

/** El 3D pesa: se descarga aparte, y antes de que haga falta. */
export const loadIsland = () => import("./scene");

/** Mínimo en pantalla del loader, para que no sea un parpadeo. */
const MIN_LOADER_MS = 1300;

type Options = {
  games: IslandGame[];
  chosen?: string[];
  /** La capa detrás de la página donde arranca la isla (ver `scene.ts`). */
  backdrop?: HTMLElement;
  frame: (view: IslandView, width: number, height: number) => Frame;
  onPick: (gameId: string | null) => void;
  onPickCategory: (category: CategoryId) => void;
  onSwipe: (step: 1 | -1) => void;
  onHover: (gameId: string | null) => void;
  /** El navegador no puede mostrar 3D. */
  onUnavailable: () => void;
};

/** Descarga y arma la isla una sola vez, y lleva el porcentaje del loader. */
export function useIslandScene(options: Options) {
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const scene = useRef<IslandScene | null>(null);
  // La escena se arma una vez, pero siempre llama a la última versión de cada función.
  const latest = useRef(options);
  latest.current = options;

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
      // En la home se arma de fondo mientras se lee la portada: ni bien está, se muestra.
      if (latest.current.backdrop && built) shown = 1;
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
      latest.current.onUnavailable();
    };

    loadIsland()
      .then(({ createIslandScene }) => {
        if (cancelled || !host.current) return null;
        const { games, chosen, backdrop } = latest.current;
        return createIslandScene({
          host: host.current,
          games,
          chosen,
          backdrop,
          reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          frame: (...args) => latest.current.frame(...args),
          onProgress: (progress) => {
            // Lo que falta hasta 1 es la descarga, que ya pasó.
            real = 0.15 + progress * 0.85;
          },
          onPick: (game) => latest.current.onPick(game),
          onPickCategory: (category) => latest.current.onPickCategory(category),
          onSwipe: (step) => latest.current.onSwipe(step),
          onHover: (game) => latest.current.onHover(game),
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

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      scene.current = null;
      built?.dispose();
    };
  }, []);

  return { host, percent, labels, scene, ready };
}

export const categoriesOf = (games: IslandGame[]) =>
  CATEGORIES.filter((category) => games.some((game) => game.category === category.id));

export function toneStyle(category: CategoryId) {
  return { "--tone": TONES[CATEGORY_TONES[category]] } as React.CSSProperties;
}

type LabelsProps = {
  games: IslandGame[];
  elements: RefObject<Map<string, HTMLElement>>;
  category: CategoryId | null;
  picked: string | null;
  hovered: string | null;
  onPick: (gameId: string) => void;
};

/** Los nombres que siguen a cada juego en pantalla. */
export function IslandLabels({ games, elements, category, picked, hovered, onPick }: LabelsProps) {
  return (
    <div className={styles.labels}>
      {games.map((game) => (
        <button
          key={game.id}
          type="button"
          ref={(element) => {
            if (element) elements.current?.set(game.id, element);
            else elements.current?.delete(game.id);
          }}
          className={styles.label}
          data-show={picked === game.id || hovered === game.id || category === game.category}
          data-picked={picked === game.id}
          // Con solo pasar el mouse por el juego el nombre no se puede tocar:
          // taparía al juego y titilaría.
          data-clickable={category === game.category}
          style={toneStyle(game.category)}
          onClick={() => onPick(game.id)}
        >
          {game.name}
        </button>
      ))}
    </div>
  );
}
