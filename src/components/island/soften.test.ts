import { expect, test } from "bun:test";
import { soften } from "./soften";

const image = (width: number, height: number, paint: (x: number, y: number) => number[]) => ({
  width,
  height,
  data: new Uint8ClampedArray(Array.from({ length: width * height }, (_, i) => paint(i % width, Math.floor(i / width))).flat()),
});

test("un borde duro queda en un degradé parejo, en gris", () => {
  const picture = image(40, 30, (x) => (x < 20 ? [255, 0, 0, 255] : [0, 0, 0, 0]));
  soften(picture, 3);
  const row = Array.from({ length: 40 }, (_, x) => picture.data[(15 * 40 + x) * 4 + 3]);
  const steps = row.slice(10, 32).map((value, i, all) => (i ? all[i - 1] - value : 0));
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...steps)).toBeLessThan(50);
  const [red, green, blue] = picture.data.slice((15 * 40 + 19) * 4);
  expect([green, blue]).toEqual([red, red]);
  // Lo transparente no oscurece el borde.
  expect(Math.abs(red - 54)).toBeLessThan(2);
});
