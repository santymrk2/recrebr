"use client";

import { useEffect } from "react";
import { islands, letters } from "@/lib/homeReady";

type Loader = { complete: () => void };

/** Las letras "B&R" de la portada y los íconos en 3D, sobre el markup legado de la home. */
export function HomeLetters() {
  useEffect(() => {
    // Todo se arma de a uno detrás de la pantalla de carga: después, al scrollear, no
    // queda trabajo pesado. Sin 3D la página funciona igual.
    const load = async () => {
      await import("./letters")
        .then(({ startLetters }) => startLetters())
        .catch((error) => console.error("[letras 3D]", error));
      letters.done();
      await islands.settled;
      await import("./icons")
        .then(({ startIcons }) => startIcons())
        .catch((error) => console.warn("icon3d:", error));
      (window as { __loader?: Loader }).__loader?.complete();
    };
    load();
  }, []);
  return null;
}
