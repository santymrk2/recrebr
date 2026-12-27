import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { BrandLink } from "@/components/quote/BrandLink";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  const criticalCss = fs.readFileSync(path.join(process.cwd(), "public", "legacy", "critical.css"), "utf-8");
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      <link rel="stylesheet" href="/legacy/styles.css" />
      <link rel="stylesheet" href="/legacy/calculadora.css" />
      <div className="cz">
        <header className="cz-top">
          <div className="wrap cz-top-row">
            <BrandLink />
          </div>
        </header>
        <main className="cz-main">
          <div className="wrap cz-narrow">
            <h1 className="cz-title display">Página no encontrada</h1>
            <a className="cz-btn cz-btn-send" href="/">
              Ir al inicio
            </a>
          </div>
        </main>
      </div>
    </>
  );
}
