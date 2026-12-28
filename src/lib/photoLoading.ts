/**
 * Marca cada foto cuando termina de bajar (photos.css). Va inline, después de la primera
 * foto: la que ya estaba guardada se marca antes de que la página se dibuje. Escucha en
 * captura porque "load" de una imagen no sube, y así alcanza también a las que aparecen después.
 */
export const PHOTO_LOADING = `(() => {
  const mark = (image, how) => image.matches?.("[data-photo] img") && (image.dataset.loaded ||= how);
  for (const image of document.images) if (image.complete) mark(image, "cached");
  for (const type of ["load", "error"]) document.addEventListener(type, (e) => mark(e.target, "now"), true);
  document.documentElement.dataset.photos = "";
})()`;
