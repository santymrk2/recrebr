// Reglas del Laser Shot, sin 3D: los blancos se asoman un rato y hay que acertarles.

export const ROUND = 30;
/** Tiempo que tarda un blanco en asomarse o esconderse. */
export const FLIP = 0.18;
const MAX_UP = 4;

/** Puntos según a qué parte del radio se le pegó. */
export function pointsFor(offset: number) {
  if (offset < 0.36) return 50;
  return offset < 0.7 ? 25 : 10;
}

export type Target = {
  id: number;
  /** Lugar donde se asoma. */
  slot: number;
  age: number;
  life: number;
  hit: boolean;
  /** Se corre de costado mientras está asomado: -1, 0 o 1. */
  drift: number;
};

export function createLaserRules(slots: number, random: () => number = Math.random) {
  const state = { time: ROUND, score: 0, over: false, targets: [] as Target[] };
  let id = 0;
  let wait = 0.4;

  return {
    state,
    step(dt: number) {
      if (state.over) return;
      state.time = Math.max(0, state.time - dt);
      state.over = state.time === 0;
      for (const target of state.targets) target.age += dt;
      state.targets = state.targets.filter(({ age, life }) => age < life);

      // De a poco salen más seguido y se quedan menos.
      const progress = 1 - state.time / ROUND;
      wait -= dt;
      if (wait > 0 || state.targets.length >= MAX_UP) return;
      const free = Array.from({ length: slots }, (_, i) => i).filter((i) => !state.targets.some(({ slot }) => slot === i));
      state.targets.push({
        id: id++,
        slot: free[Math.floor(random() * free.length)],
        age: 0,
        life: 2.3 - progress * 0.9 + random() * 0.4,
        hit: false,
        drift: progress > 0.35 && random() < 0.45 ? (random() < 0.5 ? -1 : 1) : 0,
      });
      wait = 0.85 - progress * 0.4;
    },
    /** `offset` es la distancia al centro, de 0 a 1. Devuelve los puntos ganados. */
    hit(targetId: number, offset: number) {
      const target = state.targets.find((item) => item.id === targetId);
      if (!target || target.hit || state.over) return 0;
      target.hit = true;
      target.life = target.age + 0.35;
      const points = pointsFor(offset);
      state.score += points;
      return points;
    },
  };
}
