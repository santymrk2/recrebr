/** Las mismas letras 3D de la portada (letters.js), exportadas a una imagen para no cargar la escena acá. */
export function BrandLink() {
  return (
    <a className="cz-brand" href="/">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/legacy/logo-br.webp" alt="B&R, volver al inicio" width={102} height={40} />
    </a>
  );
}
