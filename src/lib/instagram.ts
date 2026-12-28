/** Cuántos reels se pueden cargar por juego. */
export const MAX_REELS = 12;

/**
 * El link limpio de un reel o una publicación, o null si es otra cosa. Acepta los que
 * copia Instagram: con o sin https, con el usuario en el medio y con ?igsh=… al final.
 * Se arma de nuevo con el código, así nunca sale "javascript:" ni otro sitio parecido.
 */
export function cleanReelUrl(value: string) {
  const match = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:(?!share\/)[\w.]+\/)?(reels?|p)\/([\w-]{5,40})\/?(?:[?#].*)?$/i.exec(value.trim());
  return match && `https://www.instagram.com/${match[1].toLowerCase() === "p" ? "p" : "reel"}/${match[2]}/`;
}

/** Cuántos se ven en la página de un juego. */
export const SHOWN_REELS = 3;

/** Los reels de un juego que se muestran: los primeros. */
export const reelsOf = ({ reels }: { reels?: string[] }) =>
  (reels ?? []).flatMap((link) => cleanReelUrl(link) ?? []).slice(0, SHOWN_REELS);
