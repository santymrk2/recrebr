import { buildConsultaLink } from "@/lib/whatsapp";
import type { Game, GamePhoto } from "@/components/games.data";
import { escapeHtml } from "@/lib/html";
import { isInstagramUrl } from "@/lib/instagram";
import { slugify } from "@/lib/slug";

const tones: Record<string, string> = {
  orange: "#ff7a00",
  blue: "#00b4d8",
  yellow: "#ffca05",
  pink: "#ff5095",
  green: "#32a875",
  purple: "#7652b7",
  red: "#f24e3f",
  aqua: "#00b7ac",
};

const instagramIcon =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1"/></svg>';

type GameView = { game: Game; dialogId: string; style: string; number: string };

function renderPhoto(photo: GamePhoto) {
  // width/height reservan el espacio antes de que cargue (sin saltos de
  // layout); el tamaño real lo manda el CSS con object-fit.
  return `<img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt)}" width="1200" height="800" loading="lazy" decoding="async">`;
}

function renderCard({ game, dialogId, style, number }: GameView) {
  const photo = game.photo ? renderPhoto(game.photo) : "";
  return `<a class="game-card game-card-link reveal" style="${style}" href="#${dialogId}" aria-haspopup="dialog"><div class="game-photo${photo ? " has-photo" : ""}">${photo}<span class="game-photo-index" aria-hidden="true">${number}</span></div><div class="game-body"><h3>${escapeHtml(game.name)}</h3><p>${escapeHtml(game.tagline)}</p><div class="game-foot"><span class="game-detail">${escapeHtml(game.detail)}</span><span class="game-more">Ver más</span></div></div></a>`;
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
      ? `<a class="game-ig" href="${escapeHtml(game.instagramUrl)}" target="_blank" rel="noopener">${instagramIcon}Miralo en acción</a>`
      : "";
  return `<dialog class="game-dialog" id="${dialogId}" style="${style}" aria-labelledby="${dialogId}-titulo"><button class="game-dialog-close" type="button" data-dialog-close aria-label="Cerrar">×</button>${renderGallery(view)}<div class="game-dialog-body"><h3 class="display" id="${dialogId}-titulo">${escapeHtml(game.name)}</h3><p class="game-dialog-tagline">${escapeHtml(game.tagline)}</p><span class="game-detail">${escapeHtml(game.detail)}</span>${description}<div class="game-dialog-actions"><a class="btn-wsp" href="${escapeHtml(buildConsultaLink(game.name))}" target="_blank" rel="noopener">Consultar por WhatsApp</a>${instagram}</div></div></dialog>`;
}

// Las tarjetas y sus fichas se inyectan como HTML dentro del markup legado (que
// ya es un string), así vienen en el HTML inicial que lee Google. Cada tarjeta
// es un link a #juego-<id>; public/legacy/scripts/games.js abre esa ficha.
export function renderGamesMarkup(games: Game[]) {
  const views = games.map((game, index): GameView => ({
    game,
    dialogId: `juego-${slugify(game.id ?? game.name)}`,
    style: `--tone:${tones[game.tone] ?? "#ff7a00"};--tilt:${(index % 3) - 1}deg`,
    number: String(index + 1).padStart(2, "0"),
  }));
  return views.map(renderCard).join("") + views.map(renderDialog).join("");
}
