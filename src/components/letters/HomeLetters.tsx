"use client";

import { useEffect } from "react";
import { loadIsland } from "@/components/island/useIslandScene";
import { islands, letters } from "@/lib/homeReady";

type Loader = { hold: () => void; complete: () => void };

/** Las letras "B&R" de la portada en 3D, sobre el markup legado de la home. */
export function HomeLetters() {
  useEffect(() => {
    // Todo se arma de a uno detrás de la pantalla de carga: después, al scrollear, no
    // queda trabajo pesado. Sin 3D la página funciona igual.
    const loader = (window as { __loader?: Loader }).__loader;
    const load = async () => {
      // Se descarga todo junto. Con todo acá, la pantalla de carga espera a que se arme.
      const code = import("./letters");
      const hasIsland = document.querySelector(".games-stage[data-island]");
      Promise.all([code, hasIsland && loadIsland()]).then(() => loader?.hold(), () => {});
      await code
        .then(({ startLetters }) => startLetters())
        .catch((error) => console.error("[letras 3D]", error));
      letters.done();
      await islands.settled;
      loader?.complete();
    };
    load();
  }, []);
  return null;
}
