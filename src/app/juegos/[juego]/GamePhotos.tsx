"use client";

import { useRef, useState } from "react";
import type { Photo } from "@/lib/config/types";
import styles from "./page.module.css";

/** Todas las fotos del juego: se deslizan, y con las miniaturas se va directo a una. */
export function GamePhotos({ name, photos }: { name: string; photos: Photo[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const show = (index: number) => {
    const { clientWidth } = track.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.current!.scrollTo({ left: index * clientWidth, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <>
      <ul
        ref={track}
        className={styles.track}
        data-game-photo
        tabIndex={0}
        aria-label={`Fotos de ${name}`}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => setCurrent(Math.round(scrollLeft / clientWidth))}
      >
        {photos.map((photo, index) => (
          <li key={photo.src} data-photo>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.src} alt={photo.alt} width={1200} height={800} loading={index ? "lazy" : "eager"} />
          </li>
        ))}
      </ul>
      <ul className={styles.thumbs}>
        {photos.map((photo, index) => (
          <li key={photo.src}>
            <button
              type="button"
              aria-label={`Ver foto ${index + 1} de ${photos.length}`}
              aria-current={index === current}
              onClick={() => show(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" width={1200} height={800} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
