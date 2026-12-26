import { requireAdmin } from "@/lib/auth";
import { countByStatus } from "@/lib/quotes/store";
import { logout } from "../actions";
import { PanelNav } from "./PanelNav";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  requireAdmin();
  const counts = await countByStatus();
  return (
    <>
      <header className="adm-top">
        <a className="adm-brand" href="/admin">B&amp;R</a>
        <PanelNav newQuotes={counts.nuevo ?? 0} />
        <div className="adm-top-end">
          <a href="/" target="_blank" rel="noreferrer">Ver el sitio</a>
          <form action={logout}><button className="adm-link">Salir</button></form>
        </div>
      </header>
      <main className="adm-main">{children}</main>
    </>
  );
}
