"use client";

import { useEffect, useRef } from "react";
import { startRefraction } from "./refraction";
import styles from "./GlassSides.module.css";

/** Los laterales de la pantalla como el canto curvo de un vidrio transparente (refraction.ts). */
export function GlassSides() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => startRefraction(root.current!), []);
  return <div ref={root} className={styles.sides} aria-hidden="true" />;
}
