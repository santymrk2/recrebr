"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayableId } from "@/lib/playable";
import { trackGame } from "@/lib/trackGame";
import type { Action, CreateGame, PlayableGame } from "./stage";
import styles from "./PlayScreen.module.css";

type PadButton = { action: Action; label: React.ReactNode; name?: string };

type Setup = {
  load: () => Promise<CreateGame>;
  /** Cómo se juega, con el dedo y con teclado o mouse. */
  touch: string;
  keys: string;
  /** Un botón por cada forma de empezar. */
  starts: string[];
  /** Tiene mira propia: se esconde el cursor. */
  aim?: boolean;
  /** Qué hace la barra espaciadora. */
  space: Action;
  /** Botones del celular, a la izquierda y a la derecha. */
  pad?: [PadButton[], PadButton[]];
  /** La escena ocupa todo el alto: con el celular acostado el puntaje va a un costado. */
  tall?: boolean;
};

/** Dibujada y no escrita: el iPhone cambia los caracteres ◀ y ▶ por emojis. */
const Arrow = ({ turn }: { turn: number }) => (
  <svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" style={{ transform: `rotate(${turn}deg)` }} aria-hidden="true">
    <path d="M8 5l11 7-11 7z" />
  </svg>
);

const SIDES: PadButton[] = [
  { action: "left", label: <Arrow turn={180} />, name: "Izquierda" },
  { action: "right", label: <Arrow turn={0} />, name: "Derecha" },
];

const SETUPS: Record<PlayableId, Setup> = {
  "dinos-inflables": {
    load: () => import("./dino").then((module) => module.createDino),
    touch: "Tocá la pantalla para saltar los obstáculos.",
    keys: "Saltá los obstáculos con la barra espaciadora o un clic.",
    starts: ["Jugar"],
    space: "jump",
  },
  "laser-shot": {
    load: () => import("./laser").then((module) => module.createLaser),
    touch: "Tocá los blancos antes de que se escondan. El centro vale más. Tenés 30 segundos.",
    keys: "Apuntá con el mouse y hacé clic en los blancos antes de que se escondan. El centro vale más. Tenés 30 segundos.",
    starts: ["Jugar"],
    space: "jump",
    aim: true,
  },
  hyperfutbol: {
    load: () => import("./heads").then((module) => module.createHeads),
    touch: "Hacé más goles que tu rival en 60 segundos.",
    keys: "Movete y saltá con las flechas y pateá con la barra espaciadora. Hacé más goles que tu rival en 60 segundos.",
    starts: ["Jugar con Rulo", "Jugar con Belu"],
    space: "kick",
    pad: [SIDES, [{ action: "kick", label: "Patear" }, { action: "jump", label: "Saltar" }]],
  },
  sumo: {
    load: () => import("./sumo").then((module) => module.createSumo),
    touch: "Tocá la pantalla lo más rápido que puedas para sacar a tu rival del círculo. Cada rival empuja más fuerte.",
    keys: "Hacé clic o apretá la barra espaciadora lo más rápido que puedas para sacar a tu rival del círculo. Cada rival empuja más fuerte.",
    starts: ["Jugar"],
    space: "jump",
  },
  "jenga-xl": {
    load: () => import("./blocks").then((module) => module.createBlocks),
    touch: "Acomodá las piezas que caen. Cada fila completa desaparece.",
    keys: "Acomodá las piezas que caen con las flechas: arriba las gira y abajo las baja. La barra espaciadora las suelta. Cada fila completa desaparece.",
    starts: ["Jugar"],
    space: "drop",
    pad: [SIDES, [{ action: "jump", label: "Girar" }, { action: "down", label: "Bajar" }]],
    tall: true,
  },
  "burbu-futbol": {
    load: () => import("./bubble").then((module) => module.createBubble),
    touch: "Deslizá el dedo a los costados para cambiar de carril y hacia arriba para saltar. Cada pelota suma 10 puntos.",
    keys: "Cambiá de carril con las flechas y saltá con la barra espaciadora. Cada pelota suma 10 puntos.",
    starts: ["Jugar"],
    space: "jump",
  },
};

const KEYS: Record<string, Action> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  ArrowDown: "down",
  KeyS: "down",
};

/** Un toque de más al perder no tiene que empezar otra partida sin ver el resultado. */
const RESTART_DELAY = 600;

const recordKey = (id: PlayableId) => `jugar:${id}`;
/** Guarda el puntaje si es el mejor y devuelve el récord. Sin storage (modo privado) no hay récord. */
function saveRecord(id: PlayableId, points: number) {
  try {
    const best = Math.max(points, Number(localStorage.getItem(recordKey(id))) || 0);
    localStorage.setItem(recordKey(id), String(best));
    return best;
  } catch {
    return null;
  }
}

type Phase = "loading" | "ready" | "playing" | "over" | "unavailable";
type Result = { title: string; score: string; record: string | null };

type Props = { id: PlayableId; name: string; exitTo: string };

