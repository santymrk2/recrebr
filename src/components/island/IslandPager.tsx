"use client";

import { useSyncExternalStore } from "react";
import type { CategoryId } from "@/lib/config/types";
import { Chevron } from "@/components/quote/icons";
import type { IslandGame } from "./layout";
import { categoriesOf, toneStyle } from "./useIslandScene";
import styles from "./IslandPager.module.css";

/** Mismo corte que `PHONE_WIDTH` en scene.ts y que el CSS de las islas. */
const PHONE = "(max-width: 760px)";

/** En el celular las islas se ven de a una. */
export const useIsPhone = () =>
  useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(PHONE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => matchMedia(PHONE).matches,
    () => false,
  );

/** El que sigue (o el anterior) en la lista; después del último viene el primero. */
export const neighbor = <T,>(list: T[], current: T, step: number) =>
  list[(list.indexOf(current) + step + list.length) % list.length];

type Props = { games: IslandGame[]; category: CategoryId; onChange: (category: CategoryId) => void };

/** Qué isla se está viendo. Con las flechas se pasa a la de al lado y tocando el nombre se elige otra. */
export function IslandPager({ games, category, onChange }: Props) {
  const categories = categoriesOf(games);
  const ids = categories.map(({ id }) => id);
  const several = ids.length > 1;
  return (
    <div className={styles.pager} style={toneStyle(category)}>
      {several && (
        <button type="button" aria-label="Isla anterior" onClick={() => onChange(neighbor(ids, category, -1))}>
          <Chevron to="left" />
        </button>
      )}
      <div className={styles.current}>
        <span className={styles.name} aria-hidden="true">
          {categories.find(({ id }) => id === category)?.name}
          <Chevron to="down" size={16} />
        </span>
        <span className={styles.dots} aria-hidden="true">
          {ids.map((id) => (
            <i key={id} data-current={id === category} />
          ))}
        </span>
        <select aria-label="Categoría" value={category} onChange={(event) => onChange(event.target.value as CategoryId)}>
          {categories.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {several && (
        <button type="button" aria-label="Isla siguiente" onClick={() => onChange(neighbor(ids, category, 1))}>
          <Chevron to="right" />
        </button>
      )}
    </div>
  );
}
