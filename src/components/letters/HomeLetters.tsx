"use client";

import { useEffect } from "react";

type Loader = { complete: () => Promise<void>; hide: () => void };

let settle = () => {};
/** Se cumple cuando las letras de la portada ya se ven, o no van a estar. */
export const lettersSettled = new Promise<void>((resolve) => (settle = resolve));

/** Las letras "B&R" de la portada y los íconos en 3D, sobre el markup legado de la home. */
export function HomeLetters() {
  useEffect(() => {
    const loader = (window as { __loader?: Loader }).__loader;
    import("./letters")
      .then(({ startLetters }) => {
        startLetters();
        return loader?.complete();
      })
      .catch((error) => {
        // Sin 3D la página funciona igual, solo que sin las letras.
        console.error("[letras 3D]", error);
        loader?.hide();
      })
      .finally(settle);

    // Los íconos están más abajo: se cargan al acercarse.
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        import("./icons").then(({ startIcons }) => startIcons()).catch((error) => console.warn("icon3d:", error));
      },
      { rootMargin: "100% 0px" },
    );
    document.querySelectorAll(".icon3d[data-icon], .section-bg[data-bg-icon]").forEach((slot) => near.observe(slot));
    return () => near.disconnect();
  }, []);
  return null;
}
