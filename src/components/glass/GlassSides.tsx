"use client";

import { useEffect, useRef } from "react";
import { startHeroWord } from "./heroWord";
import { canRefract, startRefraction } from "./refraction";
import styles from "./GlassSides.module.css";

/**
 * Los laterales de la pantalla como el canto curvo de un vidrio transparente. En Chromium
 * deforma toda la página; en los demás, la palabra de la portada.
 */
export function GlassSides() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => (canRefract() ? startRefraction(root.current!) : startHeroWord()), []);
  return <div ref={root} className={styles.sides} aria-hidden="true" />;
}
