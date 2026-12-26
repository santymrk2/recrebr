import { adminPath } from "@/lib/adminPath.server";
import { requireAdmin } from "@/lib/auth";
import { site } from "@/lib/site";
import { countByStatus } from "@/lib/quotes/store";
import { LogoutButton } from "./LogoutButton";
import { PanelNav } from "./PanelNav";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  requireAdmin();
  const counts = await countByStatus();
  return (
    <>
      <header className="adm-top">
        <a className="adm-brand" href={adminPath()}>B&amp;R</a>
        <PanelNav newQuotes={counts.nuevo ?? 0} />
        <div className="adm-top-end">
          <a href={site.url} target="_blank" rel="noreferrer">Ver el sitio</a>
          <LogoutButton />
        </div>
      </header>
      <main className="adm-main">{children}</main>
    </>
  );
}
