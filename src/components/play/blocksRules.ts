// Reglas de Jenga XL, sin 3D: caen piezas de cuatro bloques y cada fila completa desaparece.

export const COLUMNS = 8;
export const ROWS = 16;
/** Lo que tarda en desaparecer una fila. */
export const CLEAR = 0.28;

type Cell = readonly [x: number, y: number];

/** Cada pieza con sus giros en una caja de `size` de lado. y crece hacia arriba. */
export const PIECES: { size: number; cells: Cell[] }[] = [
  { size: 4, cells: [[0, 2], [1, 2], [2, 2], [3, 2]] },
  { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { size: 3, cells: [[0, 1], [1, 1], [2, 1], [1, 2]] },
  { size: 3, cells: [[0, 1], [1, 1], [2, 1], [0, 2]] },
  { size: 3, cells: [[0, 1], [1, 1], [2, 1], [2, 2]] },
  { size: 3, cells: [[0, 1], [1, 1], [1, 2], [2, 2]] },
  { size: 3, cells: [[0, 2], [1, 2], [1, 1], [2, 1]] },
];

/** Las celdas de una pieza girada `turn` veces a la derecha. */
export function cellsOf(kind: number, turn: number): Cell[] {
  const { size, cells } = PIECES[kind];
  let turned = cells;
  for (let i = 0; i < turn % 4; i++) turned = turned.map(([x, y]) => [y, size - 1 - x]);
  return turned;
}

const POINTS = [0, 100, 300, 500, 800];
const ROWS_PER_LEVEL = 8;
/** Apoyada, una pieza todavía se puede acomodar este rato. */
const LOCK = 0.45;
/** Acomodarla vuelve a empezar la espera, pero no para siempre. */
const MAX_RESETS = 12;
const REPEAT_AFTER = 0.18;
const REPEAT = 0.055;
const SOFT_DROP = 0.045;
/** Al girar contra una pared o el piso se prueba corriéndola un poco. */
const KICKS: Cell[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [2, 0], [-2, 0], [1, 1], [-1, 1]];

/** Bloque apoyado: de qué pieza era, para dibujarla entera. */
export type Block = { kind: number; piece: number };
export type Falling = { kind: number; piece: number; turn: number; x: number; y: number };
export type Held = "left" | "right" | "down";

export function createBlocksRules(random: () => number = Math.random) {
  let bag: number[] = [];
  let count = 0;
  const draw = () => {
    // De a siete, mezcladas: ninguna pieza tarda demasiado en salir.
    if (!bag.length) bag = PIECES.map((_, i) => i).sort(() => random() - 0.5);
    return bag.pop()!;
  };

  const state = {
    /** De abajo hacia arriba. */
    rows: Array.from({ length: ROWS }, () => Array<Block | null>(COLUMNS).fill(null)),
    falling: null as Falling | null,
    next: draw(),
    score: 0,
    cleared: 0,
    /** Filas que están desapareciendo y lo que les falta. */
    clearing: { rows: [] as number[], left: 0 },
    over: false,
  };
  const held = { left: false, right: false, down: false };
  let repeat = 0;
  let gravity = 0;
  let grounded = 0;
  let resets = 0;

  const fits = ({ kind, turn, x, y }: Falling) =>
    cellsOf(kind, turn).every(([cx, cy]) => {
      const column = x + cx;
      const row = y + cy;
      return column >= 0 && column < COLUMNS && row >= 0 && (row >= ROWS || !state.rows[row][column]);
    });

  /** Mueve la pieza si entra. */
  const tryMove = (change: Partial<Falling>) => {
    if (!state.falling) return false;
    const moved = { ...state.falling, ...change };
    if (!fits(moved)) return false;
    state.falling = moved;
    return true;
  };
  const adjusted = (done: boolean) => {
    if (done && grounded > 0 && resets < MAX_RESETS) {
      grounded = 0;
      resets++;
    }
  };

  const spawn = () => {
    const kind = state.next;
    const { size, cells } = PIECES[kind];
    const top = Math.max(...cells.map(([, y]) => y));
    state.next = draw();
    gravity = grounded = resets = 0;
    state.falling = { kind, piece: count++, turn: 0, x: Math.floor((COLUMNS - size) / 2), y: ROWS - 1 - top };
    if (!fits(state.falling)) {
      state.falling = null;
      state.over = true;
    }
  };

  const land = () => {
    const { kind, piece, turn, x, y } = state.falling!;
    state.falling = null;
    let above = false;
    for (const [cx, cy] of cellsOf(kind, turn)) {
      if (y + cy >= ROWS) above = true;
      else state.rows[y + cy][x + cx] = { kind, piece };
    }
    const full = state.rows.flatMap((row, i) => (row.every(Boolean) ? [i] : []));
    if (full.length) {
      state.score += POINTS[full.length] * level();
      state.cleared += full.length;
      state.clearing = { rows: full, left: CLEAR };
    } else if (above) state.over = true;
    else spawn();
  };
  const level = () => 1 + Math.floor(state.cleared / ROWS_PER_LEVEL);

  const shift = (direction: number) => adjusted(!!state.falling && tryMove({ x: state.falling.x + direction }));

  spawn();
  return {
    state,
    /** Fila hasta la que caería la pieza ahora. */
    landing() {
      const { falling } = state;
      if (!falling) return 0;
      let { y } = falling;
      while (fits({ ...falling, y: y - 1 })) y--;
      return y;
    },
    hold(action: Held, down: boolean) {
      held[action] = down;
      if (!down || action === "down") return;
      held[action === "left" ? "right" : "left"] = false;
      repeat = REPEAT_AFTER;
      shift(action === "left" ? -1 : 1);
    },
    rotate() {
      const { falling } = state;
      if (!falling) return;
      const turn = (falling.turn + 1) % 4;
      adjusted(KICKS.some(([dx, dy]) => tryMove({ turn, x: falling.x + dx, y: falling.y + dy })));
    },
    drop() {
      if (!state.falling) return;
      tryMove({ y: this.landing() });
      land();
    },
    step(dt: number) {
      if (state.over) return;
      if (state.clearing.left > 0) {
        state.clearing.left -= dt;
        if (state.clearing.left > 0) return;
        const gone = new Set(state.clearing.rows);
        state.rows = state.rows.filter((_, i) => !gone.has(i));
        while (state.rows.length < ROWS) state.rows.push(Array<Block | null>(COLUMNS).fill(null));
        state.clearing = { rows: [], left: 0 };
        spawn();
        return;
      }
      if (held.left !== held.right) {
        repeat -= dt;
        while (repeat <= 0) {
          repeat += REPEAT;
          shift(held.left ? -1 : 1);
        }
      }
      const pace = Math.max(0.07, 0.75 * 0.82 ** (level() - 1));
      gravity += dt;
      if (gravity >= (held.down ? Math.min(SOFT_DROP, pace) : pace)) {
        gravity = 0;
        if (tryMove({ y: state.falling!.y - 1 })) grounded = 0;
      }
      if (fits({ ...state.falling!, y: state.falling!.y - 1 })) return;
      grounded += dt;
      if (grounded >= LOCK) {
        land();
        // La próxima pieza no baja rápido hasta volver a apretar.
        held.down = false;
      }
    },
  };
}
