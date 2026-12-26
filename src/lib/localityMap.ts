import shapes from "@/data/partidos.json";
import { places, type Place, type Point } from "./localities";

// Mapa propio en SVG: contornos de partidos (IGN) y barrios (GCBA), con la
// localidad en el centro y las vecinas alrededor. No usa ningún servicio.

export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 240;
// En el celular se ven unos 340 px del centro: ahí tiene que haber referencias.
const VISIBLE_WIDTH = 340;

// Los contornos vienen en Mercator con esta escala y este origen.
const K = 22.766782;
const project = ({ lat, lng }: Point) => ({
  x: K * lng + 1948.08717,
  y: -K * ((180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) - 508.162305,
});

type Box = { left: number; top: number; right: number; bottom: number };
const overlaps = (a: Box, b: Box) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

let cache: { id: string; d: string; box: Box }[] | undefined;
const outlines = () =>
  (cache ??= Object.entries(shapes as Record<string, string>).map(([id, d]) => {
    const numbers = d.match(/-?[\d.]+/g)!.map(Number);
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (let i = 0; i < numbers.length; i += 2) {
      box.left = Math.min(box.left, numbers[i]);
      box.right = Math.max(box.right, numbers[i]);
      box.top = Math.min(box.top, numbers[i + 1]);
      box.bottom = Math.max(box.bottom, numbers[i + 1]);
    }
    return { id, d, box };
  }));

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Saca los puntos que a esa escala caen en el mismo píxel: el mapa de una provincia pesa mucho menos. */
function simplify(d: string, scale: number) {
  const step = 0.8 / scale;
  let last = { x: Infinity, y: Infinity };
  return d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (token, command, rawX, rawY) => {
    const point = { x: Number(rawX), y: Number(rawY) };
    if (command === "L" && Math.abs(point.x - last.x) < step && Math.abs(point.y - last.y) < step) return "";
    last = point;
    return token;
  });
}

function draw(center: { x: number; y: number }, scale: number, highlight: (id: string) => boolean, content = "") {
  const left = center.x - MAP_WIDTH / 2 / scale;
  const top = center.y - MAP_HEIGHT / 2 / scale;
  const view = { left, top, right: left + MAP_WIDTH / scale, bottom: top + MAP_HEIGHT / scale };
  const land = outlines()
    .filter(({ box }) => overlaps(box, view))
    .map(({ id, d }) => `<path d="${simplify(d, scale)}" fill="${highlight(id) ? "#ffe3c7" : "#fffaf3"}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP_WIDTH}" height="${MAP_HEIGHT}" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" font-family="system-ui, sans-serif">
<rect width="100%" height="100%" fill="#efe4d6"/>
<g transform="scale(${scale}) translate(${-left} ${-top})" stroke="#d9c3a8" stroke-width="${1.2 / scale}" stroke-linejoin="round">${land}</g>
${content}</svg>`;
}

export function provinceMap(provinceId: string) {
  const boxes = outlines().filter(({ id }) => id.startsWith(provinceId)).map(({ box }) => box);
  const left = Math.min(...boxes.map((b) => b.left));
  const right = Math.max(...boxes.map((b) => b.right));
  const top = Math.min(...boxes.map((b) => b.top));
  const bottom = Math.max(...boxes.map((b) => b.bottom));
  const scale = Math.min((MAP_HEIGHT - 24) / (bottom - top), (VISIBLE_WIDTH - 24) / (right - left));
  return draw({ x: (left + right) / 2, y: (top + bottom) / 2 }, scale, (id) => id.startsWith(provinceId));
}

const labelBox = (x: number, y: number, text: string, size: number): Box => {
  const half = (text.length * size * 0.56) / 2 + 3;
  return { left: x - half, right: x + half, top: y - size, bottom: y + 4 };
};

export function localityMap(place: Place) {
  const center = project(place);
  const screen = (other: Place, scale: number) => {
    const p = project(other);
    return { x: MAP_WIDTH / 2 + (p.x - center.x) * scale, y: MAP_HEIGHT / 2 + (p.y - center.y) * scale };
  };
  const inside = (p: { x: number; y: number }, width: number) =>
    Math.abs(p.x - MAP_WIDTH / 2) < width / 2 && Math.abs(p.y - MAP_HEIGHT / 2) < MAP_HEIGHT / 2 - 14;

  // Cuanto menos poblada la zona, más lejos se mira, para que haya con qué ubicarse.
  const others = places.filter((other) => other.id !== place.id);
  const scale =
    [40, 24, 14].find((s) => others.filter((o) => inside(screen(o, s), VISIBLE_WIDTH)).length >= 6) ?? 9;

  const x = MAP_WIDTH / 2;
  const y = MAP_HEIGHT / 2;
  const taken: Box[] = [
    { left: x - 16, right: x + 16, top: y - 36, bottom: y + 4 },
    labelBox(x, y + 20, place.name, 15),
  ];
  const labels = others
    .map((other) => ({ other, ...screen(other, scale) }))
    .filter((p) => inside(p, MAP_WIDTH - 40))
    // Primero las cabeceras, que son las más conocidas; después, las más cercanas.
    .sort(
      (a, b) =>
        Number(b.other.name === b.other.area) - Number(a.other.name === a.other.area) ||
        Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
    )
    .flatMap(({ other, x: px, y: py }) => {
      const box = labelBox(px, py - 7, other.name, 12);
      box.bottom = py + 4;
      if (taken.some((t) => overlaps(t, box))) return [];
      taken.push(box);
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.5" fill="#8a6a4a"/><text x="${px.toFixed(1)}" y="${(py - 7).toFixed(1)}">${escape(other.name)}</text>`;
    });

  const area = place.id.startsWith("02") ? null : place.id.slice(0, 5);
  return draw(
    center,
    scale,
    (id) => id === area,
    `<g text-anchor="middle" fill="#5f4a35" font-size="12" stroke="#fffaf3" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${labels.join("")}
<text x="${x}" y="${y + 20}" font-size="15" font-weight="700" fill="#241505">${escape(place.name)}</text></g>
<path d="M${x} ${y}c-3-8-12-13-12-22a12 12 0 0 1 24 0c0 9-9 14-12 22z" fill="#ff7a00" stroke="#201205" stroke-width="1.5"/><circle cx="${x}" cy="${y - 22}" r="4.5" fill="#201205"/>`,
  );
}
