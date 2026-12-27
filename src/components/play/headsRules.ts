// Reglas del fútbol de cabezas, sin 3D. Es un juego de costado: x va de arco a arco e y es la altura.

export const FIELD = { half: 6, goalHeight: 2.3, goalDepth: 1, ceiling: 6.4 };
export const BALL = 0.32;
export const HEAD = 0.62;
/** Alto del centro de la cabeza con los pies en el piso. */
export const HEAD_Y = 1.12;
export const MATCH = 60;
export const KICK_TIME = 0.26;

const GRAVITY = 14;
const PLAYER_GRAVITY = 24;
const JUMP = 8.8;
const RUN = 5.4;
const BOUNCE = 0.76;
const TOP_SPEED = 15;
const BODY = { radius: 0.36, y: 0.36 };
const POST = 0.1;
/** Festejo entre el gol y el saque. */
const CELEBRATION = 1.5;

export type Control = { left: boolean; right: boolean; jump: boolean; kick: boolean };
export type Player = {
  /** Hacia dónde ataca: 1 a la derecha, -1 a la izquierda. */
  side: 1 | -1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Lo que falta de la patada en curso; 0 si no patea. */
  kick: number;
  kicked: boolean;
};
type Ball = { x: number; y: number; vx: number; vy: number };

export const noControl = (): Control => ({ left: false, right: false, jump: false, kick: false });

const makePlayer = (side: 1 | -1): Player => ({ side, x: -side * 3, y: 0, vx: 0, vy: 0, kick: 0, kicked: false });

