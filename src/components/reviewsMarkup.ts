import type { Review } from "@/lib/config/types";
import { escapeHtml } from "@/lib/html";

/** Con menos no se llena el ancho: quedan quietas, sin repetirse. */
const MIN_TO_MOVE = 4;
/** Tarjetas por vuelta, para que en una pantalla ancha no queden huecos. */
const MIN_PER_LAP = 8;
const SECONDS_PER_CARD = 8;

const renderCard = ({ name, event, text }: Review) =>
  `<li><figure class="review"><blockquote>${escapeHtml(text)}</blockquote><figcaption><b>${escapeHtml(name)}</b>${event ? `<span>${escapeHtml(event)}</span>` : ""}</figcaption></figure></li>`;

/**
 * Sección "Reseñas" de la home. Se cargan en el panel; sin ninguna no hay sección.
 * La cinta son dos vueltas iguales que se corren la mitad del ancho. Las copias no se
 * leen dos veces: van con aria-hidden.
 */
export function renderReviewsMarkup(reviews: Review[]) {
  if (!reviews.length) return "";
  const cards = reviews.map(renderCard).join("");
  const title = '<h2 class="section-title display reveal">Reseñas</h2>';
  if (reviews.length < MIN_TO_MOVE) {
    return `<section id="resenas"><div class="wrap">${title}<ul class="reviews-still">${cards}</ul></div></section>`;
  }
  const repeats = Math.ceil(MIN_PER_LAP / reviews.length);
  const copy = `<ul aria-hidden="true">${cards}</ul>`;
  const seconds = reviews.length * repeats * SECONDS_PER_CARD;
  return `<section id="resenas"><div class="wrap reviews-head">${title}<button class="reviews-pause" type="button" data-reviews-pause>Pausar</button></div><div class="reviews" tabindex="0" role="group" aria-label="Reseñas"><div class="reviews-track" style="--lap:${seconds}s"><ul>${cards}</ul>${copy.repeat(repeats * 2 - 1)}</div></div></section>`;
}
