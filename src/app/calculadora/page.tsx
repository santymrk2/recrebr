import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Calculadora } from "@/components/quote/Calculadora";
import { CalculadoraClosed } from "@/components/quote/CalculadoraClosed";
import { getConfig } from "@/lib/config/store";
import { site } from "@/lib/site";
import { hasOrigin } from "@/lib/travel";

const title = "Calculadora de precios de juegos para eventos";
const description =
  "Elegí los juegos, la duración y los datos de tu evento, y mirá el presupuesto estimado al instante. Pedilo online y te confirmamos la disponibilidad.";

// Definir openGraph acá reemplaza el del layout entero, imagen incluida.
const images = ["/opengraph-image"];

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/calculadora" },
  openGraph: {
    title,
    description,
    url: "/calculadora",
    siteName: site.name,
    locale: "es_AR",
    type: "website",
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default async function CalculadoraPage() {
  // Igual que en la home: el CSS crítico va inlineado para que las variables
  // y la tipografía estén en el primer paint.
  const criticalCss = fs.readFileSync(path.join(process.cwd(), "public", "legacy", "critical.css"), "utf-8");
  const { games, pricing, travel } = await getConfig();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      <link rel="stylesheet" href="/legacy/styles.css" />
      <link rel="stylesheet" href="/legacy/calculadora.css" />
      {hasOrigin(travel) ? (
        <Calculadora
          games={games.filter((game) => game.inCalculator)}
          islandGames={games.filter((game) => game.inCalculator || game.inCatalog)}
          pricing={pricing}
        />
      ) : (
        <CalculadoraClosed />
      )}
    </>
  );
}
