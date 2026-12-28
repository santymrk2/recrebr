"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAdminPath } from "../AdminBase";

const LINKS = [
  ["", "Inicio"],
  ["/presupuestos", "Presupuestos"],
  ["/juegos", "Juegos"],
  ["/resenas", "Reseñas"],
  ["/precios", "Precios"],
  ["/traslado", "Traslado"],
] as const;

export function PanelNav({ newQuotes }: { newQuotes: number }) {
  const current = usePathname();
  const adminPath = useAdminPath();
  // En el celular no entran todas: que la actual siempre quede a la vista.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (active) nav.current!.scrollLeft = active.offsetLeft - (nav.current!.clientWidth - active.offsetWidth) / 2;
  }, [current]);
  return (
    <nav ref={nav} className="adm-nav" aria-label="Panel">
      {LINKS.map(([path, name]) => {
        const href = adminPath(path);
        const active = path ? current.startsWith(href) : current === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            {name}
            {path === "/presupuestos" && newQuotes > 0 && (
              <b className="adm-count" aria-label={`${newQuotes} sin atender`}>{newQuotes}</b>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
