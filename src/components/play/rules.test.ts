import assert from "node:assert/strict";
import { test } from "node:test";
import { seededRandom } from "@/components/island/random";
import { cellsOf, COLUMNS, createBlocksRules, PIECES, ROWS } from "./blocksRules";
import { createBubbleRules, LANE } from "./bubbleRules";
import { createDinoRules, OBSTACLES } from "./dinoRules";
import { BALL, createHeadsRules, createRival, FIELD, MATCH, noControl } from "./headsRules";
import { createLaserRules, pointsFor, ROUND } from "./laserRules";
import { createSumoRules } from "./sumoRules";

const STEP = 1 / 120;

test("dinosaurio: sin saltar se choca; saltando a tiempo siempre se puede pasar", () => {
  const still = createDinoRules(seededRandom(1));
  for (let i = 0; i < 20 / STEP && !still.state.over; i++) still.step(STEP);
  assert.equal(still.state.over, true);

  for (let seed = 1; seed <= 40; seed++) {
    const rules = createDinoRules(seededRandom(seed));
    for (let i = 0; i < 90 / STEP; i++) {
      const next = rules.state.obstacles.find(({ x, kind }) => x + OBSTACLES[kind].width / 2 > -0.26 && kind !== "tejo");
      // Con un toque corto alcanza, incluso a máxima velocidad.
      const edge = next ? next.x - OBSTACLES[next.kind].width / 2 : Infinity;
      if (rules.state.y === 0 && edge < 0.3 + rules.state.speed * 0.14) rules.press();
      else if (rules.state.y > 0.9) rules.release();
      rules.step(STEP);
      assert.equal(rules.state.over, false, `semilla ${seed}, ${rules.state.distance.toFixed(0)} m`);
    }
  }
});

test("laser: el centro vale más, un blanco cuenta una vez y termina a los 30 segundos", () => {
  assert.deepEqual([0, 0.5, 0.95].map(pointsFor), [50, 25, 10]);
  const rules = createLaserRules(11, seededRandom(3));
  while (!rules.state.targets.length) rules.step(STEP);
  const [{ id }] = rules.state.targets;
  assert.equal(rules.hit(id, 0), 50);
  assert.equal(rules.hit(id, 0), 0);
  let steps = 0;
  while (!rules.state.over) {
    rules.step(STEP);
    steps++;
    const slots = rules.state.targets.map(({ slot }) => slot);
    assert.equal(new Set(slots).size, slots.length);
  }
  assert.ok(steps * STEP <= ROUND);
  assert.equal(rules.state.score, 50);
});

test("cabezas: la pelota no se escapa, hay goles y la computadora le gana a quien no juega", () => {
  let goals = 0;
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const random = seededRandom(seed);
    const rules = createHeadsRules(random);
    const rival = createRival(1, random);
    // La mitad de los partidos son contra alguien quieto.
    const other = seed % 2 ? createRival(0, random) : noControl;
    let steps = 0;
    while (!rules.state.over) {
      rules.step(STEP, [other(rules.state, STEP), rival(rules.state, STEP)]);
      const { x, y } = rules.state.ball;
      assert.ok(Math.abs(x) <= FIELD.half + FIELD.goalDepth && y >= BALL - 0.5 && y <= FIELD.ceiling, `semilla ${seed}: ${x}, ${y}`);
      assert.ok(++steps < (MATCH * 4) / STEP, "el partido no termina");
    }
    goals += rules.state.goals[0] + rules.state.goals[1];
    if (seed % 2 === 0 && rules.state.goals[1] > rules.state.goals[0]) wins++;
  }
  assert.ok(goals >= 30, `${goals} goles`);
  assert.ok(wins >= 9, `${wins} de 10`);
});

