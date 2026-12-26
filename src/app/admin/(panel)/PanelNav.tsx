"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "Resumen"],
  ["/admin/presupuestos", "Presupuestos"],
  ["/admin/juegos", "Juegos"],
  ["/admin/precios", "Precios"],
  ["/admin/traslado", "Traslado"],
] as const;

export function PanelNav({ newQuotes }: { newQuotes: number }) {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Panel">
      {LINKS.map(([href, name]) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            {name}
            {href === "/admin/presupuestos" && newQuotes > 0 && (
              <b className="adm-count" aria-label={`${newQuotes} sin atender`}>{newQuotes}</b>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
