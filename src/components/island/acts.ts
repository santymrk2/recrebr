import * as THREE from "three";
import { FOLDING_CARDS } from "./models";

// Lo que hace cada juego cuando lo tocan. Mueve las piezas que models.ts separó con
// `k.part`: siempre arranca y termina en la pose de reposo, así se corta en cualquier momento.

/** Mueve una pieza desde su reposo, en los ejes con los que se la armó. */
type Mover = {
  move: (x: number, y: number, z: number) => Mover;
  turn: (x: number, y: number, z: number) => Mover;
  size: (scale: number) => Mover;
};
type Script = {
  seconds: number;
  /** `t` en segundos. Con `t` = 0 tiene que quedar todo quieto. */
  play: (part: (name: string) => Mover, t: number) => void;
};

/** Un juego listo para actuar: `pose(0)` es el reposo. */
export type Act = { seconds: number; pose: (time: number) => void };

const { lerp, smoothstep } = THREE.MathUtils;
const PI = Math.PI;
/** De 0 a 1 entre `from` y `to` segundos, arrancando y frenando suave. */
const ease = (t: number, from: number, to: number) => smoothstep(t, from, to);
/** Va y vuelve: 0, 1 entre `up` y `down`, y 0 de nuevo. */
const hold = (t: number, from: number, up: number, down: number, to: number) => ease(t, from, up) * (1 - ease(t, down, to));
/** Un salto de 0 a 1 y a 0 entre `from` y `to`. */
const hop = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * PI));
/** Saltitos seguidos de `every` segundos. */
const hops = (t: number, from: number, to: number, every: number) =>
  t <= from || t >= to ? 0 : Math.abs(Math.sin(((t - from) / every) * PI)) * hold(t, from, from + 0.1, to - 0.1, to);
/** Temblor que se apaga. */
const wobble = (t: number, from: number, speed: number, fade: number) =>
  t <= from ? 0 : Math.sin((t - from) * speed) * Math.exp(-(t - from) * fade);
/** Punto `t` del recorrido en curva entre dos lugares. */
const arc = (t: number, from: readonly number[], to: readonly number[], height: number) =>
  [lerp(from[0], to[0], t), lerp(from[1], to[1], t) + Math.sin(t * PI) * height, lerp(from[2], to[2], t)] as const;
/** Avance parejo de 0 a 1 entre dos momentos, para lo que vuela. */
const ramp = (t: number, from: number, to: number) => THREE.MathUtils.clamp((t - from) / (to - from), 0, 1);

type Part = Parameters<Script["play"]>[0];
/** Festeja: saltos con los brazos sacudiéndose. */
const cheer = (part: Part, name: string, t: number, from: number, to: number, height = 0.14) => {
  part(name).move(0, hops(t, from, to, 0.38) * height, 0);
  const swing = Math.sin((t - from) * 16) * 0.35 * hold(t, from, from + 0.15, to - 0.2, to);
  part(`${name}.left`).turn(0, 0, swing);
  part(`${name}.right`).turn(0, 0, -swing);
};