test("sumo: tocando rápido se le gana al primer rival y cada uno cuesta más", () => {
  const beaten = (tapsPerSecond: number) => {
    const rules = createSumoRules();
    let taps = 0;
    for (let time = 0; !rules.state.over; time += STEP) {
      assert.ok(time < 600, "la lucha no termina");
      taps += tapsPerSecond * STEP;
      if (taps >= 1) {
        taps--;
        rules.push();
      }
      rules.step(STEP);
    }
    return rules.state.level - 1;
  };
  assert.equal(beaten(0), 0);
  assert.ok(beaten(6) >= 1, `${beaten(6)}`);
  assert.ok(beaten(9) > beaten(6));
  assert.ok(beaten(14) < 20);
});

test("jenga: los giros vuelven al principio y las filas completas desaparecen", () => {
  PIECES.forEach((piece, kind) => {
    assert.deepEqual(cellsOf(kind, 4), piece.cells);
    assert.equal(new Set(cellsOf(kind, 1).map(String)).size, 4);
  });
  const rules = createBlocksRules(seededRandom(2));
  // Falta solo la columna de la izquierda en las cuatro filas de abajo.
  for (let y = 0; y < 4; y++) for (let x = 1; x < COLUMNS; x++) rules.state.rows[y][x] = { kind: 0, piece: -1 };
  rules.state.falling = { kind: 0, piece: 99, turn: 1, x: -2, y: 8 };
  assert.deepEqual(new Set(cellsOf(0, 1).map(([x]) => x)), new Set([2]));
  rules.drop();
  assert.equal(rules.state.score, 800);
  for (let i = 0; i < 1 / STEP; i++) rules.step(STEP);
  assert.equal(rules.state.rows.flat().filter(Boolean).length, 0);
});

test("jenga: jugando al azar nunca se rompe el tablero y la partida termina", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const random = seededRandom(seed);
    const rules = createBlocksRules(random);
    let steps = 0;
    while (!rules.state.over) {
      if (random() < 0.05) [() => rules.rotate(), () => rules.drop(), () => rules.hold("left", random() < 0.5), () => rules.hold("right", random() < 0.5), () => rules.hold("down", random() < 0.5)][Math.floor(random() * 5)]();
      rules.step(STEP);
      const { rows, falling } = rules.state;
      assert.equal(rows.length, ROWS);
      if (falling) {
        for (const [x, y] of cellsOf(falling.kind, falling.turn)) {
          const column = falling.x + x;
          assert.ok(column >= 0 && column < COLUMNS && falling.y + y >= 0 && !rows[falling.y + y]?.[column], `semilla ${seed}`);
        }
      }
      assert.ok(++steps < 600 / STEP, "la partida no termina");
    }
  }
});

test("burbuja: quieta choca; mirando la fila que viene siempre se puede pasar", () => {
  const still = createBubbleRules(seededRandom(1));
  for (let i = 0; i < 60 / STEP && !still.state.over; i++) still.step(STEP);
  assert.equal(still.state.over, true);

  for (let seed = 1; seed <= 40; seed++) {
    const rules = createBubbleRules(seededRandom(seed));
    const { state } = rules;
    for (let i = 0; i < 100 / STEP; i++) {
      const next = state.items.find(({ kind, ahead }) => kind !== "ball" && ahead > -0.6);
      if (next && state.x === state.lane * LANE) {
        const row = state.items.filter(({ kind, ahead }) => kind !== "ball" && ahead === next.ahead);
        const at = (lane: number) => row.find((item) => item.lane === lane)?.kind;
        // El carril libre más cerca; si no hay, uno que se salte.
        const near = [-1, 0, 1].sort((a, b) => Math.abs(a - state.lane) - Math.abs(b - state.lane));
        const target = near.find((lane) => !at(lane)) ?? near.find((lane) => at(lane) === "low");
        assert.notEqual(target, undefined);
        if (target !== state.lane) rules.move(Math.sign(target! - state.lane));
        else if (at(state.lane) === "low" && next.ahead < state.speed * 0.3) rules.jump();
      }
      rules.step(STEP);
      assert.equal(state.over, false, `semilla ${seed}, ${state.distance.toFixed(0)} m`);
    }
  }
});