export function PlayScreen({ id, name, exitTo }: Props) {
  const setup = SETUPS[id];
  const screen = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<PlayableGame | null>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [hud, setHud] = useState<{ score: string; time?: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [canRestart, setCanRestart] = useState(true);
  const playing = phase === "playing";

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};
    Promise.all([import("./stage"), setup.load()])
      .then(async ([{ createStage }, create]) => {
        if (cancelled) return;
        const stage = createStage(host.current!);
        dispose = stage.dispose;
        const next = create(stage, {
          onHud: setHud,
          onOver: ({ title, score, record }) => {
            const best = record && saveRecord(id, record.points);
            setResult({ title, score, record: !best ? null : best === record.points ? "Es tu récord" : `Tu récord: ${record.label(best)}` });
            setCanRestart(false);
            setPhase("over");
          },
        });
        game.current = next;
        await stage.run(next, () => setPhase("unavailable"));
        if (!cancelled) setPhase("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn("juego 3D:", error);
        setPhase("unavailable");
      });
    return () => {
      cancelled = true;
      game.current = null;
      dispose();
    };
  }, [id, setup]);

  useEffect(() => {
    if (phase !== "over") return;
    const timer = setTimeout(() => setCanRestart(true), RESTART_DELAY);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if ((phase === "ready" || phase === "over") && canRestart) firstButton.current?.focus({ preventScroll: true });
  }, [phase, canRestart]);

  useEffect(() => {
    if (!playing) return;
    const actionOf = ({ code }: KeyboardEvent): Action | undefined =>
      code === "Space" ? setup.space : KEYS[code];
    const onKey = (event: KeyboardEvent) => {
      const action = actionOf(event);
      if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) game.current?.input?.(action, event.type === "keydown");
    };
    // Al cambiar de ventana no llega el keyup: nadie se queda corriendo solo.
    const releaseAll = () => (["left", "right", "down", "jump", "kick", "drop"] as const).forEach((action) => game.current?.input?.(action, false));
    addEventListener("keydown", onKey);
    addEventListener("keyup", onKey);
    addEventListener("blur", releaseAll);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("keyup", onKey);
      removeEventListener("blur", releaseAll);
      releaseAll();
    };
  }, [playing, setup]);

  useEffect(() => {
    const visible = window.visualViewport;
    if (!visible) return;
    const measure = () => screen.current?.style.setProperty("--visible", `${visible.height}px`);
    measure();
    visible.addEventListener("resize", measure);
    return () => visible.removeEventListener("resize", measure);
  }, []);

  const start = (choice: number) => {
    trackGame("partida", id);
    setResult(null);
    setPhase("playing");
    game.current?.start(choice);
  };

  const exit = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!document.referrer.startsWith(location.origin)) return; // entró por el link: va a la home
    if (history.length > 1) {
      event.preventDefault();
      history.back();
    } else window.close(); // abierto desde la calculadora, en otra pestaña
  };

  const hold = (action: Action) => ({
    type: "button" as const,
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.down = "";
      game.current?.input?.(action, true);
    },
    // Llega siempre: al levantar el dedo y también si el sistema corta el toque.
    onLostPointerCapture: (event: React.PointerEvent<HTMLElement>) => {
      delete event.currentTarget.dataset.down;
      game.current?.input?.(action, false);
    },
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  });

  return (
    <main ref={screen} className={`cz ${styles.screen}`} data-phase={phase} data-ready={phase !== "loading"} data-aim={setup.aim} data-tall={setup.tall}>
      <div ref={host} className={styles.stage} role="img" aria-label={`${name} en 3D`} />

      <div className={styles.top}>
        <a className={styles.exit} href={exitTo} onClick={exit} aria-label="Volver">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </a>
        {playing && hud && (
          <div className={styles.hud}>
            <span>{hud.score}</span>
            {hud.time && <span className={styles.time}>{hud.time}</span>}
          </div>
        )}
      </div>

      {phase === "unavailable" ? (
        <div className={styles.panel} role="alert">
          <h1 className="display">{name}</h1>
          <p>Este navegador no puede mostrar juegos en 3D.</p>
        </div>
      ) : (
        !playing && (
          <div className={styles.panel}>
            <h1 className="display">{result?.title ?? name}</h1>
            {result ? (
              <div role="status">
                <p className={styles.result}>{result.score}</p>
                {result.record && <p>{result.record}</p>}
              </div>
            ) : (
              <p>
                <span className={styles.touch}>{setup.touch}</span>
                <span className={styles.keys}>{setup.keys}</span>
              </p>
            )}
            <div className={styles.actions}>
              {setup.starts.map((label, i) => (
                <button
                  key={label}
                  ref={i ? undefined : firstButton}
                  type="button"
                  className="cz-btn"
                  disabled={phase === "loading" || !canRestart}
                  onClick={() => start(i)}
                >
                  {phase === "loading" ? "Cargando…" : result && setup.starts.length === 1 ? "Jugar de nuevo" : label}
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {setup.pad && playing && (
        <div className={styles.pad}>
          {setup.pad.map((buttons, side) => (
            <div key={side}>
              {buttons.map(({ action, label, name: ariaLabel }) => (
                <button key={action} {...hold(action)} aria-label={ariaLabel}>{label}</button>
              ))}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
