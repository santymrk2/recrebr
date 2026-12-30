"use client";

import { useEffect, useRef } from "react";
import { startRefraction } from "./refraction";
import { startRim } from "./rim";
import styles from "./WaterEdge.module.css";

/**
 * Agua en los bordes de la pantalla: una película de colores que ondula (rim.ts) y, donde
 * el navegador lo permite, lo que pasa por debajo se deforma (refraction.ts).
 */
export function WaterEdge() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const refraction = startRefraction(root.current!);
    const stopRim = startRim(canvas.current!, refraction.move);
    return () => {
      stopRim();
      refraction.stop();
    };
  }, []);

  return (
    <div ref={root} className={styles.edge} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
