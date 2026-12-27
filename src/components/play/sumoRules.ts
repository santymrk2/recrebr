// Reglas del sumo, sin 3D: cada toque empuja al rival y él empuja todo el tiempo.

/** Lo que empuja un toque. */
const PUSH = 0.2;
/** Toques por segundo que hacen falta para aguantar al primer rival, y lo que suma cada uno. */
const FIRST_RIVAL = 3.2;
const NEXT_RIVAL = 0.9;
/** El rival no se cansa: cada segundo empuja un poco más, así ninguna lucha es eterna. */
const INSIST = 0.025;
const FRICTION = 3;
/** Pausa antes de que el rival empuje, y entre un rival y otro. */
const READY = 0.8;
export const FALL = 1.5;

export function createSumoRules() {
  const state = {
    /** Rival actual, desde 1. */
    level: 1,
    /** Dónde está la lucha: 1 es el rival afuera y -1, la persona afuera. */
    position: 0,
    velocity: 0,
    /** Tiempo de esta lucha; negativo mientras se saludan. */
    time: -READY,
    /** Quién está cayendo y cuánto hace. */
    fallen: null as null | "rival" | "player",
    fall: 0,
    over: false,
  };

  return {
    state,
    /** Devuelve si el toque empujó. */
    push() {
      if (state.fallen || state.over || state.time < 0) return false;
      state.velocity += PUSH;
      return true;
    },
    step(dt: number) {
      if (state.over) return;
      if (state.fallen) {
        state.fall += dt;
        if (state.fall < FALL) return;
        if (state.fallen === "player") state.over = true;
        else Object.assign(state, { level: state.level + 1, position: 0, velocity: 0, time: -READY, fallen: null, fall: 0 });
        return;
      }
      state.time += dt;
      if (state.time < 0) return;
      const strength = (FIRST_RIVAL + NEXT_RIVAL * (state.level - 1)) * (1 + INSIST * state.time);
      state.velocity -= PUSH * strength * dt;
      state.velocity *= Math.exp(-FRICTION * dt);
      state.position += state.velocity * dt;
      if (Math.abs(state.position) >= 1) state.fallen = state.position > 0 ? "rival" : "player";
    },
  };
}
