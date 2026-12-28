/** Una pantalla retina grande a resolución completa son muchos píxeles por cuadro y casi no se nota. */
const MAX_PIXELS = 3_000_000;

/** A qué densidad dibujar un canvas de este tamaño, en px de CSS. */
export function pixelRatioFor(width: number, height: number) {
  return Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(MAX_PIXELS / Math.max(width * height, 1))));
}
