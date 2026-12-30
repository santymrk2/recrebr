const SIDES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDES)[number];

/** Largo de una ola, en px, y cuántos px por segundo avanza. */
const WAVE = 480;
const SPEED = 30;

// Cuánto se corre cada color, en anchos de franja. La diferencia deja el filo de colores.
const CHANNELS = [
  { name: "r", scale: 0.76, matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "g", scale: 0.94, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { name: "b", scale: 1.12, matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

const isHorizontal = (side: Side) => side === "top" || side === "bottom";

/**
 * Una ola del mapa de desplazamiento: el rojo corre en x y el verde en y (128 = quieto).
 * Contra el borde toma lo que está más adentro, como una lente, y hacia adentro llega a
 * cero para que la franja no se note.
 */
function waveTile(side: Side, depth: number) {
  const horizontal = isHorizontal(side);
  const canvas = document.createElement("canvas");
  canvas.width = horizontal ? WAVE : depth;
  canvas.height = horizontal ? depth : WAVE;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const inward = side === "top" || side === "left" ? 1 : -1;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const along = ((horizontal ? x : y) / WAVE) * Math.PI * 2;
      const across = horizontal ? y : x;
      const pull = (1 - (inward === 1 ? across : depth - 1 - across) / (depth - 1)) ** 2;
      // Ciclos enteros: el mapa se repite sin que se vea la unión.
      const swell = 0.62 + 0.24 * Math.sin(along * 3) + 0.14 * Math.sin(along * 7 + 1.3);
      const sway = 0.3 * Math.cos(along * 3) + 0.2 * Math.cos(along * 5 + 0.7);
      const toCenter = 128 + 127 * inward * pull * swell;
      const sideways = 128 + 127 * pull * sway;
      image.data.set(
        horizontal ? [sideways, toCenter, 128, 255] : [toCenter, sideways, 128, 255],
        (y * canvas.width + x) * 4,
      );
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function svg(name: string, attributes: Record<string, string | number>) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * Deforma lo que pasa por debajo de los bordes, con un filtro sobre cuatro franjas que se
 * agregan a `root`. Solo Chromium (Chrome, Edge, Android) permite un filtro propio en
 * backdrop-filter; en los demás no hace nada. Devuelve cómo mover el agua y cómo sacarla.
 */
export function startRefraction(root: HTMLElement) {
  if (!("userAgentData" in navigator)) return { move() {}, stop() {} };

  const defs = svg("svg", { width: 0, height: 0 });
  defs.style.position = "absolute";
  root.prepend(defs);
  const sides = SIDES.map((side) => {
    const filter = svg("filter", {
      id: `water-${side}`,
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      "color-interpolation-filters": "sRGB",
    });
    const map = svg("feImage", { preserveAspectRatio: "none", result: "map" });
    const shifts = CHANNELS.map(() =>
      svg("feDisplacementMap", { in: "SourceGraphic", in2: "map", xChannelSelector: "R", yChannelSelector: "G" }),
    );
    filter.append(
      map,
      ...CHANNELS.flatMap(({ name, matrix }, i) => [
        shifts[i],
        // Debajo, la página sin deformar: en las esquinas la ola busca afuera de la franja.
        svg("feBlend", { in2: "SourceGraphic", mode: "normal" }),
        svg("feColorMatrix", { values: matrix, result: name }),
      ]),
      svg("feBlend", { in: "r", in2: "g", mode: "screen", result: "rg" }),
      svg("feBlend", { in: "rg", in2: "b", mode: "screen" }),
    );
    defs.append(filter);

    const strip = document.createElement("div");
    strip.dataset.side = side;
    strip.style.setProperty("backdrop-filter", `url(#water-${side})`);
    root.insertBefore(strip, defs.nextSibling);
    return { side, map, shifts, strip, depth: 0, length: 0 };
  });

  const resize = new ResizeObserver(() => {
    // En el celular entra en el margen de la página: el texto no se deforma.
    const depth = root.clientWidth < 760 ? 18 : 34;
    for (const s of sides) {
      const horizontal = isHorizontal(s.side);
      // Una ola de más, para correrlo. Por olas enteras: la barra del navegador móvil
      // cambia el alto a cada rato y no hace falta rehacerlo.
      const length = (Math.ceil((horizontal ? root.clientWidth : root.clientHeight) / WAVE) + 1) * WAVE;
      if (s.depth === depth && s.length === length) continue;
      Object.assign(s, { depth, length });
      const canvas = document.createElement("canvas");
      canvas.width = horizontal ? length : depth;
      canvas.height = horizontal ? depth : length;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = ctx.createPattern(waveTile(s.side, depth), "repeat")!;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      s.strip.style.setProperty(horizontal ? "height" : "width", `${depth}px`);
      s.map.setAttribute("href", canvas.toDataURL());
      s.map.setAttribute("width", String(canvas.width));
      s.map.setAttribute("height", String(canvas.height));
      s.shifts.forEach((shift, i) => shift.setAttribute("scale", String(CHANNELS[i].scale * depth)));
    }
  });
  resize.observe(root);

  const move = (clock: number) => {
    const travelled = (clock * SPEED) % WAVE;
    for (const { side, map } of sides) {
      const forward = side === "top" || side === "right";
      map.setAttribute(isHorizontal(side) ? "x" : "y", (forward ? travelled - WAVE : -travelled).toFixed(1));
    }
  };
  move(0);

  return {
    move,
    stop() {
      resize.disconnect();
      defs.remove();
      for (const { strip } of sides) strip.remove();
    },
  };
}
