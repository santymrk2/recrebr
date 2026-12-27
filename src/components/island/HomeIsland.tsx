"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { CategoryId } from "@/lib/config/types";
import type { IslandGame } from "./layout";
import { IslandPager, neighbor, useIsPhone } from "./IslandPager";
import type { Frame, IslandView } from "./scene";
import { categoriesOf, IslandLabels, toneStyle, useIslandScene } from "./useIslandScene";
import styles from "./HomeIsland.module.css";

/** Avisa a la pantalla de carga de la home (loader.js) que ya no espere a la isla. */
const settle = () => dispatchEvent(new Event("island:settled"));

/** Pide abrir la ficha de un juego, o cerrar la abierta. La maneja games.js. */
const pick = (game: string | null) => document.dispatchEvent(new CustomEvent("games:pick", { detail: game }));

/** Lo que queda libre debajo de las categorías y, con una ficha abierta, a su lado o arriba de ella. */
function freeSpace(view: IslandView, width: number, height: number): Frame {
  const stage = document.querySelector(".games-stage")!;
  // Los márgenes del CSS: las categorías arriba y, en el celular, el menú abajo.
  const { paddingTop, paddingBottom } = getComputedStyle(stage);
  let top = parseFloat(paddingTop);
  const card = view && "game" in view ? document.getElementById(`juego-${view.game}`) : null;
  let right = width;
  let bottom = height - parseFloat(paddingBottom);
  if (card?.offsetWidth) {
    if (card.offsetLeft > width * 0.25) right = card.offsetLeft;
    else {
      // En el celular la ficha abierta esconde las categorías.
      top = 0;
      bottom = card.offsetTop;
    }
  }
  return { shiftX: (right - width) / 2, shiftY: (top + bottom - height) / 2, width: right, height: bottom - top };
}

/** Las islas de la sección "Juegos" de la home, que viene en el markup legado: una por categoría. */
export function HomeIsland({ games }: { games: IslandGame[] }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // Sin data-island el navegador no tiene 3D y quedan las tarjetas.
    if (document.querySelector(".games-stage[data-island]")) setRoot(document.getElementById("isla-root"));
  }, []);

  const showCards = () => {
    settle();
    pick(null);
    setRoot(null);
    document.querySelector(".games-stage")?.removeAttribute("data-island");
    (window as { ScrollTrigger?: { refresh: () => void } }).ScrollTrigger?.refresh();
  };
  return root && createPortal(<Island root={root} games={games} onUnavailable={showCards} />, root);
}

type IslandProps = { root: HTMLElement; games: IslandGame[]; onUnavailable: () => void };

function Island({ root, games, onUnavailable }: IslandProps) {
  const [visible, setVisible] = useState(false);
  const [selected, setCategory] = useState<CategoryId | null>(null);
  const isPhone = useIsPhone();
  const ids = categoriesOf(games).map(({ id }) => id);
  // En el celular siempre hay una isla elegida: todas juntas se ven muy chicas.
  const category = selected ?? (isPhone ? ids[0] : null);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const show = (next: CategoryId | null) => {
    setCategory(next);
    if (picked) pick(null);
  };
  const { host, percent, labels, scene, ready } = useIslandScene({
    games,
    backdrop: document.getElementById("isla-fondo")!,
    frame: freeSpace,
    // Tocar el cielo vuelve un paso: cierra la ficha o muestra todas las islas.
    onPick: (game) => (game || picked ? pick(game) : show(null)),
    onPickCategory: show,
    onSwipe: (step) => {
      if (picked) {
        const { category: island } = games.find(({ id }) => id === picked)!;
        const mates = games.filter((game) => game.category === island).map(({ id }) => id);
        if (mates.length > 1) pick(neighbor(mates, picked, step));
      } else if (category) show(neighbor(ids, category, step));
    },
    onHover: setHovered,
    onUnavailable,
  });

  useEffect(() => {
    // Antes de su sección se ve de fondo: solo se frena al pasarla.
    const onScreen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: "0px 0px 1000000px 0px",
    });
    // `root` no tiene alto propio: el lugar de la isla lo reserva .games-stage.
    onScreen.observe(root.closest(".games-stage")!);
    return () => onScreen.disconnect();
  }, [root]);

  useEffect(() => {
    const onChange = (event: Event) => setPicked((event as CustomEvent<string | null>).detail);
    document.addEventListener("games:change", onChange);
    // Pudo abrirse una ficha por su link antes de que cargara React.
    setPicked(document.querySelector(".game-dialog[open]")?.id.replace("juego-", "") ?? null);
    return () => document.removeEventListener("games:change", onChange);
  }, []);

  useEffect(() => {
    if (ready) settle();
  }, [ready]);

  useEffect(() => {
    if (ready) scene.current?.setRunning(visible);
  }, [ready, visible, scene]);

  useEffect(() => {
    // Al llegar a la sección, en el celular se van las letras fijadas arriba (ver el CSS).
    const middle = new IntersectionObserver(
      ([entry]) => document.body.classList.toggle("at-islands", entry.isIntersecting),
      { rootMargin: "-40% 0px -60% 0px" },
    );
    middle.observe(root.closest("section")!);
    return () => {
      middle.disconnect();
      document.body.classList.remove("at-islands");
    };
  }, [root]);

  // Al cerrar la ficha se sigue en la isla de ese juego.
  useEffect(() => {
    const island = games.find(({ id }) => id === picked)?.category;
    if (isPhone && island) setCategory(island);
  }, [picked, isPhone, games]);

  const view = useMemo<IslandView>(
    () => (picked ? { game: picked } : category ? { category } : null),
    [picked, category],
  );
  useEffect(() => {
    if (ready) scene.current?.look(view);
  }, [ready, view, scene]);

  return (
    <div className={styles.island}>
      <div
        ref={host}
        className={styles.stage}
        role="img"
        aria-label={`Islas flotantes en 3D con los ${games.length} juegos, una por categoría`}
      />
      {!ready && (
        <div className="loader-pct" role="status">
          <span className="sr-only">Cargando los juegos</span>
          <span aria-hidden="true">
            <span ref={percent}>0</span>%
          </span>
        </div>
      )}
      {isPhone && category ? (
        !picked && (
          <div className={styles.pager}>
            <IslandPager games={games} category={category} onChange={show} />
          </div>
        )
      ) : (
        <div className={styles.chips} role="group" aria-label="Categorías">
          <button type="button" aria-pressed={!category} onClick={() => show(null)}>
            Todos
          </button>
          {categoriesOf(games).map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.tone}
              style={toneStyle(item.id)}
              aria-pressed={category === item.id}
              onClick={() => show(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      <IslandLabels
        games={games}
        elements={labels}
        category={picked ? null : category}
        picked={null}
        hovered={hovered === picked ? null : hovered}
        onPick={pick}
      />
    </div>
  );
}