const scripts: Record<string, Script> = {
  sumo: {
    seconds: 2.7,
    play(part, t) {
      // Toman carrera, chocan panza con panza y uno termina sentado.
      const back = hold(t, 0, 0.45, 0.5, 0.72);
      const hit = hold(t, 0.68, 0.76, 0.8, 1.1);
      const fall = hold(t, 0.76, 1.2, 1.7, 2.4);
      const stomp = hops(t, 0, 0.7, 0.18) * 0.04;
      part("near").move(0, stomp, -back * 0.24 + hit * 0.06).turn(-back * 0.12 + hit * 0.15, 0, Math.sin(t * 14) * 0.05 * back);
      part("far").move(0, stomp + hop(t, 0.76, 1.2) * 0.12, back * 0.24 + fall * 0.08).turn(back * 0.12 + fall * 0.45, 0, wobble(t, 1.2, 14, 3) * 0.12);
    },
  },
  torpedo: {
    seconds: 2.6,
    play(part, t) {
      // Carrera de los dos equipos: van hasta el borde y vuelven.
      for (const [name, reach, delay] of [["blue", 0.26, 0], ["yellow", 0.4, 0.08]] as const) {
        const run = hold(t, delay, 1.1 + delay, 1.4, 2.5);
        const pace = hops(t, delay, 2.5, 0.17);
        part(name).move(run * reach, pace * 0.05, 0).turn(0, Math.sin(t * 9) * 0.03 * Math.min(pace * 4, 1), Math.sin(t * 18) * 0.035 * Math.min(pace * 4, 1));
      }
    },
  },
  "gel-blaster": {
    seconds: 2.2,
    play(part, t) {
      let recoil = 0;
      for (let i = 0; i < 3; i++) {
        const from = 0.3 + i * 0.4;
        const fly = ramp(t, from, from + 0.5);
        recoil += hop(t, from, from + 0.18);
        part(`shot${i}`).move(0, -fly * fly * 0.18, fly * 0.95).size(fly > 0 && fly < 1 ? 1 : 0);
      }
      part("player").move(0, 0, -recoil * 0.025).turn(-recoil * 0.09, Math.sin(t * 3) * 0.12 * hold(t, 0, 0.4, 1.6, 2.1), 0);
    },
  },
  "jenga-xl": {
    seconds: 3,
    play(part, t) {
      // Saca la pieza, la torre tambalea y no se cae.
      const out = hold(t, 0.1, 0.7, 2.1, 2.7);
      const sway = wobble(t, 0.6, 9, 1.6);
      part("piece").move(0, hop(t, 0.6, 2.3) * 0.1, out * 0.36);
      part("top").move(sway * 0.02, 0, 0).turn(sway * 0.05, 0, sway * 0.11);
      part("player.right").turn(-0.5 * out, 0, 0);
      cheer(part, "fan", t, 1.5, 2.8, 0.1);
    },
  },
  "balance-xl": {
    seconds: 3.2,
    play(part, t) {
      const settle = 1 - ease(t, 2.4, 3.2);
      const swing = Math.sin(t * 6) * 0.24 * Math.exp(-t * 0.7) * settle;
      const side = Math.sin(t * 4.3) * 0.12 * Math.exp(-t * 0.7) * settle;
      for (const name of ["rope", "tray"]) part(name).turn(side, 0, swing);
      part("player").turn(-hold(t, 0.05, 0.4, 1.4, 2.2) * 0.16, 0, 0);
      part("player.right").turn(-hold(t, 0.05, 0.4, 1.4, 2.2) * 0.7, 0, 0);
    },
  },
  "4-en-linea": {
    seconds: 2.8,
    play(part, t) {
      // La ficha cae hasta el lugar libre de su columna, rebota y festejan.
      const drop = 0.1 + 0.075 + 2.5 * 0.17;
      const fall = Math.min(1, ramp(t, 0.35, 0.72) ** 2);
      const bounce = Math.abs(Math.sin(Math.max(0, t - 0.72) * 13)) * Math.exp(-Math.max(0, t - 0.72) * 7) * 0.1;
      // Vuelve a aparecer arriba para la próxima.
      const again = t > 2.45;
      part("chip").move(0, again ? 0 : -drop * fall + (fall === 1 ? bounce : 0), 0).size(again ? ease(t, 2.45, 2.75) : 1 - ease(t, 2.25, 2.45));
      part("player.left").turn(hold(t, 0.1, 0.35, 0.5, 0.8) * 0.35, 0, 0);
      cheer(part, "player", t, 0.95, 2.4, 0.1);
      part("rival").turn(hold(t, 0.9, 1.2, 2, 2.5) * 0.18, 0, 0);
    },
  },
  "quien-soy": {
    seconds: 3,
    play(part, t) {
      // Descarta retratos de a uno y los vuelve a levantar.
      FOLDING_CARDS.forEach((card, i) => {
        const from = 0.15 + i * 0.22;
        part(`card${card}`).turn(-1.05 * hold(t, from, from + 0.28, 2.2 + i * 0.06, 2.6 + i * 0.06), 0, 0);
      });
      part("player.left").turn(-0.35 * hops(t, 0.1, 1.5, 0.22), 0, 0);
      cheer(part, "rival", t, 1.4, 2.4, 0.08);
    },
  },
  "basquet-pileta": {
    seconds: 2.6,
    play(part, t) {
      // Volcada: sube, emboca y la pelota le vuelve desde el agua.
      const [hand, rim, water] = [[0, 0, 0], [0.48, 0.02, -0.2], [0.48, -0.78, -0.2]];
      const place = t < 0.75 ? arc(ramp(t, 0.15, 0.75), hand, rim, 0.32) : t < 1.15 ? arc(ramp(t, 0.75, 1.15) ** 1.6, rim, water, 0) : arc(ramp(t, 1.45, 2.3), water, hand, 0.25);
      part("ball").move(...place).turn(0, 0, -t * 7 * (1 - ease(t, 2.2, 2.6)));
      part("player").move(0, hop(t, 0, 0.8) * 0.22 - hold(t, 0.7, 1, 1.4, 2.2) * 0.2, 0);
      cheer(part, "fan", t, 0.9, 2.3, 0.12);
    },
  },
  "voley-pileta": {
    seconds: 3.1,
    play(part, t) {
      const [near, far] = [[0, 0, 0], [0.24, -0.12, 0.52]];
      const legs = [[near, far], [far, near], [near, far], [far, near]];
      const leg = Math.min(3, Math.floor(t / 0.75));
      const at = ramp(t, leg * 0.75, (leg + 1) * 0.75);
      part("ball").move(...arc(at, legs[leg][0], legs[leg][1], 0.26)).turn(t * 5 * (1 - ease(t, 2.7, 3.1)), 0, 0);
      part("near").move(0, (hop(t, 1.25, 1.75) + hop(t, 2.75, 3.1)) * 0.14, 0);
      part("far").move(0, (hop(t, 0.5, 1) + hop(t, 2, 2.5)) * 0.16, 0);
    },
  },
  "arco-pileta": {
    seconds: 2.6,
    play(part, t) {
      // Tiro al ángulo: el arquero se tira y no llega.
      const [hand, net, water] = [[0, 0, 0], [0.22, -0.2, -0.7], [0.18, -0.6, -0.56]];
      const place = t < 0.7 ? arc(ramp(t, 0.25, 0.7), hand, net, 0.14) : t < 1.15 ? arc(ramp(t, 0.7, 1.15), net, water, 0) : arc(ramp(t, 1.4, 2.35), water, hand, 0.4);
      part("ball").move(...place).turn(-t * 8 * (1 - ease(t, 2.2, 2.6)), 0, 0);
      const dive = hold(t, 0.3, 0.65, 1, 1.7);
      part("keeper").move(-dive * 0.16, dive * 0.12, 0).turn(0, 0, dive * 0.75);
      cheer(part, "player", t, 0.8, 2.1, 0.12);
    },
  },
  "tejo-pileta": {
    seconds: 2.7,
    play(part, t) {
      // El tejo cae en el centro y el blanco se hamaca en el agua.
      const [hand, bull] = [[0, 0, 0], [0.22, -0.34, 0.18]];
      const place = t < 1.6 ? arc(ramp(t, 0.15, 0.75), hand, bull, 0.28) : arc(ramp(t, 1.75, 2.5), bull, hand, 0.35);
      const flat = hold(t, 0.5, 0.75, 1.7, 2.3);
      part("disc").move(...place).turn(-0.5 * flat, Math.sin(ramp(t, 0.15, 0.75) * PI) * 2, -0.48 * flat);
      const rock = wobble(t, 0.74, 9, 1.9) * (1 - ease(t, 2.2, 2.7));
      part("target").move(0, -Math.abs(rock) * 0.04, 0).turn(rock * 0.09, 0, rock * 0.12);
      cheer(part, "player", t, 0.85, 2.3, 0.12);
      cheer(part, "fan", t, 1, 2.4, 0.1);
    },
  },
  "dinos-inflables": {
    seconds: 3,
    play(part, t) {
      // Baile: saltan en ola, se bambolean y dan una vuelta.
      for (let i = 0; i < 4; i++) {
        const from = i * 0.12;
        const dance = hold(t, from, from + 0.2, 2.5, 2.9);
        part(`dino${i}`)
          .move(0, hops(t, from, 2.9, 0.42) * 0.17, 0)
          .turn(Math.sin(t * 7.5 + i) * 0.07 * dance, ease(t, 1.1 + from, 1.9 + from) * PI * 2, Math.sin(t * 7.5 + i * 0.6) * 0.14 * dance);
      }
    },
  },
  "combo-a-medida": {
    seconds: 2.8,
    play(part, t) {
      const open = hold(t, 0.25, 0.6, 1.8, 2.3);
      const shake = hold(t, 0, 0.1, 0.2, 0.3);
      part("lid").move(0, open * 0.5, 0).turn(-open * 0.3, 0, Math.sin(t * 40) * 0.03 * shake + open * 0.18);
      for (let i = 0; i < 4; i++) {
        const fly = ramp(t, 0.35 + i * 0.09, 1.5 + i * 0.09);
        const angle = i * 1.7 + 0.5;
        part(`gift${i}`)
          .move(Math.cos(angle) * fly * 0.75, Math.sin(fly * PI) * 0.95 - fly * 0.5, Math.sin(angle) * fly * 0.75)
          .size(fly > 0 ? 1 - ease(fly, 0.85, 1) : 0);
      }
    },
  },
  hyperfutbol: {
    seconds: 2.6,
    play(part, t) {
      const run = hold(t, 0, 0.3, 2.2, 2.6);
      part("ball").move(Math.sin(t * 4.5) * 0.36 * run, hops(t, 0.1, 2.5, 0.35) * 0.22, Math.sin(t * 3) * 0.14 * run).turn(0, 0, -Math.sin(t * 4.5) * 3 * run);
      part("left").move(0, hops(t, 0.2, 2.4, 0.5) * 0.12, Math.sin(t * 4.5) * 0.1 * run);
      part("right").move(0, hops(t, 0.45, 2.4, 0.5) * 0.12, -Math.sin(t * 4.5) * 0.1 * run);
    },
  },
  "laser-shot": {
    seconds: 2.4,
    play(part, t) {
      let shots = 0;
      for (let i = 0; i < 3; i++) shots += hop(t, 0.25 + i * 0.4, 0.45 + i * 0.4);
      const calm = 1 - ease(t, 1.9, 2.4);
      part("shooter").move(0, 0, -shots * 0.03).turn(-shots * 0.08, 0, 0);
      part("beam").size(1 + shots * 0.5);
      // Le acertaron: el sensor lo sacude y salta.
      part("rival").move(0, hop(t, 1.15, 1.55) * 0.12, 0).turn(wobble(t, 0.3, 15, 1.4) * -0.14 * calm, wobble(t, 1.15, 9, 2) * 0.5 * calm, 0);
    },
  },
  "burbu-futbol": {
    seconds: 2.4,
    play(part, t) {
      const charge = hold(t, 0.1, 0.55, 0.58, 0.95);
      const bounce = hop(t, 0.58, 1.1);
      const roll = wobble(t, 0.6, 9, 2) * (1 - ease(t, 2, 2.4));
      part("left").move(charge * 0.1 - bounce * 0.12, bounce * 0.2, 0).turn(0, 0, -charge * 0.25 + roll * 0.35);
      part("right").move(-charge * 0.1 + bounce * 0.12, bounce * 0.24, 0).turn(0, 0, charge * 0.25 - roll * 0.4);
      part("ball").move(0, hops(t, 0.6, 2.2, 0.4) * 0.16, 0);
    },
  },
  gladiadores: {
    seconds: 2.5,
    play(part, t) {
      const fight = hold(t, 0, 0.2, 1.3, 1.6);
      const lose = hold(t, 1.2, 1.6, 1.8, 2.4);
      part("left").turn(0, Math.sin(t * 11) * 0.45 * fight, 0).move(0, hops(t, 1.6, 2.4, 0.4) * 0.08, 0);
      part("right").turn(-lose * 0.35, Math.sin(t * 11 + 1) * 0.45 * fight, wobble(t, 1.3, 14, 2.5) * 0.2);
    },
  },
  "toro-mecanico": {
    seconds: 3,
    play(part, t) {
      const on = hold(t, 0, 0.4, 2.4, 3);
      part("bull").turn(Math.sin(t * 5) * 0.12 * on, Math.sin(t * 2.6) * 0.9 * on, Math.sin(t * 8) * 0.26 * on);
    },
  },
  "carrera-de-obstaculos": {
    seconds: 2,
    play(part, t) {
      cheer(part, "runner", t, 0.1, 1.9, 0.26);
    },
  },
  "futbol-pool": {
    seconds: 2.5,
    play(part, t) {
      const roll = ramp(t, 0.2, 0.5);
      const back = 1 - ease(t, 1.7, 2.4);
      part("cue").move(roll * 0.36 * back, 0, -roll * 0.05 * back).turn(0, 0, -roll * 4 * back);
      const spread = (1 - (1 - ramp(t, 0.5, 1.1)) ** 2) * back;
      [[0.05, 0.02], [0.08, -0.2], [0.08, 0.2], [0.12, -0.14], [0.14, 0], [0.12, 0.14]].forEach(([x, z], i) => part(`ball${i}`).move(x * spread, 0, z * spread));
    },
  },
  "plaza-blanda": {
    seconds: 2.4,
    play(part, t) {
      // Se tira por el tobogán y vuelve a aparecer arriba.
      const slide = ramp(t, 0.35, 1.05) ** 1.5;
      const again = t > 1.9;
      part("kid")
        .move(0, again ? 0 : hop(t, 0, 0.35) * 0.12 - slide * 0.68, again ? 0 : ease(t, 0.1, 0.4) * 0.3 + slide * 0.85)
        .size(again ? ease(t, 1.9, 2.25) : 1 - ease(t, 1.6, 1.85));
    },
  },
  kermesse: {
    seconds: 2.9,
    play(part, t) {
      // El aro vuela, emboca en un lápiz y vuelve a la mano.
      const [hand, tip, base] = [[0, 0, 0], [0.13, 0.04, -0.58], [0.13, -0.1, -0.54]];
      const place = t < 0.85 ? arc(ramp(t, 0.2, 0.85), hand, tip, 0.34) : t < 1.7 ? arc(ramp(t, 0.85, 1.05), tip, base, 0) : arc(ramp(t, 1.8, 2.6), base, hand, 0.4);
      part("ring").move(...place).turn(0, Math.sin(ramp(t, 0.2, 0.85) * PI) * 2, 0);
      part("player.right").turn(-0.7 * hop(t, 0, 0.5), 0, 0);
      part("balls").move(0, hops(t, 0, 2.8, 0.45) * 0.09, 0);
      cheer(part, "player", t, 1, 2.3, 0.12);
    },
  },
  "animacion-y-desafios-por-equipos": {
    seconds: 2.8,
    play(part, t) {
      // La ronda gira para un lado y para el otro mientras el pato salta.
      part("round").move(0, hops(t, 0, 2.7, 0.34) * 0.06, 0).turn(0, Math.sin(ramp(t, 0, 2.7) * PI * 2) * 0.55, 0);
      const jump = hops(t, 0.1, 2.6, 0.5);
      part("duck").move(0, jump * 0.13, 0).turn(0, 0, Math.sin(t * 6.3) * 0.12 * hold(t, 0.1, 0.4, 2.2, 2.6));
      part("horn").size(1 + jump * 0.2);
    },
  },
};

