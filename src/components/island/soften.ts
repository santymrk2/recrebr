type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** Promedia cada punto con sus vecinos de la fila (afuera sigue el del borde). Escribe girado: dos veces seguidas cubre filas y columnas. */
function blurRows(from: Float32Array, to: Float32Array, width: number, height: number, radius: number) {
  const span = radius * 2 + 1;
  for (let y = 0; y < height; y++) {
    const at = (x: number) => from[y * width + Math.min(Math.max(x, 0), width - 1)];
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += at(x);
    for (let x = 0; x < width; x++) {
      to[x * height + y] = sum / span;
      sum += at(x + radius + 1) - at(x - radius);
    }
  }
}

/**
 * Pasa una imagen a gris y la desenfoca, en el lugar. Se hace una vez a mano porque Safari
 * no tiene `context.filter`, y un filtro de CSS se recalcula mientras se scrollea.
 */
export function soften({ data, width, height }: Pixels, radius: number) {
  const count = width * height;
  const gray = new Float32Array(count);
  const alpha = new Float32Array(count);
  const spare = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [red, green, blue] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    alpha[i] = data[i * 4 + 3];
    // Por la opacidad: si no, lo transparente oscurece los bordes.
    gray[i] = (red * 0.21 + green * 0.72 + blue * 0.07) * alpha[i];
  }
  const blur = (values: Float32Array) => {
    // Tres promedios seguidos son casi un desenfoque gaussiano.
    for (let pass = 0; pass < 3; pass++) {
      blurRows(values, spare, width, height, radius);
      blurRows(spare, values, height, width, radius);
    }
  };
  blur(gray);
  blur(alpha);
  for (let i = 0; i < count; i++) {
    data.fill(alpha[i] ? gray[i] / alpha[i] : 0, i * 4, i * 4 + 3);
    data[i * 4 + 3] = alpha[i];
  }
}
