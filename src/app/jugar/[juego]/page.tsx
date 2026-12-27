import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlayScreen } from "@/components/play/PlayScreen";
import { getConfig } from "@/lib/config/store";
import { isPlayable, PLAYABLE, playUrl } from "@/lib/playable";

type Props = { params: { juego: string } };

export const generateStaticParams = () => PLAYABLE.map((juego) => ({ juego }));

/** El juego, si se puede jugar y sigue publicado en el panel. */
async function findGame(id: string) {
  if (!isPlayable(id)) return null;
  const game = (await getConfig()).games.find((item) => item.id === id && (item.inCatalog || item.inCalculator));
  return game ? { id, name: game.name, inCatalog: game.inCatalog } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await findGame(params.juego);
  if (!game) return {};
  return { title: `Jugar a ${game.name}`, alternates: { canonical: playUrl(game.id) } };
}

export default async function PlayPage({ params }: Props) {
  const game = await findGame(params.juego);
  if (!game) notFound();
  const criticalCss = fs.readFileSync(path.join(process.cwd(), "public", "legacy", "critical.css"), "utf-8");
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      <link rel="stylesheet" href="/legacy/styles.css" />
      <link rel="stylesheet" href="/legacy/calculadora.css" />
      <PlayScreen id={game.id} name={game.name} exitTo={game.inCatalog ? `/#juego-${game.id}` : "/"} />
    </>
  );
}
