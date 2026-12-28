/** Lo que la pantalla de carga de la home espera antes de irse, para no armarlo mientras se scrollea. */
function signal() {
  let done = () => {};
  const settled = new Promise<void>((resolve) => (done = resolve));
  return { settled, done };
}

/** Las letras de la portada ya están, o no van a estar. */
export const letters = signal();
/** Las islas ya están, o no van a estar. */
export const islands = signal();
