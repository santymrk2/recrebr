import { TONES, type GameConfig, type Photo } from "@/lib/config/types";
import { escapeHtml } from "@/lib/html";
import { gameUrl } from "@/lib/gamePage";
import { isInstagramUrl } from "@/lib/instagram";
import { isPlayable, playUrl } from "@/lib/playable";

const instagramIcon =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1"/></svg>';

type GameView = { game: GameConfig; dialogId: string; style: string; number: string };

const renderDetail = ({ detail }: GameConfig) =>
  detail ? `<span class="game-detail">${escapeHtml(detail)}</span>` : "";

function renderPhoto(photo: Photo) {
  // width/height reservan el espacio antes de que cargue (sin saltos de
  // layout); el tamaño real lo manda el CSS con object-fit.
  return `<img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt)}" width="1200" height="800" loading="lazy" decoding="async">`;
}

function renderCard({ game, dialogId, style, number }: GameView) {
  const photo = game.photo ? renderPhoto(game.photo) : "";
  return `<a class="game-card game-card-link reveal" style="${style}" href="#${dialogId}" aria-haspopup="dialog"><div class="game-photo${photo ? " has-photo" : ""}">${photo}<span class="game-photo-index" aria-hidden="true">${number}</span></div><div class="game-body"><h3>${escapeHtml(game.name)}</h3><p>${escapeHtml(game.tagline)}</p>${renderDetail(game)}</div></a>`;
}

function renderGallery({ game, number }: GameView) {
  const photos = [...(game.photo ? [game.photo] : []), ...(game.gallery ?? [])];
  if (!photos.length) {
    return `<div class="game-gallery is-empty"><span class="game-photo-index" aria-hidden="true">${number}</span></div>`;
  }
  const slides = photos.map((photo) => `<li>${renderPhoto(photo)}</li>`).join("");
  const several = photos.length > 1;
  const controls = several
    ? `<button class="game-gallery-btn is-prev" type="button" data-gallery-step="-1" aria-label="Foto anterior">‹</button><button class="game-gallery-btn is-next" type="button" data-gallery-step="1" aria-label="Foto siguiente">›</button><span class="game-gallery-count" aria-live="polite">1 / ${photos.length}</span>`
    : "";
  return `<div class="game-gallery"><ul class="game-gallery-track"${several ? ` tabindex="0" aria-label="Fotos de ${escapeHtml(game.name)}"` : ""}>${slides}</ul>${controls}</div>`;
}

function renderDialog(view: GameView) {
  const { game, dialogId, style } = view;
  const description = game.description
    ? `<p class="game-dialog-text">${escapeHtml(game.description)}</p>`
    : "";
  const instagram =
    game.instagramUrl && isInstagramUrl(game.instagramUrl)
      ? `<a class="game-ig" href="${escapeHtml(game.instagramUrl)}" target="_blank" rel="noopener">${instagramIcon}Ver en Instagram</a>`
      : "";
  const play = isPlayable(game.id) ? `<a class="game-play" href="${playUrl(game.id)}">Jugar</a>` : "";
  const more = `<a class="game-more" href="${gameUrl(game.id)}">Ver más<span class="sr-only"> sobre ${escapeHtml(game.name)}</span></a>`;
  return `<dialog class="game-dialog" id="${dialogId}" style="${style}" aria-labelledby="${dialogId}-titulo"><button class="game-dialog-close" type="button" data-dialog-close aria-label="Cerrar">×</button>${renderGallery(view)}<div class="game-dialog-body"><h3 class="display" id="${dialogId}-titulo">${escapeHtml(game.name)}</h3><p class="game-dialog-tagline">${escapeHtml(game.tagline)}</p>${renderDetail(game)}${description}<div class="game-dialog-actions"><a class="game-quote" href="/calculadora">Calculá tu presupuesto</a>${more}${play}${instagram}</div></div></dialog>`;
}

// Las tarjetas y sus fichas se inyectan como HTML dentro del markup legado (que
// ya es un string), así vienen en el HTML inicial que lee Google. Cada tarjeta
// es un link a #juego-<id>; public/legacy/scripts/games.js abre esa ficha.
export function renderGamesMarkup(games: GameConfig[]) {
  const views = games.map((game, index): GameView => ({
    game,
    dialogId: `juego-${game.id}`,
    style: `--tone:${TONES[game.tone]};--tilt:${(index % 3) - 1}deg`,
    number: String(index + 1).padStart(2, "0"),
  }));
  return views.map(renderCard).join("") + views.map(renderDialog).join("");
}
