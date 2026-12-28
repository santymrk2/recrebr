"use client";

import { useEffect } from "react";
import { gameUrl } from "@/lib/gamePage";

/**
 * Al abrir la primera ficha baja los estilos de la página de un juego: sin ellos ya guardados,
 * el navegador se saltea la transición de "Ver más". Todos los juegos usan los mismos.
 */
export function GamePagePrefetch() {
  useEffect(() => {
    let done = false;
    const onChange = async ({ detail: game }: CustomEvent<string | null>) => {
      if (!game || done) return;
      done = true;
      try {
        const html = await (await fetch(gameUrl(game))).text();
        const page = new DOMParser().parseFromString(html, "text/html");
        for (const { href } of page.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]')) {
          document.head.append(Object.assign(document.createElement("link"), { rel: "prefetch", as: "style", href }));
        }
      } catch {
        done = false; // sin conexión: se prueba con la próxima ficha
      }
    };
    const listener = onChange as unknown as EventListener;
    document.addEventListener("games:change", listener);
    return () => document.removeEventListener("games:change", listener);
  }, []);
  return null;
}
