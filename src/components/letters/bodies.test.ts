import assert from "node:assert/strict";
import { test } from "node:test";
import { createBodies } from "./bodies";

const STEP = 1 / 120;

test("una letra empujada contra otra la mueve, y no se superponen", () => {
  const bodies = createBodies();
  const a = bodies.add(0, 0, 0, 0);
  const b = bodies.add(1, 0.1, 0, 0);
  a.radius = b.radius = 0.3;
  for (let i = 0; i < 120; i++) {
    a.setLinvel({ x: 2, y: 0 });
    bodies.step(STEP);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.59);
  }
  assert.ok(b.x > 1.5);
  assert.notEqual(b.angvel().z, 0);
});

test("no se salen de la pantalla aunque las tiren fuerte", () => {
  const bodies = createBodies();
  bodies.setWalls({ left: -2, right: 2, top: 1, bottom: -1 });
  const letter = bodies.add(0, 0, 0, 0);
  letter.radius = 0.3;
  letter.setLinvel({ x: 45, y: 30 });
  for (let i = 0; i < 600; i++) {
    bodies.step(STEP);
    assert.ok(Math.abs(letter.x) <= 1.701 && Math.abs(letter.y) <= 0.701);
  }
});

test("el giro que se le pone es el que devuelve", () => {
  const letter = createBodies().add(0, 0, 0, 0.4);
  letter.setRotation(letter.rotation());
  assert.ok(Math.abs(letter.angle - 0.4) < 1e-9);
});
