// Reglas del juego del dinosaurio, sin 3D: corre solo y hay que saltar los obstáculos.

const GRAVITY = 38;
const JUMP = 11.6;
/** Soltar antes corta el salto. */
const SHORT_JUMP = 6.5;
const START_SPEED = 6;
const TOP_SPEED = 13;
const ACCELERATION = 0.13;
/** Tocar un poquito antes de caer también vale. */
const BUFFER = 0.12;
const SPAWN_AT = 24;

/** Lo que choca del dinosaurio: más chico que el dibujo, para que no parezca injusto. */
const BODY = { left: -0.26, right: 0.3, height: 1.2 };

/** Ancho, alto y altura del piso de cada obstáculo. */
export const OBSTACLES = {
  cone: { width: 0.42, height: 0.62, bottom: 0 },
  cones: { width: 1.05, height: 0.62, bottom: 0 },
  blocks: { width: 0.5, height: 0.92, bottom: 0 },
  roll: { width: 0.75, height: 0.62, bottom: 0 },
  /** Pasa por arriba: si se salta, se choca. */
  tejo: { width: 0.6, height: 0.3, bottom: 1.75 },
} as const;

export type ObstacleKind = keyof typeof OBSTACLES;
export type Obstacle = { id: number; kind: ObstacleKind; x: number };

export function createDinoRules(random: () => number = Math.random) {
  const state = {
    speed: START_SPEED,
    distance: 0,
    y: 0,
    velocity: 0,
    over: false,
    obstacles: [] as Obstacle[],
  };
  let id = 0;
  let nextGap = 0;
  let held = false;
  let wanted = 0;

  const spawn = () => {
    const roll = random();
    const kinds: ObstacleKind[] = ["cone", "roll", "blocks", "cones"];
    // Los que pasan volando aparecen cuando ya se le tomó la mano.
    const kind = state.distance > 150 && roll > 0.82 ? "tejo" : kinds[Math.floor(random() * kinds.length)];
    state.obstacles.push({ id: id++, kind, x: SPAWN_AT });
    // Siempre queda lugar para caer y volver a saltar.
    nextGap = state.speed * (0.95 + random() * 0.9) + 1.4;
  };

  return {
    state,
    press() {
      held = true;
      wanted = BUFFER;
    },
    release() {
      held = false;
    },
    step(dt: number) {
      if (state.over) return;
      state.speed = Math.min(TOP_SPEED, state.speed + ACCELERATION * dt);
      const moved = state.speed * dt;
      state.distance += moved;

      if (state.y === 0 && wanted > 0) {
        state.velocity = JUMP;
        wanted = 0;
      }
      wanted -= dt;
      if (!held && state.velocity > SHORT_JUMP) state.velocity = SHORT_JUMP;
      if (state.y > 0 || state.velocity > 0) {
        state.velocity -= GRAVITY * dt;
        state.y = Math.max(0, state.y + state.velocity * dt);
        if (state.y === 0) state.velocity = 0;
      }

      for (const obstacle of state.obstacles) obstacle.x -= moved;
      state.obstacles = state.obstacles.filter(({ x }) => x > -9);
      const last = state.obstacles[state.obstacles.length - 1];
      if (!last || last.x < SPAWN_AT - nextGap) spawn();

      state.over = state.obstacles.some(({ kind, x }) => {
        const { width, height, bottom } = OBSTACLES[kind];
        return (
          x - width / 2 < BODY.right &&
          x + width / 2 > BODY.left &&
          state.y < bottom + height &&
          state.y + BODY.height > bottom
        );
      });
    },
  };
}
