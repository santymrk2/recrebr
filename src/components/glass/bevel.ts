/** Cuánto corre el vidrio lo que se ve contra el borde, en anchos de canto. */
export const PULL = 0.45;
/** Cuánto se separan el rojo y el azul del verde, en px. */
export const DISPERSION = 1.3;

/**
 * Ancho del canto curvo, en px. Pasa un poco el margen de la página (.wrap): donde empieza
 * casi no deforma, así que los textos se siguen leyendo igual.
 */
export function bevelWidth(viewport: number) {
  const padding = Math.min(Math.max(viewport * 0.05, 20), 56);
  const margin = Math.max((viewport - 1180) / 2, 0) + padding;
  return Math.round(Math.min(margin * 1.4, 110));
}