export function createHeadsRules(random: () => number = Math.random) {
  const state = {
    time: MATCH,
    /** Goles del que ataca a la derecha y del que ataca a la izquierda. */
    goals: [0, 0] as [number, number],
    over: false,
    /** Lo que falta del festejo; mientras tanto el reloj no corre. */
    pause: 0,
    ball: { x: 0, y: 4, vx: 0, vy: 0 } as Ball,
    players: [makePlayer(1), makePlayer(-1)] as [Player, Player],
  };

  const kickOff = (toward: number) => {
    Object.assign(state.players[0], makePlayer(1));
    Object.assign(state.players[1], makePlayer(-1));
    Object.assign(state.ball, { x: 0, y: 4, vx: toward * (0.8 + random() * 0.8), vy: 0 });
  };
  kickOff(random() < 0.5 ? 1 : -1);

  const movePlayer = (player: Player, control: Control, dt: number) => {
    const wanted = (Number(control.right) - Number(control.left)) * RUN;
    player.vx += (wanted - player.vx) * Math.min(1, dt * 14);
    player.x += player.vx * dt;
    const limit = FIELD.half - 0.35;
    player.x = Math.min(limit, Math.max(-limit, player.x));
    if (control.jump && player.y === 0) player.vy = JUMP;
    player.vy -= PLAYER_GRAVITY * dt;
    player.y = Math.max(0, player.y + player.vy * dt);
    if (player.y === 0) player.vy = Math.max(0, player.vy);
    player.kick = Math.max(0, player.kick - dt);
    if (control.kick && !player.kicked) player.kick = KICK_TIME;
    // Hay que soltar el botón para volver a patear.
    player.kicked = control.kick;
  };

  const separatePlayers = () => {
    const [a, b] = state.players;
    const overlap = HEAD * 1.7 - Math.abs(a.x - b.x);
    if (overlap <= 0 || Math.abs(a.y - b.y) > HEAD_Y + HEAD * 0.6) return;
    const push = (Math.sign(a.x - b.x) || -1) * (overlap / 2);
    a.x += push;
    b.x -= push;
  };

  /** Rebote contra un círculo que se mueve. */
  const bounceOff = (x: number, y: number, radius: number, vx: number, vy: number, bounce: number) => {
    const { ball } = state;
    const dx = ball.x - x;
    const dy = ball.y - y;
    const distance = Math.hypot(dx, dy) || 0.001;
    const overlap = radius + BALL - distance;
    if (overlap <= 0) return;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x += nx * overlap;
    ball.y += ny * overlap;
    const speed = (ball.vx - vx) * nx + (ball.vy - vy) * ny;
    if (speed >= 0) return;
    ball.vx -= (1 + bounce) * speed * nx;
    ball.vy -= (1 + bounce) * speed * ny;
  };

  const moveBall = (dt: number) => {
    const { ball, players } = state;
    ball.vy -= GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    for (const player of players) {
      bounceOff(player.x, player.y + HEAD_Y, HEAD, player.vx, player.vy, 0.7);
      bounceOff(player.x, player.y + BODY.y, BODY.radius, player.vx, player.vy, 0.4);
      const reachX = player.x + player.side * 0.6;
      if (player.kick > 0 && Math.hypot(ball.x - reachX, ball.y - (player.y + 0.4)) < BALL + 0.48) {
        ball.vx = player.side * (9 + random() * 1.5);
        ball.vy = 5.2 + random() * 1.6;
        player.kick = 0;
      }
    }

    // Arriba del arco la pelota rebota contra la pared inflable; por abajo entra.
    const side = Math.sign(ball.x);
    const wall = ball.y > FIELD.goalHeight ? FIELD.half : FIELD.half + FIELD.goalDepth;
    if (Math.abs(ball.x) > wall - BALL && ball.vx * side > 0 && !(ball.y > FIELD.goalHeight && Math.abs(ball.x) > FIELD.half + BALL)) {
      ball.x = side * (wall - BALL);
      ball.vx *= -BOUNCE;
    }
    if (Math.abs(ball.x) > FIELD.half && ball.y > FIELD.goalHeight - BALL) {
      ball.y = FIELD.goalHeight - BALL;
      ball.vy = -Math.abs(ball.vy) * 0.4;
    }
    for (const x of [-FIELD.half, FIELD.half]) bounceOff(x, FIELD.goalHeight, POST, 0, 0, BOUNCE);
    if (ball.y > FIELD.ceiling - BALL) {
      ball.y = FIELD.ceiling - BALL;
      ball.vy = -Math.abs(ball.vy) * BOUNCE;
    }
    if (ball.y < BALL) {
      ball.y = BALL;
      ball.vy = Math.abs(ball.vy) * BOUNCE;
      if (ball.vy < 0.7) ball.vy = 0;
      ball.vx *= 1 - 0.9 * dt;
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > TOP_SPEED) {
      ball.vx *= TOP_SPEED / speed;
      ball.vy *= TOP_SPEED / speed;
    }
  };

  return {
    state,
    step(dt: number, controls: [Control, Control]) {
      if (state.over) return;
      const celebrating = state.pause > 0;
      state.players.forEach((player, i) => movePlayer(player, celebrating ? noControl() : controls[i], dt));
      separatePlayers();
      moveBall(dt);
      if (celebrating) {
        state.pause -= dt;
        if (state.pause <= 0) {
          state.pause = 0;
          if (state.time === 0) state.over = true;
          else kickOff(state.ball.x > 0 ? 1 : -1);
        }
        return;
      }
      state.time = Math.max(0, state.time - dt);
      if (Math.abs(state.ball.x) > FIELD.half + BALL * 0.6 && state.ball.y < FIELD.goalHeight) {
        state.goals[state.ball.x > 0 ? 0 : 1]++;
        state.pause = CELEBRATION;
      } else if (state.time === 0) state.over = true;
    },
  };
}

type State = ReturnType<typeof createHeadsRules>["state"];

/** La computadora: decide unas pocas veces por segundo, para que se le pueda ganar. */
export function createRival(index: 0 | 1, random: () => number = Math.random) {
  let control = noControl();
  let wait = 0;
  return (state: State, dt: number): Control => {
    wait -= dt;
    if (wait > 0) return control;
    wait = 0.1 + random() * 0.1;
    const me = state.players[index];
    const { ball } = state;
    // Todo se mide hacia adelante: positivo es más cerca del arco rival.
    const ahead = (ball.x - me.x) * me.side;
    const near = Math.abs(ball.x - me.x);
    const mine = ball.x * me.side < 1.2;
    // Con la pelota lejos espera en su mitad; si no, se para apenas atrás de ella.
    const target = mine || ball.vx * me.side < -2 ? ball.x + ball.vx * 0.18 - me.side * 0.55 : -me.side * 2.2;
    const gap = target - me.x;
    const lost = ahead < -0.1;
    control = {
      left: gap < -0.22,
      right: gap > 0.22,
      jump: (near < 1.25 && ball.y > 1.7 && ball.y < 3.6 && random() < 0.55) || (lost && near < 1.3 && ball.y < 1.4),
      kick: !me.kicked && ahead > 0 && near < 1.3 && ball.y < 1.5 && random() < 0.65,
    };
    return control;
  };
}
