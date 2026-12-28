import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLink } from "@/components/quote/BrandLink";
import { BackIcon, CategoryIcon } from "@/components/quote/icons";
import { getConfig } from "@/lib/config/store";
import { TONES, type GameConfig } from "@/lib/config/types";
import { pictureOf } from "@/lib/gamePicture";
import { gameUrl, isPublished, PREFETCH_GAMES, relatedGames } from "@/lib/gamePage";
import { formatPrice } from "@/lib/format";
import { reelsOf } from "@/lib/instagram";
import { PHOTO_LOADING } from "@/lib/photoLoading";
import { isPlayable, playUrl } from "@/lib/playable";
import { buildGameJsonLd, site } from "@/lib/site";
import { GamePhotos } from "./GamePhotos";
import { PageTransition } from "./PageTransition";
import { Reels } from "./Reels";
import styles from "./page.module.css";

type Props = { params: { juego: string } };

export async function generateStaticParams() {
  return (await getConfig()).games.filter(isPublished).map(({ id }) => ({ juego: id }));
}

async function findGame(id: string) {
  const { games } = await getConfig();
  const game = games.find((item) => item.id === id && isPublished(item));
  return game ? { game, related: relatedGames(games, game) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findGame(params.juego);
  if (!found) return {};
  const { game } = found;
  // "Alquiler de" no va con lo que no es un juego (animación, combos).
  const title = game.category === "custom" ? `${game.name} en CABA y Zona Norte` : `Alquiler de ${game.name} en CABA y Zona Norte`;
  const description = [game.tagline, game.detail, "Para cumpleaños, colegios, iglesias y empresas en CABA y Zona Norte"]
    .filter(Boolean)
    .map((text) => (/[.!?]$/.test(text) ? text : `${text}.`))
    .join(" ");
  const url = gameUrl(game.id);
  // Definir openGraph acá reemplaza el del layout entero, imagen incluida.
  const images = [game.photo ? { url: game.photo.src, alt: game.photo.alt } : "/opengraph-image"];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: site.name, locale: "es_AR", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

function GamePhoto({ game, eager = false }: { game: GameConfig; eager?: boolean }) {
  const picture = pictureOf(game);
  return (
    <div className={styles.photo} data-photo data-game-photo={eager || undefined} data-model={picture?.isModel} style={{ "--tone": TONES[game.tone] } as React.CSSProperties}>
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture.src} alt={picture.alt} width={1200} height={800} loading={eager ? "eager" : "lazy"} />
      ) : (
        <CategoryIcon id={game.category} size={eager ? 72 : 40} />
      )}
    </div>
  );
}

function Price({ modes }: Pick<GameConfig, "modes">) {
  if (!modes.length) return <p className={styles.price}>Precio a consultar</p>;
  if (modes.length === 1) {
    const [{ pricePerHour, description }] = modes;
    return (
      <>
        <p className={styles.price}>
          {formatPrice(pricePerHour)} <small>por hora</small>
        </p>
        {description && <p className={styles.includes}>{description}</p>}
      </>
    );
  }
  return (
    <>
      <h2 className={styles.subtitle}>Precio por hora</h2>
      <dl className={styles.prices}>
        {modes.map((mode) => (
          <div key={mode.name}>
            <dt>
              {mode.name}
              {mode.description && <small>{mode.description}</small>}
            </dt>
            <dd>{formatPrice(mode.pricePerHour)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export default async function GamePage({ params }: Props) {
  const found = await findGame(params.juego);
  if (!found) notFound();
  const { game, related } = found;
  const reels = reelsOf(game);
  const photos = game.photo && game.gallery?.length ? [game.photo, ...game.gallery] : null;
  const criticalCss = fs.readFileSync(path.join(process.cwd(), "public", "legacy", "critical.css"), "utf-8");
  const jsonLd = JSON.stringify(buildGameJsonLd(game)).replace(/</g, "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      {/* La transición necesita la foto y el nombre en el primer dibujo de la página. */}
      <link rel="expect" href="#detalle" {...{ blocking: "render" }} />
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: PREFETCH_GAMES }} />
      <link rel="stylesheet" href="/legacy/styles.css" />
      <link rel="stylesheet" href="/legacy/calculadora.css" />
      <div className="cz">
        <header className="cz-top">
          <div className="wrap cz-top-row">
            <BrandLink />
          </div>
        </header>
        <main className={`wrap ${styles.main}`}>
          <a className={styles.back} data-all-games href="/#juegos">
            <span className={styles.backIcon}>
              <BackIcon />
            </span>
            Todos los juegos
          </a>
          <div className={styles.game}>
            <div className={styles.media} style={{ "--tone": TONES[game.tone] } as React.CSSProperties}>
              {photos ? <GamePhotos name={game.name} photos={photos} /> : <GamePhoto game={game} eager />}
            </div>
            <div id="detalle" className={styles.info}>
              <script dangerouslySetInnerHTML={{ __html: PHOTO_LOADING }} />
              <h1 className="cz-title display" data-game-title>{game.name}</h1>
              <p className={styles.tagline}>{game.tagline}</p>
              {game.detail && <p className={styles.detail}>{game.detail}</p>}
              <div className={styles.buy}>
                <Price modes={game.modes} />
                <a className="cz-btn" href={game.inCalculator ? `/calculadora?juego=${game.id}` : "/calculadora"}>
                  Calculá tu presupuesto
                </a>
                {isPlayable(game.id) && <a className="cz-btn cz-btn-line" href={playUrl(game.id)}>Jugar</a>}
              </div>
            </div>
          </div>

          {game.description && <p className={styles.description}>{game.description}</p>}

          <div className={styles.rest} data-reels={reels.length}>
            {reels.length > 0 && (
              <section aria-labelledby="videos">
                <h2 id="videos" className={styles.heading}>Videos</h2>
                <Reels name={game.name} urls={reels} />
              </section>
            )}
            {related.length > 0 && (
              <section aria-labelledby="otros">
                <h2 id="otros" className={styles.heading}>Otros juegos</h2>
                <ul className={styles.related} data-related>
                  {related.map((item) => (
                    <li key={item.id}>
                      <a href={gameUrl(item.id)}>
                        <GamePhoto game={item} />
                        <b>{item.name}</b>
                        <span>{item.tagline}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </main>
      </div>
      <PageTransition />
    </>
  );
}
