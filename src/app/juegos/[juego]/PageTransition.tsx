"use client";

import { useEffect } from "react";

type SwapEvent = Event & {
  activation?: { entry?: { url: string | null } };
  viewTransition?: { finished: Promise<void> } | null;
};

const PHOTO = "juego-foto";

/**
 * Lo que la transición entre páginas (transition.css) no puede hacer solo con CSS: que al
 * pasar a otro juego viaje la foto tocada, y volver al mapa tal como estaba.
 */
export function PageTransition() {
  useEffect(() => {
    const main = document.querySelector<HTMLElement>("[data-game-photo]");
    let card: HTMLElement | null = null;

    const onSwap = (event: Event) => {
      const { activation, viewTransition } = event as SwapEvent;
      const url = activation?.entry?.url;
      if (!viewTransition || !url || !main) return;
      const link = [...document.querySelectorAll<HTMLAnchorElement>("[data-related] a")].find(({ href }) => href === url);
      card = link?.querySelector<HTMLElement>("div") ?? null;
      if (!card) return;
      main.style.viewTransitionName = "none";
      card.style.viewTransitionName = PHOTO;
    };
    // Al volver, la página sigue como quedó: la foto vuelve a su tarjeta y recién ahí se limpia.
    const onReveal = (event: Event) => {
      const clean = () => {
        main?.style.removeProperty("view-transition-name");
        card?.style.removeProperty("view-transition-name");
        card = null;
      };
      const { viewTransition } = event as SwapEvent;
      if (viewTransition) viewTransition.finished.then(clean, clean);
      else clean();
    };
    // Si se llegó desde el mapa, se vuelve a él sin cargarlo de nuevo.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest("[data-all-games]");
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || history.length < 2) return;
      const from = document.referrer && new URL(document.referrer);
      if (!from || from.origin !== location.origin || from.pathname !== "/") return;
      event.preventDefault();
      history.back();
    };

    addEventListener("pageswap", onSwap);
    addEventListener("pagereveal", onReveal);
    document.addEventListener("click", onClick);
    return () => {
      removeEventListener("pageswap", onSwap);
      removeEventListener("pagereveal", onReveal);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
