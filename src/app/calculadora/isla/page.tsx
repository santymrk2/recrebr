import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getConfig } from "@/lib/config/store";
import { IslandDemo } from "./IslandDemo";

export const metadata: Metadata = { title: "Isla de juegos (prueba)", robots: { index: false } };

/** Abre la isla 3D sin mandar un pedido. Solo en local y en los previews: en el sitio real da 404. */
export default async function IslandPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  const criticalCss = fs.readFileSync(path.join(process.cwd(), "public", "legacy", "critical.css"), "utf-8");
  const { games } = await getConfig();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      <link rel="stylesheet" href="/legacy/styles.css" />
      <link rel="stylesheet" href="/legacy/calculadora.css" />
      <IslandDemo games={games.filter((game) => game.inCalculator || game.inCatalog)} />
    </>
  );
}
