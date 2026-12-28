/** Las letras "BR" del ícono del sitio (src/app/icon.png), sin el fondo naranja. */
export function BrandLink() {
  return (
    <a className="cz-brand" href="/">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/legacy/logo-br.webp" alt="B&R, volver al inicio" width={66} height={40} />
    </a>
  );
}
