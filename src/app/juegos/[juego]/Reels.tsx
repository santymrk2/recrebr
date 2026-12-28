"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

/**
 * Los reels del juego. Instagram no deja pausar sus videos desde afuera: el que tiene que
 * frenar se vuelve a cargar, y queda quieto en la portada. Suena uno a la vez, y el que
 * sale de la pantalla se frena.
 */
export function Reels({ name, urls }: { name: string; urls: string[] }) {
  const list = useRef<HTMLUListElement>(null);
  const [loads, setLoads] = useState(() => urls.map(() => 0));

  useEffect(() => {
    const items = [...list.current!.children];
    let playing = -1;
    let poll: ReturnType<typeof setInterval> | undefined;

    const stop = () => {
      const index = playing;
      playing = -1;
      if (index >= 0) setLoads((all) => all.map((n, i) => (i === index ? n + 1 : n)));
    };
    // Lo que se toca dentro de un iframe no avisa a la página, pero le deja el foco. De un
    // reel a otro no hay ningún aviso: se mira cada tanto mientras el foco siga ahí.
    const check = () => {
      const touched = items.findIndex((item) => item.contains(document.activeElement));
      if (touched < 0) {
        clearInterval(poll);
        poll = undefined;
      } else if (touched !== playing) {
        stop();
        playing = touched;
      }
    };
    const onBlur = () => {
      setTimeout(check);
      poll ??= setInterval(check, 250);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ target, intersectionRatio }) => target === items[playing] && intersectionRatio < 0.3)) stop();
      },
      { threshold: 0.3 },
    );
    items.forEach((item) => observer.observe(item));
    addEventListener("blur", onBlur);
    return () => {
      observer.disconnect();
      clearInterval(poll);
      removeEventListener("blur", onBlur);
    };
  }, []);

  return (
    <ul ref={list} className={styles.reels}>
      {urls.map((url, index) => (
        <li key={url}>
          <iframe
            key={loads[index]}
            src={`${url}embed/`}
            title={`Video ${index + 1} de ${name} en Instagram`}
            loading="lazy"
            allow="encrypted-media; picture-in-picture"
            scrolling="no"
            allowFullScreen
          />
        </li>
      ))}
    </ul>
  );
}
