type Side = "left" | "right";

/** Ancho del canto curvo y radio de las esquinas, en px. En el celular entra en el margen
    de la página: el texto no se deforma. */
const WIDE = { bevel: 48, radius: 64 };
const NARROW = { bevel: 18, radius: 20 };

// Cuánto se corre cada color primario, en anchos de canto. Como casi coinciden, sobre un
// fondo liso no se ve ningún color: asoman solo en los filos con contraste.
const CHANNELS = [
  { name: "r", scale: 0.92, matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "g", scale: 1, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "b", scale: 1.08, matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

/**
 * Mapa de desplazamiento de un lateral: el rojo corre en x y el verde en y (128 = quieto).
 * El canto es un cuarto de círculo: casi no deforma donde empieza y mucho contra el borde.
 * Arriba y abajo dobla con la esquina y se apaga, sin seguir por esos bordes.
 */
function bevelMap(side: Side, height: number, { bevel, radius }: typeof WIDE) {
  const canvas = document.createElement("canvas");
  canvas.width = radius;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(radius, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < radius; x++) {
      const fromSide = side === "left" ? x : radius - 1 - x;
      // Hacia el centro de la esquina; fuera de las esquinas, derecho hacia adentro.
      const dx = radius - fromSide;
      const dy = Math.max(radius - y, 0) - Math.max(radius - (height - 1 - y), 0);
      const length = Math.hypot(dx, dy);
      const steepness = Math.min(Math.max(1 - (radius - length) / bevel, 0), 1);
      const pull = (1 - Math.sqrt(1 - steepness ** 2)) * (dx / length);
      image.data.set(
        [
          128 + (127 * pull * (side === "left" ? dx : -dx)) / length,
          128 + (127 * pull * dy) / length,
          128,
          255,
        ],
        (y * radius + x) * 4,
      );
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

function svg(name: string, attributes: Record<string, string | number>) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * Deforma lo que pasa por debajo de los laterales, con un filtro sobre dos franjas que se
 * agregan a `root`. Solo Chromium (Chrome, Edge, Android) permite un filtro propio en
 * backdrop-filter; en los demás no hace nada. Devuelve cómo sacarlo.
 */
export function startRefraction(root: HTMLElement) {
  if (!("userAgentData" in navigator)) return () => {};

  const defs = svg("svg", { width: 0, height: 0 });
  defs.style.position = "absolute";
  root.append(defs);
  const sides = (["left", "right"] as const).map((side) => {
    const filter = svg("filter", {
      id: `glass-${side}`,
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      "color-interpolation-filters": "sRGB",
    });
    const map = svg("feImage", { x: 0, y: 0, preserveAspectRatio: "none", result: "map" });
    const shifts = CHANNELS.map(() =>
      svg("feDisplacementMap", { in: "SourceGraphic", in2: "map", xChannelSelector: "R", yChannelSelector: "G" }),
    );
    filter.append(
      map,
      ...CHANNELS.flatMap(({ name, matrix }, i) => [
        shifts[i],
        svg("feColorMatrix", { values: matrix, result: name }),
      ]),
      svg("feBlend", { in: "r", in2: "g", mode: "screen", result: "rg" }),
      svg("feBlend", { in: "rg", in2: "b", mode: "screen" }),
      // Suaviza el escalón de píxeles que deja la deformación.
      svg("feGaussianBlur", { stdDeviation: 0.35, edgeMode: "duplicate" }),
    );
    defs.append(filter);

    const strip = document.createElement("div");
    strip.dataset.side = side;
    strip.style.setProperty("backdrop-filter", `url(#glass-${side})`);
    root.append(strip);
    return { side, map, shifts, strip };
  });

  const resize = new ResizeObserver(() => {
    const shape = root.clientWidth < 760 ? NARROW : WIDE;
    const height = root.clientHeight;
    for (const { side, map, shifts, strip } of sides) {
      strip.style.width = `${shape.radius}px`;
      map.setAttribute("href", bevelMap(side, height, shape));
      map.setAttribute("width", String(shape.radius));
      map.setAttribute("height", String(height));
      shifts.forEach((shift, i) => shift.setAttribute("scale", String(CHANNELS[i].scale * shape.bevel)));
    }
  });
  resize.observe(root);

  return () => {
    resize.disconnect();
    defs.remove();
    for (const { strip } of sides) strip.remove();
  };
}
