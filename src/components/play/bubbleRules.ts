// Reglas de Burbu Fútbol, sin 3D: la burbuja rueda sola por tres carriles.

/** Separación entre carriles. */
export const LANE = 1.5;
/** A qué distancia aparecen las cosas. */
export const SPAWN_AT = 62;
export const BALL_POINTS = 10;

const START_SPEED = 9;
const TOP_SPEED = 21;
const ACCELERATION = 0.16;
/** Velocidad de costado, en unidades por segundo. */
const SLIDE = 10;
const GRAVITY = 34;
const JUMP = 10.6;
const DIVE = -18;
/** Pedir el salto un poquito antes de caer también vale. */
const BUFFER = 0.16;

/** Lo que choca, más chico que el dibujo para que no parezca injusto. */
const REACH = { x: 0.85, z: 0.5 };
/** Alto de cada obstáculo: el bajo se salta, el alto hay que esquivarlo. */
export const HEIGHTS = { low: 0.6, high: 2.2 };

export type Item = {
  id: number;
  kind: "low" | "high" | "ball";
  /** -1, 0 o 1. */
  lane: number;
  /** Cuánto falta para llegar. */
  ahead: number;
};

export function createBubbleRules(random: () => number = Math.random) {
  const state = {
    speed: START_SPEED,
    distance: 0,
    balls: 0,
    lane: 0,
    x: 0,
    y: 0,
    velocity: 0,
    items: [] as Item[],
    over: false,
  };
  let id = 0;
  /** Cuánto falta para la próxima fila de obstáculos. */
  let gap = 24 - SPAWN_AT;
  let wanted = 0;

  const add = (kind: Item["kind"], lane: number, ahead: number) => state.items.push({ id: id++, kind, lane, ahead });

  const spawnRow = (ahead: number) => {
    const lanes = [-1, 0, 1].sort(() => random() - 0.5);
    // Al principio se bloquea un carril; después dos y a veces los tres.
    const hard = Math.min(1, state.distance / 500);
    const roll = random();
    const blocked = roll < 0.45 - hard * 0.35 ? 1 : roll < 0.95 - hard * 0.25 ? 2 : 3;
    lanes.slice(0, blocked).forEach((lane, i) => {
      // Con los tres bloqueados, el último siempre se puede saltar.
      add(i < 2 && random() < 0.55 ? "high" : "low", lane, ahead);
    });
    // Siempre queda tiempo para caer y cambiar de carril.
    gap = state.speed * (0.95 + random() * 0.45) + 3;
    if (random() < 0.65) {
      const lane = Math.floor(random() * 3) - 1;
      for (let i = -1; i <= 1; i++) add("ball", lane, ahead + gap / 2 + i * 1.5);
    }
  };

  return {
    state,
    score: () => Math.floor(state.distance) + state.balls * BALL_POINTS,
    move(direction: number) {
      state.lane = Math.max(-1, Math.min(1, state.lane + direction));
    },
    jump() {
      wanted = BUFFER;
    },
    /** Corta el salto y vuelve al piso. */
    dive() {
      if (state.y > 0) state.velocity = Math.min(state.velocity, DIVE);
    },
    step(dt: number) {
      if (state.over) return;
      state.speed = Math.min(TOP_SPEED, state.speed + ACCELERATION * dt);
      const moved = state.speed * dt;
      state.distance += moved;

      const side = state.lane * LANE - state.x;
      state.x += Math.sign(side) * Math.min(Math.abs(side), SLIDE * dt);

      if (state.y === 0 && wanted > 0) {
        state.velocity = JUMP;
        wanted = 0;
      }
      wanted -= dt;
      if (state.y > 0 || state.velocity > 0) {
        state.velocity -= GRAVITY * dt;
        state.y = Math.max(0, state.y + state.velocity * dt);
        if (state.y === 0) state.velocity = 0;
      }

      gap -= moved;
      while (gap <= 0) spawnRow(SPAWN_AT + gap);

      state.items = state.items.filter((item) => {
        item.ahead -= moved;
        const touching = Math.abs(item.lane * LANE - state.x) < REACH.x && Math.abs(item.ahead) < REACH.z;
        if (touching && item.kind === "ball" && state.y < 1) {
          state.balls++;
          return false;
        }
        if (touching && item.kind !== "ball" && state.y < HEIGHTS[item.kind]) state.over = true;
        return item.ahead > -12;
      });
    },
  };
}