/** Los juegos sin animación propia: salta quien esté jugando. */
const anyGame: Script = { seconds: 2, play: (part, t) => cheer(part, "kid", t, 0.1, 1.9, 0.16) };

/** El modelo entero se achata y rebota apenas se lo toca; lo demás empieza en el medio. */
const TAP = 0.5;
const LEAD = 0.18;

export function createAct(gameId: string, model: THREE.Object3D, parts: Map<string, THREE.Object3D>): Act {
  const script = Object.prototype.hasOwnProperty.call(scripts, gameId) ? scripts[gameId] : anyGame;
  const rest = new Map([...parts].map(([name, part]) => [name, {
    part, position: part.position.clone(), quaternion: part.quaternion.clone(), scale: part.scale.clone(),
  }]));
  const offset = new THREE.Vector3();
  const euler = new THREE.Euler();
  const spin = new THREE.Quaternion();

  const mover = (name: string): Mover => {
    const target = rest.get(name);
    const self: Mover = {
      move(x, y, z) {
        target?.part.position.add(offset.set(x, y, z).multiply(target.scale).applyQuaternion(target.quaternion));
        return self;
      },
      turn(x, y, z) {
        target?.part.quaternion.multiply(spin.setFromEuler(euler.set(x, y, z)));
        return self;
      },
      size(scale) {
        // Con escala 0 no hay sombra ni luz que calcular: directamente no se dibuja.
        if (target) target.part.visible = scale > 0.001;
        target?.part.scale.multiplyScalar(Math.max(scale, 0.001));
        return self;
      },
    };
    return self;
  };

  const act: Act = {
    seconds: script.seconds + LEAD,
    pose(time) {
      rest.forEach(({ part, position, quaternion, scale }) => {
        part.position.copy(position);
        part.quaternion.copy(quaternion);
        part.scale.copy(scale);
      });
      const squash = time > 0 && time < TAP ? Math.sin((time / TAP) * PI * 2) * (1 - time / TAP) : 0;
      model.scale.set(1 + squash * 0.09, 1 - squash * 0.16, 1 + squash * 0.09);
      script.play(mover, Math.max(0, time - LEAD));
    },
  };
  act.pose(0);
  return act;
}
