import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CategoryId } from "@/lib/config/types";
import { mix, mute, type Kit, type Vec } from "./kit";

// Una miniatura por juego, armada con piezas simples. Los que tienen foto en
// public/games/ copian sus formas y colores; el resto usa los de la categoría. Ocupan un círculo de
// radio 1 apoyado en y = 0 y miran hacia +z. Lo que va con `k.part` (o `rig`, en las
// personas) se mueve al tocar el juego: cómo, está en acts.ts. La clave es el id del juego; un
// juego nuevo cargado en /admin usa el modelo genérico de más abajo.

const PI = Math.PI;
// Colores reales de los inflables y juegos de B&R, tomados de sus fotos.
const NEON = "#e6ee2b";
const FLOAT_ORANGE = "#ff9416";
const FLOAT_BLUE = "#1f6fd6";
const SUMO_YELLOW = "#d6a53c";
/** Fichas del 4 en línea. */
const CHIP_RED = "#d63a30";

/** Pileta con borde de piedra; el agua queda en y ≈ 0,18. */
function pool(k: Kit) {
  const water = new THREE.CircleGeometry(0.93, 48).rotateX(-PI / 2);
  k.add(water, "#35b9dd", [0, 0.18, 0], undefined, undefined, "water");
  const rim = new THREE.LatheGeometry(
    [[1.075, 0], [1.075, 0.21], [1.05, 0.235], [0.935, 0.235], [0.92, 0.215], [0.92, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)),
    56,
  );
  k.add(rim, "#efe3d0", [0, 0, 0]);
  k.ring(0.925, 0.012, "#1c7fa6", [0, 0.2, 0]);
}

/** Jugador con el agua a la cintura. */
function swimmer(k: Kit, x: number, z: number, facing: number, hands?: [Vec, Vec], jump = 0, rig?: string) {
  const scale = 1.05;
  k.person([x, -0.08 + jump, z], facing, "", "up", scale, { bare: true, wading: !jump, shorts: "#22252e", hands, rig });
  k.ring(0.13, 0.009, "#e8fbff", [x, 0.184, z]);
  k.ring(0.19, 0.006, "#c9f3fb", [x, 0.182, z]);
}

export function basketball(k: Kit, radius: number, position: Vec) {
  k.ball(radius, "#e8641f", position);
  for (const turn of [[0, 0, 0], [PI / 2, 0, 0], [0, 0, PI / 2]] as Vec[]) k.ring(radius * 0.985, radius * 0.045, "#2b1a0b", position, turn);
}

/** Mesa baja blanca, como las de los juegos de madera. */
function table(k: Kit, width: number, depth: number, height: number) {
  k.box([width, 0.05, depth], "#ffffff", [0, height - 0.025, 0], undefined, 0.02);
  k.box([width * 0.86, height - 0.04, depth * 0.8], "#e6e4e0", [0, (height - 0.04) / 2, 0], undefined, 0.02);
}

const PHI = (1 + Math.sqrt(5)) / 2;
/** Los doce gajos negros de una pelota de fútbol, y para dónde queda el de al lado. */
const PATCHES = [-1, 1].flatMap((a) => [-PHI, PHI].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]]))
  .map((spot) => new THREE.Vector3(...spot).normalize());

export function football(k: Kit, radius: number, position: Vec, color = "#ffffff", patch = k.palette.dark) {
  // Más lisa que las demás: los gajos van pegados.
  k.add(new THREE.SphereGeometry(radius, 22, 15), color, position);
  k.at(position, 0, 1, () => {
    for (const up of PATCHES) {
      const near = PATCHES.filter((other) => other !== up && other.dot(up) > 0.4);
      // Pentágono pegado a la pelota, con las puntas hacia los gajos vecinos.
      const side = near[0].clone().addScaledVector(up, -near[0].dot(up)).normalize().negate();
      const { x, y, z } = new THREE.Euler().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up)),
      );
      k.add(new THREE.SphereGeometry(radius * 1.022, 5, 2, 0, PI * 2, 0, 0.4), patch, [0, 0, 0], [x, y, z]);
      // Costuras de punta a punta.
      for (const other of near) {
        if (up.x + up.y * 3 + up.z * 7 > other.x + other.y * 3 + other.z * 7) continue;
        const point = (t: number) => up.clone().lerp(other, t).normalize().multiplyScalar(radius * 1.008).toArray() as Vec;
        k.limb(point(0.36), point(0.64), Math.min(radius * 0.025, 0.012), patch);
      }
    }
  });
}

/** Cuáles de las siete rayitas prende cada número: arriba, medio, abajo, izquierda y derecha. */
const DIGITS: Record<string, string> = { "0": "tblLrR", "1": "rR", "2": "tmbrL", "5": "tmblR" };

/** Número pintado sobre algo acostado, que se lee desde +z. */
function digits(k: Kit, text: string, size: number, color: string, [x, y, z]: Vec) {
  const wide = size * 0.52;
  const line = size * 0.17;
  [...text].forEach((digit, i) => {
    const left = x + (i - (text.length - 1) / 2) * size * 0.8;
    for (const bar of DIGITS[digit]) {
      if ("tmb".includes(bar)) k.box([wide, 0.006, line], color, [left, y, z + "tmb".indexOf(bar) * (size / 2) - size / 2], undefined, 0.002);
      else k.box([line, 0.006, size / 2 + line], color, [left + ("lL".includes(bar) ? -1 : 1) * (wide - line) / 2, y, z + ("lr".includes(bar) ? -1 : 1) * size / 4], undefined, 0.002);
    }
  });
}

const DINO_BLACK = "#17131a";

export function dinoLeg(k: Kit, body: string, spot: string, side: number) {
  k.limb([side * 0.1, 0.36, 0], [side * 0.12, 0.13, 0.01], 0.105, body);
  k.patches([side * 0.115, 0.22, 0.005], [0.113, 0.2, 0.113], [spot, spot, DINO_BLACK], 36, 0.027, (n) => n.x * side > -0.45);
  k.ball(0.085, body, [side * 0.12, 0.05, 0.05], [1, 0.62, 1.45]);
  for (const toe of [-1, 0, 1]) k.ball(0.026, DINO_BLACK, [side * 0.12 + toe * 0.045, 0.035, 0.165], [0.8, 0.8, 1.5]);
}

/** Traje inflable de T-Rex sin las patas (dinoLeg), con la boca abierta hacia arriba. */
export function dinoBody(k: Kit, body: string, spot: string, arms: number) {
  const black = DINO_BLACK;
  const tongue = "#f0305c";
  for (const side of [-1, 1]) {
    // Brazos cortos con garras.
    const hand: Vec = [side * 0.2, 0.66 + arms, 0.2];
    k.limb([side * 0.15, 0.68, 0.06], hand, 0.042, body);
    for (const claw of [-1, 1]) k.ball(0.018, black, [hand[0] + claw * 0.02, hand[1] + 0.02, hand[2] + 0.045], [0.7, 0.7, 1.6]);
  }
  k.ball(0.225, body, [0, 0.46, 0], [0.95, 1.05, 0.95]);
  k.limb([0, 0.5, 0], [0, 0.72, 0.01], 0.17, body);
  k.limb([0, 0.74, 0.01], [0, 0.93, 0.02], 0.13, body);
  // Ventanita por donde mira la persona.
  k.ball(0.09, "#3a3640", [0, 0.785, 0.092], [0.95, 0.62, 0.68]);
  // Costura de la panza y rayones finos en los costados y el cuello.
  k.limb([0, 0.3, 0.205], [0, 0.72, 0.18], 0.005, black);
  const scratch = (radius: number, y: number, angle: number, rise: number) => {
    const point = (turn: number, up: number): Vec => [Math.sin(angle + turn) * radius, y + up, Math.cos(angle + turn) * radius];
    k.limb(point(0, 0), point(0.32, rise), 0.0055, black);
    k.limb(point(0.32, rise), point(0.6, rise * 1.35), 0.004, black);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) scratch(0.176, 0.52 + i * 0.05, side < 0 ? -1.35 : 0.65, (side < 0 ? -1 : 1) * 0.04);
    for (let i = 0; i < 3; i++) scratch(0.137, 0.78 + i * 0.05, side < 0 ? -1.9 : 1.2, (side < 0 ? 1 : -1) * 0.03);
  }
  // Lomo manchado, más cargado abajo, y la cola también.
  k.patches([0, 0.62, -0.01], [0.175, 0.3, 0.175], [spot, black, spot], 34, 0.029, (n) => n.z < -0.1);
  k.patches([0, 0.46, 0], [0.216, 0.238, 0.216], [spot, spot, black], 44, 0.029, (n) => n.z < 0.35 && n.y < 0.35);
  // Cola hasta el piso.
  k.tube([[0, 0.38, -0.12], [0.02, 0.22, -0.32], [0.08, 0.1, -0.5]], 0.09, body);
  k.limb([0.08, 0.1, -0.5], [0.17, 0.06, -0.68], 0.045, body);

  // Cabeza: mandíbulas separadas, interior negro, lengua y dientes.
  k.at([0, 1.0, 0.03], 0, 1, () => {
    k.ball(0.135, body, [0, 0.02, -0.03], [1, 1.1, 1]);
    k.ball(0.12, "#4d0a17", [0, 0.05, 0.07], [0.88, 1, 0.95]);
    const jaw = (tilt: number, up: number) =>
      k.at([0, 0, 0], [tilt, 0, 0], 1, () => {
        k.add(new THREE.CapsuleGeometry(0.09, 0.17, 8, 20).rotateX(PI / 2), body, [0, up * 0.035, 0.16], undefined, [1.25, 0.62, 1]);
        k.add(new THREE.CapsuleGeometry(0.075, 0.16, 6, 16).rotateX(PI / 2), up > 0 ? black : tongue, [0, -up * 0.012, 0.165], undefined, [1.2, 0.45, 1]);
        for (let i = 0; i < 13; i++) {
          const around = (i / 12) * PI;
          const x = Math.cos(around) * 0.1;
          const z = i === 0 || i === 12 ? 0.14 : 0.22 + Math.sin(around) * 0.082;
          k.add(new THREE.ConeGeometry(0.013, 0.042, 6), "#fffdf5", [x, -up * 0.03, z], [up > 0 ? PI : 0, 0, 0]);
        }
        if (up < 0) return;
        for (const side of [-1, 1]) {
          k.limb([side * 0.075, 0.125, 0.05], [side * 0.1, 0.105, 0.13], 0.02, body);
          k.ball(0.034, "#ffe14a", [side * 0.092, 0.075, 0.085]);
          k.ball(0.018, black, [side * 0.112, 0.087, 0.095]);
          k.ball(0.011, black, [side * 0.04, 0.07, 0.285]);
        }
      });
    jaw(-0.98, 1);
    jaw(-0.06, -1);
  });
}

/** Pliegues de tela acolchada, más marcados abajo. */
function creased(geometry: THREE.BufferGeometry) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(z, x);
    const fold = Math.sin(angle * 8 + Math.sin(y * 9) * 1.4) * 0.6 + Math.sin(angle * 5 - y * 14) * 0.4;
    const size = 1 + fold * 0.035 * THREE.MathUtils.smoothstep(0.9 - y, 0.05, 0.45);
    position.setXYZ(i, x * size, y, z * size);
  }
  // Sin la costura: así las normales quedan continuas en toda la vuelta.
  const smooth = mergeVertices(geometry.deleteAttribute("uv").deleteAttribute("normal"), 1e-4);
  smooth.computeVertexNormals();
  return smooth;
}

/** Montículo tapado con tela de camuflaje arrugada: las manchas son de la tela. */
function camouflage(k: Kit, center: Vec, radii: Vec, camo: THREE.Color[]) {
  const geometry = new THREE.SphereGeometry(1, 76, 28, 0, PI * 2, 0, PI / 2 + 0.1);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  const shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(position, i);
    const fold = Math.sin(x * 9 + y * 5) * Math.sin(z * 8 - y * 6) + Math.sin(x * 17 + z * 13) * 0.4;
    point.multiplyScalar(1 + fold * 0.045).toArray(position.array, i * 3);
  }
  geometry.computeVertexNormals();
  k.soft(() => {
    const { position: at, color } = k.add(geometry, "#ffffff", center, undefined, radii).attributes;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i) * 10, at.getY(i) * 13, at.getZ(i) * 10];
      const blot = (seed: number) =>
        Math.sin(x * 1.1 + seed + Math.sin(z * 1.7 + seed * 2)) + Math.sin(z * 1.3 - seed * 3 + Math.sin(y * 1.9 + x * 0.8)) + Math.sin(y * 1.5 + seed + x * 0.6);
      shade.copy(camo[0]);
      for (const [seed, from, spot] of [[3, 0.75, 3], [1, 0.45, 1], [5, 1.15, 2]]) {
        shade.lerp(camo[spot], THREE.MathUtils.smoothstep(blot(seed), from, from + 0.22));
      }
      // Sin elegir, la isla entera va en gris.
      const gray = k.isMuted ? new THREE.Color(mute(`#${shade.getHexString()}`)) : shade;
      color.setXYZ(i, gray.r, gray.g, gray.b);
    }
  });
}

/** Traje de sumo acolchado con capucha; adentro va una persona. */
export function sumoSuit(k: Kit, z: number, facing: number, hands: [Vec, Vec], suit = SUMO_YELLOW) {
  const trim = "#1d1a18";
  const skin = facing ? "#c98a5c" : "#f0b98d";
  k.at([0, 0.06, z], [0.16, facing, 0], 1, () => k.soft(() => {
    for (const side of [-1, 1]) {
      k.limb([side * 0.14, 0.32, 0], [side * 0.18, 0.08, side * 0.1], 0.062, skin);
      k.limb([side * 0.18, 0.13, side * 0.1], [side * 0.18, 0.07, side * 0.1], 0.066, trim);
      k.ball(0.075, trim, [side * 0.18, 0.035, side * 0.1 + 0.04], [0.9, 0.6, 1.6]);
      const [x, y, reach] = hands[side < 0 ? 0 : 1];
      const elbow: Vec = [side * 0.42, (0.76 + y) / 2, reach * 0.4];
      k.limb([side * 0.24, 0.76, 0], elbow, 0.105, suit);
      k.limb(elbow, [x * 0.85 + elbow[0] * 0.15, y, reach * 0.85], 0.09, suit);
      k.limb([x, y, reach * 0.88], [x, y, reach], 0.05, skin);
    }
    // Cuerpo de pera con la costura al frente y el borde negro abajo.
    const profile = [[0, 0.2], [0.26, 0.21], [0.37, 0.3], [0.4, 0.42], [0.37, 0.58], [0.29, 0.74], [0.2, 0.85], [0.12, 0.9], [0, 0.91]];
    const curve = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
    k.add(creased(new THREE.LatheGeometry(curve.getPoints(24), 48)), suit);
    k.ring(0.345, 0.05, trim, [0, 0.265, 0]);
    k.tube([[0, 0.31, 0.385], [0, 0.45, 0.4], [0, 0.6, 0.365], [0, 0.78, 0.26]], 0.009, "#9c7220");
    // Capucha acolchada con la cara a la vista: abierta adelante y con costuras.
    k.ball(0.135, skin, [0, 0.985, 0.012], [0.95, 1.08, 1]);
    const open = 0.68;
    k.add(creased(new THREE.SphereGeometry(0.195, 30, 16, PI / 2 + open, (PI - open) * 2)), suit, [0, 1.0, -0.015], undefined, [0.98, 1.12, 1]);
    k.add(new THREE.SphereGeometry(0.197, 20, 4, 0, PI * 2, 0, 0.74), suit, [0, 1.0, -0.015], undefined, [0.98, 1.12, 1]);
    // El borde del hueco, siguiendo la capucha.
    const edge = (around: number, down: number): Vec => [
      Math.sin(around) * Math.sin(down) * 0.186, 1.0 + Math.cos(down) * 0.21, Math.cos(around) * Math.sin(down) * 0.19 - 0.015,
    ];
    k.tube([
      edge(-open, 2.2), edge(-open, 1.6), edge(-open, 1.05), edge(-open * 0.6, 0.72), edge(0, 0.66),
      edge(open * 0.6, 0.72), edge(open, 1.05), edge(open, 1.6), edge(open, 2.2), edge(0, 2.3), edge(-open, 2.2),
    ], 0.022, "#a87a26");
    for (const side of [-1, 1]) {
      k.ball(0.016, "#1b120b", [side * 0.047, 1.0, 0.14]);
      k.limb([side * 0.07, 1.035, 0.13], [side * 0.03, 1.038, 0.142], 0.006, "#2b1a0b");
    }
    k.ball(0.018, skin, [0, 0.975, 0.148]);
    k.tube([[-0.035, 0.94, 0.134], [0, 0.928, 0.139], [0.035, 0.94, 0.134]], 0.006, "#8c3b2e");
  }, 0.55));
}

/** Lanzadora de gel de ≈ 1 de largo que apunta a +x, con la mano en el origen. */
function gelBlaster(k: Kit) {
  const red = "#ee3d23";
  const white = "#f7f7f5";
  const black = "#1a1a1f";
  const gel = "#2fa8e6";
  k.box([0.5, 0.15, 0.09], red, [0.16, 0.13, 0], undefined, 0.025);
  k.box([0.34, 0.055, 0.1], black, [0.08, 0.075, 0], undefined, 0.015);
  k.box([0.42, 0.035, 0.06], "#ff6a2b", [0.2, 0.215, 0], undefined, 0.012);
  // Rayas blancas y negras del costado.
  [-0.02, 0.06, 0.2, 0.28].forEach((x, i) => k.box([0.026, 0.14, 0.096], i % 2 ? black : white, [x, 0.135, 0], [0, 0, -0.6], 0.004));
  k.cylinder(0.03, 0.03, 0.16, "#ff7a2f", [0.47, 0.15, 0], [0, 0, PI / 2]);
  k.cylinder(0.042, 0.042, 0.13, "#ff6420", [0.6, 0.15, 0], [0, 0, PI / 2]);
  k.cylinder(0.024, 0.024, 0.01, black, [0.667, 0.15, 0], [0, 0, PI / 2]);
  // Culata calada.
  k.limb([-0.08, 0.15, 0], [-0.42, 0.09, 0], 0.026, white);
  k.limb([-0.42, 0.09, 0], [-0.38, -0.08, 0], 0.03, white);
  k.limb([-0.38, -0.08, 0], [-0.07, 0.06, 0], 0.022, red);
  // Empuñadura, gatillo y cargador con gel.
  k.limb([0.0, 0.05, 0], [-0.04, -0.09, 0], 0.032, black);
  k.ring(0.035, 0.008, black, [0.07, 0.03, 0], [PI / 2, 0, 0]);
  k.box([0.09, 0.13, 0.075], white, [0.32, 0.03, 0], [0, 0, 0.15], 0.02);
  k.limb([0.18, 0.03, 0], [0.2, -0.12, 0], 0.04, gel);
  // Tolva transparente llena de bolitas.
  k.add(new THREE.CapsuleGeometry(0.075, 0.13, 6, 18).rotateZ(PI / 2), "#bfe9ff", [0.14, 0.285, 0], undefined, undefined, "clear");
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4;
    const spread = Math.sqrt(i / 26);
    k.ball(0.022, i % 3 ? gel : "#63c8f5", [0.14 + Math.cos(angle) * spread * 0.105, 0.258 + (i % 3) * 0.018, Math.sin(angle) * spread * 0.05]);
  }
  k.box([0.12, 0.035, 0.05], white, [0.14, 0.235, 0], undefined, 0.01);
}

/** Atril de Quién Soy: tarjeta con retrato de un lado, madera lisa del otro. */
function portrait(k: Kit, x: number, z: number, facing: number, index: number, folds = false) {
  const backgrounds = ["#27408f", "#8c1d3f", "#1f7d6b", "#5b2c86", "#c8541e", "#1c6fa8"];
  const clothes = ["#f5f1e8", "#ffca05", "#e04848", "#2b2b33"];
  k.at([x, 0, z], facing, 1, () => {
    k.wood([0.32, 0.035, 0.16], [0, 0.05, 0], undefined, 0.5);
    const card = (build: () => void) => (folds ? k.part(`card${index}`, [0, 0, 0], build) : build());
    k.at([0, 0.06, 0.02], [-0.13, 0, 0], 1, () => card(() => {
      k.wood([0.28, 0.37, 0.022], [0, 0.185, 0], undefined, 0.15 + (index % 3) * 0.12);
      k.box([0.225, 0.3, 0.012], "#fffdf8", [0, 0.2, 0.013], undefined, 0.004);
      k.box([0.2, 0.25, 0.012], backgrounds[index % 6], [0, 0.21, 0.017], undefined, 0.004);
      const skin = ["#f0b98d", "#c98a5c", "#e3a577"][index % 3];
      const hair = ["#1d130c", "#e2b04a", "#5a3218", "#1d130c"][index % 4];
      k.ball(0.066, hair, [0, 0.232, 0.022], [1.02, index % 2 ? 1.02 : 1.3, 0.25]);
      k.ball(0.07, clothes[index % 4], [0, 0.118, 0.024], [1.15, 0.62, 0.25]);
      k.ball(0.053, skin, [0, 0.212, 0.03], [0.92, 1.12, 0.4]);
      for (const side of [-1, 1]) k.ball(0.007, "#1b120b", [side * 0.02, 0.222, 0.05]);
    }));
  });
}

export const LASER_BEAM = "#ff4fd0";

/** Pistola láser blanca, como las de B&R, que apunta a +x, con el caño a 0,72 de alto. */
export function laserBlaster(k: Kit) {
  const white = "#f4f5f7";
  const gray = "#b9bfca";
  const black = "#23262e";
  k.box([0.74, 0.17, 0.15], white, [0.02, 0.71, 0], undefined, 0.035);
  k.box([0.3, 0.1, 0.13], white, [-0.22, 0.8, 0], [0, 0, 0.12], 0.03);
  k.box([0.5, 0.05, 0.165], gray, [0.08, 0.655, 0], undefined, 0.02);
  // Bloques de arriba y franja con el nombre.
  for (const x of [0.02, 0.15, 0.28]) k.box([0.09, 0.07, 0.11], white, [x, 0.815, 0], undefined, 0.02);
  k.box([0.4, 0.055, 0.156], "#cfe04a", [0.03, 0.725, 0], undefined, 0.01);
  for (let i = 0; i < 5; i++) k.box([0.022, 0.03, 0.16], black, [-0.09 + i * 0.06, 0.725, 0], [0, 0, i % 2 ? 0.5 : -0.3], 0.004);
  k.cylinder(0.055, 0.07, 0.16, gray, [0.46, 0.72, 0], [0, 0, -PI / 2]);
  k.cylinder(0.062, 0.062, 0.07, "#ff7a1a", [0.56, 0.72, 0], [0, 0, -PI / 2]);
  k.cylinder(0.04, 0.04, 0.08, black, [0.6, 0.72, 0], [0, 0, -PI / 2]);
  k.limb([-0.2, 0.62, 0], [-0.28, 0.3, 0], 0.065, white);
  k.limb([-0.17, 0.52, 0], [-0.22, 0.34, 0], 0.045, gray);
  k.ring(0.065, 0.016, white, [-0.06, 0.58, 0], [PI / 2, 0, 0]);
}

/** Jugador de láser: pistola en las manos y el sensor blanco colgado del pecho. */
function laserPlayer(k: Kit, shirt: string) {
  k.person([0, 0, 0], 0, shirt, "front", 1, { stride: 0.07, spread: 0.075, hands: [[-0.01, 0.4, 0.3], [0.05, 0.36, 0.18]] });
  k.at([0.05, 0.215, 0.255], -PI / 2, 0.33, () => laserBlaster(k));
  for (const side of [-1, 1]) k.limb([side * 0.055, 0.455, 0.045], [side * 0.022, 0.38, 0.08], 0.0125, "#17181d");
  k.box([0.085, 0.09, 0.035], "#f7f8fa", [0, 0.345, 0.09], undefined, 0.016);
  k.ball(0.017, "#35e07a", [0, 0.35, 0.108]);
}

/** Cubo inflable para cubrirse: azul con la tapa naranja. */
function bunker(k: Kit, position: Vec, facing: number, size: number) {
  k.at(position, facing, size, () => {
    k.box([1, 0.86, 0.9], "#2452c4", [0, 0.43, 0], undefined, 0.13);
    k.box([0.98, 0.22, 0.88], "#f5822a", [0, 0.86, 0], undefined, 0.1);
    for (const x of [-0.42, 0.42]) for (const z of [-0.37, 0.37]) k.limb([x, 0.12, z], [x, 0.78, z], 0.075, "#1c43a8");
  });
}

/** Radios de los tres discos del blanco, de afuera hacia el centro. */
export const TARGET_RINGS = [0.32, 0.22, 0.11] as const;

/** Blanco centrado en el origen, de frente a +z. */
export function laserTarget(k: Kit) {
  const colors = [k.palette.light, k.palette.tone, LASER_BEAM];
  TARGET_RINGS.forEach((radius, i) => k.cylinder(radius, radius, 0.07, colors[i], [0, 0, i * 0.03], [PI / 2, 0, 0]));
}

/**
 * Burbuja de Burbu Fútbol como las del reel, de 0,44 de radio y centrada en el origen: dos gajos
 * de color, una franja transparente adelante y atrás, y tiras hacia el tubo donde va la persona.
 */
export function bubbleSuit(k: Kit, color: string, tall = 1) {
  const outline = [
    [0.17, -0.25], [0.2, -0.315], [0.27, -0.33], [0.35, -0.28], [0.41, -0.18], [0.44, -0.05],
    [0.44, 0.08], [0.41, 0.2], [0.35, 0.295], [0.27, 0.345], [0.2, 0.335], [0.17, 0.27],
  ].map(([x, y]) => new THREE.Vector2(x, y * tall));
  const profile = new THREE.SplineCurve(outline).getPoints(18);
  const GORES = 12;
  const shell = (color: string, cover: number, from: number, angle: number) => k.sheer(cover, () => {
    const geometry = new THREE.LatheGeometry(profile, Math.round((angle / (PI * 2)) * GORES * 4), from, angle);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      // El plástico se hunde en cada costura.
      const around = Math.atan2(position.getX(i), position.getZ(i));
      const dip = 1 - 0.035 * (1 - Math.abs(Math.sin((around * GORES) / 2))) ** 2;
      position.setXYZ(i, position.getX(i) * dip, position.getY(i), position.getZ(i) * dip);
    }
    geometry.computeVertexNormals();
    k.add(geometry, color, [0, 0, 0], undefined, undefined, "clear");
  });
  for (const side of [-1, 1]) k.tube([[side * 0.075, 0.14, 0.1], [side * 0.085, -0.05, 0.125], [side * 0.08, -0.22, 0.1]], 0.012, "#1b1b20");
  k.sheer(0.16, () => k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.52 * tall, 20, 1, true), "#ffffff", [0, 0, 0], undefined, undefined, "clear"));
  k.sheer(0.6, () => {
    for (const y of [-0.17, 0.01, 0.19]) {
      const reach = y ? 0.4 : 0.43;
      for (let i = 0; i < GORES; i++) {
        const angle = ((i + 0.5) / GORES) * PI * 2;
        const strip = new THREE.CylinderGeometry(0.004, 0.004, reach - 0.17, 4, 1, true).rotateX(PI / 2).translate(0, 0, (reach + 0.17) / 2);
        k.add(strip, "#ffffff", [0, y * tall, 0], [0, angle, 0], undefined, "clear");
        k.add(new THREE.CircleGeometry(0.026, 8).translate(0, 0, reach), "#ffffff", [0, y * tall, 0], [0, angle, 0], undefined, "clear");
      }
    }
  });
  const band = 0.36;
  for (const turn of [0, PI]) {
    shell("#ffffff", 0.13, turn - band, band * 2);
    shell(color, 0.4, turn + band, PI - band * 2);
  }
  for (const y of [-0.3, 0.32]) k.sheer(0.7, () => k.add(new THREE.TorusGeometry(0.19, 0.014, 6, 28).rotateX(PI / 2), color, [0, y * tall, 0], undefined, undefined, "clear"));
}

/** Los retratos de Quién Soy que se descartan al tocarlo. */
export const FOLDING_CARDS = [1, 2, 4, 5, 8];

const models: Record<string, (k: Kit) => void> = {
  "gel-blaster"(k) {
    const { tone } = k.palette;
    // Trinchera cubierta con red de camuflaje.
    const camo = ["#a8946a", "#5d6b3a", "#33301f", "#7a5c3c"].map((color) => new THREE.Color(color));
    const mounds: [Vec, Vec][] = [
      [[-0.42, 0.04, 0.42], [0.5, 0.4, 0.3]],
      [[0.42, 0.04, 0.5], [0.52, 0.5, 0.32]],
      [[0.02, 0.04, 0.5], [0.4, 0.33, 0.28]],
    ];
    for (const [center, radii] of mounds) {
      camouflage(k, center, radii, camo);
    }
    // El jugador apunta por encima, de perfil para que se vea la lanzadora.
    k.at([-0.16, 0, -0.2], PI / 2 - 0.42, 1.85, () => {
      for (let i = 0; i < 3; i++) k.part(`shot${i}`, [0.055, 0.485, 0.5], () => k.ball(0.022, i % 2 ? "#2fa8e6" : tone, [0.055, 0.485, 0.5]));
      k.part("player", [0, 0, 0], () => {
      k.person([0, 0, 0], 0, "#1f57d6", "front", 1, {
        hairStyle: "short", skin: "#e3a577", stride: 0.05, hands: [[0.03, 0.43, 0.33], [0.075, 0.4, 0.13]],
      });
      // Antiparras y máscara verde flúo.
      k.add(new THREE.SphereGeometry(0.093, 22, 12, 0, PI * 2, 1.15, 0.62), "#2b2f33", [0, 0.553, 0.004]);
      k.box([0.125, 0.045, 0.03], "#b6f02a", [0, 0.56, 0.082], undefined, 0.014);
      k.box([0.1, 0.026, 0.03], "#cfe9ea", [0, 0.56, 0.089], undefined, 0.01);
      k.ball(0.05, "#b6f02a", [0, 0.507, 0.066], [1.05, 0.85, 0.75]);
      for (const y of [0.495, 0.512]) k.box([0.05, 0.006, 0.02], "#2b2f33", [0, y, 0.098], undefined, 0.002);
      k.at([0.055, 0.41, 0.16], -PI / 2, 0.5, () => gelBlaster(k));
      });
    });
    [[0.5, 0.16], [-0.72, 0.72], [0.1, 0.9], [-0.3, 0.86], [0.75, 0.0]].forEach(([x, z], i) => k.ball(0.04, i % 2 ? tone : "#2fa8e6", [x, 0.04, z]));
  },

  sumo(k) {
    // Lona blanca con el círculo rojo del centro y el borde marcado.
    k.cylinder(0.98, 1.0, 0.05, "#f2f3f4", [0, 0.025, 0]);
    k.cylinder(0.42, 0.42, 0.012, "#d3202c", [0, 0.052, 0]);
    k.add(new THREE.RingGeometry(0.8, 0.835, 64).rotateX(-PI / 2), "#d3202c", [0, 0.054, 0]);
    k.at([0, 0, 0], PI / 2 - 0.35, 1, () => {
      k.part("near", [0, 0.06, -0.47], () => sumoSuit(k, -0.47, 0, [[-0.2, 0.72, 0.52], [0.24, 0.6, 0.5]]));
      k.part("far", [0, 0.06, 0.47], () => sumoSuit(k, 0.47, PI, [[-0.3, 0.86, 0.46], [0.2, 0.66, 0.5]]));
    });
  },

  torpedo(k) {
    // Rollos de lona con manijas; los equipos corren montados.
    const team = (z: number, x: number, color: string, strap: string, vest: string, phase: number) =>
      k.at([x, 0, z], [0, 0, 0.03], 1, () => k.part(phase ? "yellow" : "blue", [0, 0, 0], () => {
        const y = 0.235;
        k.cylinder(0.125, 0.125, 1.42, color, [0, y, 0], [0, 0, PI / 2]);
        for (const end of [-1, 1]) {
          k.ring(0.108, 0.02, color, [end * 0.71, y, 0], [0, 0, PI / 2]);
          k.cylinder(0.1, 0.1, 0.012, strap, [end * 0.722, y, 0], [0, 0, PI / 2]);
          k.cylinder(0.082, 0.082, 0.014, color, [end * 0.725, y, 0], [0, 0, PI / 2]);
        }
        [-0.46, 0, 0.46].forEach((at, i) => {
          k.ring(0.127, 0.012, strap, [at + 0.13, y, 0], [0, 0, PI / 2]);
          k.tube([[at + 0.13, y + 0.12, -0.05], [at + 0.13, y + 0.19, 0], [at + 0.13, y + 0.12, 0.05]], 0.011, strap);
          k.person([at, 0.03 + (i % 2) * 0.03, 0], PI / 2, ["#7a5bb5", "#31343c", "#e9e6df"][(i + phase) % 3], "down", 1.12, {
            stride: (i + phase) % 2 ? 0.12 : -0.12, spread: 0.15, shorts: ["#4b4f5a", "#6a2a63", "#23242b"][(i + phase) % 3],
            hands: [[-0.05, 0.3, 0.14], [0.05, 0.3, 0.14]],
          });
          // Pechera del equipo.
          k.at([at, 0.03 + (i % 2) * 0.03, 0], PI / 2, 1.12, () => {
            k.soft(() => k.add(new THREE.CapsuleGeometry(0.092, 0.09, 4, 16), vest, [0, 0.355, 0], undefined, [1.16, 0.95, 0.86]));
          });
        });
      }));
    team(-0.4, 0.1, "#1d5fd0", "#17223a", "#14614a", 0);
    team(0.34, -0.1, "#f5d021", "#7c1f35", "#f2a21a", 1);
  },

  "laser-shot"(k) {
    bunker(k, [-0.3, 0, 0.46], 0.2, 0.5);
    bunker(k, [0.42, 0, -0.55], -0.25, 0.56);
    k.at([0, 0, -0.06], -0.12, 1, () => {
      k.at([-0.78, 0, 0], PI / 2, 1.35, () => k.part("shooter", [0, 0, 0], () => laserPlayer(k, "#ff7a1a")));
      k.part("beam", [-0.15, 0.61, -0.07], () => k.limb([-0.15, 0.61, -0.07], [0.65, 0.48, 0.02], 0.014, LASER_BEAM));
      k.at([0.8, 0, 0], -PI / 2 - 0.35, 1.35, () => k.part("rival", [0, 0, 0], () => laserPlayer(k, "#24407f")));
    });
  },

  gladiadores(k) {
    const teams = ["#d92f2f", "#1f62d6"];
    const yellow = "#ffc91f";
    // Colchón inflable en gajos, con los bordes de contención.
    for (let i = 0; i < 6; i++) k.box([0.31, 0.2, 1.12], i % 2 ? "#2f7fe0" : "#2a6fd0", [(i - 2.5) * 0.295, 0.1, 0], undefined, 0.07);
    for (const z of [-0.56, 0.56]) k.limb([-0.82, 0.22, z], [0.82, 0.22, z], 0.1, yellow);
    for (const x of [-0.9, 0.9]) k.limb([x, 0.22, -0.5], [x, 0.22, 0.5], 0.1, teams[0]);
    for (const side of [-1, 1]) {
      const team = teams[side < 0 ? 0 : 1];
      const x = side * 0.4;
      k.cylinder(0.19, 0.25, 0.4, team, [x, 0.38, 0]);
      for (const y of [0.24, 0.38, 0.52]) k.ring(0.262 - y * 0.13, 0.03, y === 0.38 ? yellow : team, [x, y, 0]);
      k.cylinder(0.2, 0.2, 0.05, yellow, [x, 0.6, 0]);
      k.at([x, 0.625, 0], (-side * PI) / 2, 1, () => k.part(side < 0 ? "left" : "right", [0, 0, 0], () => {
        k.person([0, 0, 0], 0, team, "front", 1.15, { spread: 0.09, stride: 0.05, hands: [[-0.1, 0.31, 0.22], [0.1, 0.4, 0.22]] });
        // Casco acolchado abierto adelante.
        k.at([0, 0.64, 0], [-0.35, 0, 0], 1, () => {
          k.add(new THREE.SphereGeometry(0.142, 22, 12, 0, PI * 2, 0, 1.5), team, [0, 0, -0.005]);
          k.ring(0.14, 0.015, "#1d1d22", [0, 0.01, -0.005]);
        });
        for (const ear of [-1, 1]) k.ball(0.045, team, [ear * 0.105, 0.61, 0.0], [0.6, 1.25, 1]);
        // Bastón: caño con dos puntas de goma.
        k.limb([-0.32, 0.27, 0.26], [0.32, 0.55, 0.26], 0.024, "#2a2a30");
        for (const end of [-1, 1]) {
          const from: Vec = [end * 0.2, 0.41 + end * 0.0875, 0.26];
          k.limb(from, [end * 0.4, 0.41 + end * 0.175, 0.26], 0.075, end < 0 ? team : yellow);
        }
      }));
    }
  },

  "toro-mecanico"(k) {
    const hide = "#7a4325";
    const patch = "#f3e6d2";
    const { dark } = k.palette;
    // Colchón cuadrado con almohadones de colores.
    k.box([1.5, 0.16, 1.5], "#2a6fd0", [0, 0.08, 0], undefined, 0.07);
    const sides = ["#e23b32", "#ffc91f"];
    [0, 1, 2, 3].forEach((i) => k.at([0, 0, 0], (i * PI) / 2, 1, () => {
      for (const x of [-0.42, 0, 0.42]) k.box([0.43, 0.24, 0.3], sides[(i + (x ? 1 : 0)) % 2], [x, 0.17, 0.72], undefined, 0.11);
      k.ball(0.19, sides[1], [0.72, 0.18, 0.72], [1, 0.9, 1]);
    }));
    k.cylinder(0.17, 0.24, 0.1, "#3a3f4a", [0, 0.2, 0]);
    k.cylinder(0.075, 0.075, 0.3, "#8b919c", [0, 0.36, 0]);
    k.at([0, 0.7, 0], [0, 0.5, 0.16], 1, () => k.part("bull", [0, -0.2, 0], () => {
      k.soft(() => {
        // Cuerpo de toro sin patas: grupa, lomo angosto y paleta más alta.
        k.add(new THREE.CapsuleGeometry(0.19, 0.5, 8, 24).rotateZ(PI / 2), hide, [0, 0, 0], undefined, [1, 1.02, 0.95]);
        k.ball(0.215, hide, [-0.24, 0.01, 0], [1.05, 1, 0.98]);
        k.ball(0.235, hide, [0.25, 0.05, 0], [0.95, 1.02, 0.95]);
        k.limb([0.32, 0.12, 0], [0.5, 0.2, 0], 0.15, hide);
        k.ball(0.145, hide, [0.56, 0.22, 0], [1.1, 1, 0.95]);
        k.limb([0.6, 0.18, 0], [0.7, 0.09, 0], 0.095, patch);
        k.ball(0.1, mix(patch, "#c98a6a", 0.45), [0.745, 0.055, 0], [0.75, 0.75, 1.05]);
        // Flequillo.
        for (let i = 0; i < 6; i++) k.ball(0.042, "#3b1d0e", [0.55 + (i % 3) * 0.035, 0.35 - (i % 3) * 0.02, (i - 2.5) * 0.03]);
        for (const side of [-1, 1]) {
          k.ball(0.055, hide, [0.5, 0.25, side * 0.18], [0.55, 0.6, 1.4], [side * 0.35, 0, 0]);
          k.ball(0.021, "#ffffff", [0.655, 0.245, side * 0.088]);
          k.ball(0.014, dark, [0.671, 0.247, side * 0.092]);
          k.ball(0.016, "#4a2418", [0.812, 0.07, side * 0.04]);
        }
      }, 0.8);
      for (const side of [-1, 1]) {
        k.tube([[0.53, 0.31, side * 0.09], [0.54, 0.34, side * 0.2], [0.59, 0.42, side * 0.27]], 0.032, "#f7efdc");
        k.limb([0.59, 0.42, side * 0.27], [0.64, 0.5, side * 0.265], 0.018, dark);
      }
      k.ring(0.035, 0.008, "#d8b04a", [0.815, 0.02, 0], [PI / 2, PI / 2, 0]);
      // Cola, montura con soga y manija.
      k.tube([[-0.44, 0.06, 0], [-0.58, 0.1, 0.04], [-0.62, -0.1, 0.07]], 0.02, hide);
      k.ball(0.042, "#3b1d0e", [-0.62, -0.15, 0.07], [0.8, 1.4, 0.8]);
      k.cylinder(0.215, 0.215, 0.24, "#b8312a", [-0.02, 0.012, 0], [0, 0, PI / 2]);
      for (const x of [-0.14, 0.1]) k.ring(0.213, 0.013, "#f3d48a", [x, 0.012, 0], [0, 0, PI / 2]);
      k.tube([[0.12, 0.2, -0.04], [0.14, 0.29, 0], [0.12, 0.2, 0.04]], 0.013, "#e9d9b4");
      k.person([-0.03, -0.07, 0], PI / 2, "#f4f4f2", "up", 1.12, {
        spread: 0.21, shorts: "#2f4d7d", shoes: "#5a3218", hands: [[-0.24, 0.62, 0.02], [0.02, 0.33, 0.13]],
      });
    }));
  },

  "carrera-de-obstaculos"(k) {
    // Colores y formas de la pista del reel: arcos en franjas, pared verde y amarilla y tobogán.
    const [blue, red, orange, yellow, green] = ["#2358c9", "#e0382f", "#f98a1c", "#ffd21f", "#4db82e"];
    const rainbow = (width: number, height: number, colors: string[]) =>
      colors.forEach((color, i) => k.arch(width - i * 0.17, height - i * 0.085, 0.052, color));
    k.at([0, 0, 0], 0.3, 1, () => {
      k.box([1.9, 0.15, 0.86], blue, [0, 0.075, 0], undefined, 0.06);
      // Paredes: la del frente baja, para ver adentro.
      k.limb([-0.86, 0.2, 0.42], [0.86, 0.2, 0.42], 0.09, green);
      for (const [y, color] of [[0.2, green], [0.36, yellow], [0.5, green]] as const) k.limb([-0.86, y, -0.42], [0.3, y, -0.42], 0.09, color);
      // Entrada y túnel.
      k.at([-0.84, 0.2, 0], PI / 2, 1, () => rainbow(0.84, 0.76, [yellow, orange, red]));
      for (const x of [-0.14, -0.04, 0.06]) k.at([x, 0.2, 0], PI / 2, 1, () => rainbow(0.84, 0.6, [x === -0.04 ? yellow : green]));
      // Palos para esquivar.
      for (const [x, z, color] of [[-0.58, 0.14, red], [-0.42, -0.14, yellow], [-0.28, 0.16, orange]] as const) {
        k.limb([x, 0.18, z], [x, 0.5, z], 0.06, color);
        k.ring(0.06, 0.012, "#ffffff", [x, 0.38, z]);
      }
      // Trepada y tobogán, con el costado en arcos de colores.
      const slope = new THREE.Shape();
      slope.moveTo(0, 0).lineTo(0.78, 0).lineTo(0.78, 0.08).lineTo(0.42, 0.6).lineTo(0.24, 0.6).lineTo(0, 0.12).closePath();
      k.plate(slope, 0.6, yellow, [0.17, 0.12, 0]);
      for (let i = 1; i < 4; i++) k.limb([0.165 + i * 0.07, 0.22 + i * 0.13, -0.24], [0.165 + i * 0.07, 0.22 + i * 0.13, 0.24], 0.03, red);
      for (const z of [-0.36, 0.36]) {
        [green, yellow, orange, red].forEach((color, i) => {
          const radius = 0.41 - i * 0.09;
          const points: Vec[] = [];
          for (let step = 0; step <= 8; step++) {
            const angle = PI - (step / 8) * PI;
            points.push([0.53 + Math.cos(angle) * radius, 0.16 + Math.sin(angle) * radius * (z < 0 ? 1.75 : 1.2), z]);
          }
          k.tube(points, 0.05, color);
        });
      }
      k.person([0.5, 0.735, 0], PI / 2, "#1fa7b8", "up", 0.85, { rig: "runner" });
    });
  },

  "burbu-futbol"(k) {
    const player = (name: string, x: number, z: number, facing: number, color: string, shirt: string) => {
      k.shade(0.46, [x, 0.012, z]);
      k.part(name, [x, 0.13, z], () => {
        k.person([x, 0.02, z], facing, shirt, "front", 1.2, { stride: 0.07, hands: [[-0.1, 0.32, 0.1], [0.1, 0.32, 0.1]] });
        k.at([x, 0.58, z], facing, 1, () => bubbleSuit(k, color));
      });
    };
    player("left", -0.48, -0.12, PI / 2 - 0.45, "#1f9be0", "#d8283c");
    player("right", 0.5, -0.3, -PI / 2 + 0.35, "#f0428f", "#f4f4f2");
    k.part("ball", [0.05, 0.17, 0.54], () => football(k, 0.17, [0.05, 0.17, 0.54]));
  },

  "futbol-pool"(k) {
    const rail = "#8a4a22";
    k.at([0, 0, 0], 0.3, 1, () => {
      k.box([1.86, 0.14, 1.16], "#6d3817", [0, 0.07, 0], undefined, 0.05);
      k.box([1.68, 0.05, 0.98], "#1d8a4e", [0, 0.135, 0], undefined, 0.015);
      const cloth = 0.162;
      // Bandas, cortadas en cada tronera, con sus marcas.
      for (const z of [-0.53, 0.53]) for (const x of [-0.42, 0.42]) {
        k.box([0.62, 0.17, 0.12], rail, [x, 0.2, z], undefined, 0.045);
        k.box([0.6, 0.07, 0.05], "#14703d", [x, 0.2, z - Math.sign(z) * 0.07], undefined, 0.02);
        for (const at of [-0.16, 0, 0.16]) k.ball(0.014, "#fbf1dc", [x + at, 0.286, z], [1.3, 0.3, 1.3]);
      }
      for (const x of [-0.87, 0.87]) {
        k.box([0.12, 0.17, 0.78], rail, [x, 0.2, 0], undefined, 0.045);
        k.box([0.05, 0.07, 0.76], "#14703d", [x - Math.sign(x) * 0.07, 0.2, 0], undefined, 0.02);
      }
      for (const x of [-0.82, 0, 0.82]) for (const z of [-0.49, 0.49]) {
        k.cylinder(0.095, 0.095, 0.012, "#0c0d0f", [x, cloth, z]);
        k.add(new THREE.TorusGeometry(0.1, 0.022, 8, 22).rotateX(PI / 2), "#2a2a30", [x, 0.24, z]);
      }
      // Línea y punto de salida.
      k.box([0.014, 0.004, 0.9], "#e8f5ea", [-0.38, cloth, 0], undefined, 0.001);
      k.cylinder(0.02, 0.02, 0.004, "#e8f5ea", [0.22, cloth, 0]);
      // Pelotas de fútbol pintadas como bolas de pool.
      const colors = ["#ffca05", "#e2382f", "#1f62d6", "#6b3fb0", "#ff7a00", "#1d1d22"];
      let index = 0;
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i <= row; i++) {
          const at: Vec = [0.22 + row * 0.18, 0.26, (i - row / 2) * 0.21];
          const color = colors[index];
          k.part(`ball${index++}`, at, () => football(k, 0.1, at, color, index % 2 ? "#ffffff" : mix(color, "#000000", 0.45)));
        }
      }
      k.part("cue", [-0.3, 0.26, 0.05], () => football(k, 0.1, [-0.3, 0.26, 0.05]));
      k.person([-0.58, 0.16, 0.1], PI / 2, "#1f9be0", "down", 1.2, { stride: 0.1, hands: [[-0.2, 0.28, 0.08], [0.2, 0.26, -0.08]] });
    });
  },

  hyperfutbol(k) {
    const [blue, yellow, orange] = ["#2358c9", "#ffd21f", "#f98a1c"];
    k.at([0, 0, 0], 0.3, 1, () => {
      // Césped en franjas con las líneas de la cancha.
      k.box([1.84, 0.08, 1.2], "#3f9b3a", [0, 0.04, 0], undefined, 0.02);
      for (let i = 0; i < 4; i++) k.box([0.22, 0.006, 1.06], "#4fb046", [-0.66 + i * 0.44, 0.081, 0], undefined, 0.002);
      const line = (size: Vec, at: Vec) => k.box(size, "#ffffff", at, undefined, 0.001);
      line([0.018, 0.004, 1.02], [0, 0.087, 0]);
      k.add(new THREE.RingGeometry(0.17, 0.188, 36).rotateX(-PI / 2), "#ffffff", [0, 0.09, 0]);
      for (const side of [-1, 1]) {
        line([0.018, 0.004, 0.62], [side * 0.5, 0.087, 0]);
        for (const z of [-0.31, 0.31]) line([0.26, 0.004, 0.018], [side * 0.63, 0.087, z]);
      }
      // Paredes inflables con postes; la del frente, más baja.
      for (const [z, levels] of [[-0.6, 3], [0.6, 1]]) {
        for (let level = 0; level < levels; level++) k.limb([-0.8, 0.13 + level * 0.15, z], [0.8, 0.13 + level * 0.15, z], 0.085, level % 2 ? yellow : blue);
        for (const x of [-0.84, 0, 0.84]) k.limb([x, 0.1, z], [x, 0.06 + levels * 0.155, z], 0.095, orange);
      }
      for (const side of [-1, 1]) {
        for (const level of [0, 1]) for (const z of [-1, 1]) k.limb([side * 0.88, 0.13 + level * 0.15, z * 0.52], [side * 0.88, 0.13 + level * 0.15, z * 0.36], 0.085, level ? yellow : blue);
        // Arco con red.
        k.at([side * 0.86, 0.08, 0], (side * PI) / 2, 1, () => {
          k.tube([[-0.28, 0, 0], [-0.28, 0.3, 0], [-0.24, 0.42, 0], [0, 0.44, 0], [0.24, 0.42, 0], [0.28, 0.3, 0], [0.28, 0, 0]], 0.05, orange);
          for (let i = 0; i <= 8; i++) k.limb([-0.26 + i * 0.065, 0.42, 0], [-0.26 + i * 0.065, 0.02, 0.13], 0.004, "#ffffff");
          for (let i = 1; i < 6; i++) k.limb([-0.27, 0.42 - i * 0.07, i * 0.022], [0.27, 0.42 - i * 0.07, i * 0.022], 0.004, "#ffffff");
        });
      }
      k.person([-0.32, 0.08, 0.12], PI / 2, "#e0382f", "down", 1.05, { rig: "left", stride: 0.09 });
      k.person([0.36, 0.08, -0.16], -PI / 2, "#24a3e0", "up", 1.05, { rig: "right" });
      k.part("ball", [0.02, 0.18, 0.08], () => football(k, 0.1, [0.02, 0.18, 0.08]));
    });
  },

  "jenga-xl"(k) {
    const { tone } = k.palette;
    table(k, 0.8, 0.8, 0.3);
    const height = 0.066;
    const top: (() => void)[] = [];
    for (let level = 0; level < 17; level++) {
      const turned = level % 2 === 1;
      for (let i = 0; i < 3; i++) {
        if ([[4, 0], [7, 2], [9, 0], [12, 1], [14, 2]].some(([l, at]) => l === level && at === i)) continue;
        // Una pieza a medio sacar y las demás apenas corridas, como en la vida real.
        const pulled = level === 11 && i === 2 ? 0.17 : (((level * 7 + i * 5) % 5) - 2) * 0.004;
        const offset = (i - 1) * 0.142;
        const size: Vec = turned ? [0.138, height - 0.004, 0.42] : [0.42, height - 0.004, 0.138];
        const shade = ((level * 5 + i * 3) % 7) / 7;
        const at: Vec = [turned ? offset : pulled, 0.3 + (level + 0.5) * height, turned ? pulled : offset];
        const piece = () => k.wood(size, at, undefined, shade, 0.01);
        if (pulled > 0.1) k.part("piece", at, piece);
        else if (level > 11) top.push(piece);
        else piece();
      }
    }
    k.part("top", [0, 0.3 + 12 * height, 0], () => top.forEach((piece) => piece()));
    k.person([0.76, 0, 0.42], -PI / 2 - 0.5, "#7d1f2d", "front", 1.35, { hands: [[-0.09, 0.3, 0.1], [0.1, 0.62, 0.26]], rig: "player" });
    k.person([-0.72, 0, 0.3], PI / 2 + 0.35, tone, "down", 1.35, { hands: [[-0.06, 0.28, 0.16], [0.06, 0.28, 0.16]] });
    k.person([-0.35, 0, -0.72], 0.4, "#f4f4f2", "up", 1.35, { rig: "fan" });
  },

  "balance-xl"(k) {
    const { tone } = k.palette;
    table(k, 1.0, 1.0, 0.22);
    // Base redonda de madera cortada a láser.
    const disc = (radius: number) => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, radius, 0, PI * 2);
      return shape;
    };
    k.cutWood(disc(0.6), 0.03, [0, 0.245, 0], [-PI / 2, 0, 0], 0.15);
    // Arco alto, terminado en punta, del que cuelga la bandeja.
    const outer = 0.52;
    const inner = 0.43;
    const arch = new THREE.Shape();
    arch.moveTo(-outer, 0);
    arch.lineTo(-outer, 0.62);
    arch.bezierCurveTo(-outer, 0.95, -0.24, 1.14, 0, 1.2);
    arch.bezierCurveTo(0.24, 1.14, outer, 0.95, outer, 0.62);
    arch.lineTo(outer, 0);
    arch.lineTo(inner, 0);
    arch.lineTo(inner, 0.6);
    arch.bezierCurveTo(inner, 0.84, 0.2, 1.0, 0, 1.05);
    arch.bezierCurveTo(-0.2, 1.0, -inner, 0.84, -inner, 0.6);
    arch.lineTo(-inner, 0);
    arch.closePath();
    k.cutWood(arch, 0.035, [0, 0.26, 0], undefined, 0.25);
    for (const side of [-1, 1]) k.wood([0.1, 0.13, 0.14], [side * 0.475, 0.325, 0], undefined, 0.4);
    // Soga trenzada.
    k.part("rope", [0, 1.3, 0], () => {
      for (let i = 0; i < 26; i++) {
        const y = 0.7 + i * 0.0232;
        k.ball(0.016, i % 2 ? "#f6efe2" : "#d9cbb2", [Math.sin(i * 1.3) * 0.005, y, Math.cos(i * 1.3) * 0.005], [1, 1.1, 1]);
      }
    });
    k.ball(0.032, "#f6efe2", [0, 1.3, 0]);
    const pieces: [number, number, number, number, number][] = [
      [-0.2, 0.035, 0.12, 0.4, 0], [-0.14, 0.035, -0.18, 1.5, 1], [0.16, 0.035, -0.12, 0.2, 2],
      [0.2, 0.035, 0.12, 1.1, 3], [-0.17, 0.09, 0.02, 1.2, 1], [0.18, 0.09, 0.02, 0.5, 0], [0.02, 0.035, 0.24, 0.1, 2],
    ];
    const dots = ["#e23b32", "#2fa84f", "#f2c21b", "#2f7fd6"];
    const block = (x: number, y: number, z: number, turn: number, dot: number) =>
      k.at([x, y, z], turn, 1, () => {
        k.wood([0.19, 0.052, 0.06], [0, 0, 0], undefined, 0.12 + dot * 0.14);
        for (const side of [-1, 1]) k.cylinder(0.014, 0.014, 0.004, dots[dot], [side * 0.096, 0, 0], [0, 0, PI / 2]);
      });
    k.part("tray", [0, 1.3, 0], () => k.at([0, 0.7, 0], [0.1, 0, -0.13], 1, () => {
      k.cutWood(disc(0.385), 0.022, [0, 0, 0], [-PI / 2, 0, 0], 0.1);
      for (const radius of [0.1, 0.2, 0.3]) k.ring(radius, 0.0035, "#a8793f", [0, 0.021, 0]);
      for (const [x, y, z, turn, dot] of pieces) block(x, y + 0.015, z, turn, dot);
    }));
    for (let i = 0; i < 9; i++) block(Math.cos(i * 2.1) * (0.1 + (i % 3) * 0.08), 0.29 + (i % 3) * 0.045, 0.2 + Math.sin(i * 2.1) * 0.14, i * 0.9, i % 4);
    k.person([0.86, 0, 0.28], -PI / 2 - 0.3, "#1f57d6", "front", 1.3, { hands: [[-0.08, 0.36, 0.16], [0.08, 0.56, 0.24]], rig: "player" });
    k.person([-0.86, 0, 0.2], PI / 2 + 0.2, tone, "front", 1.3);
  },

  "4-en-linea"(k) {
    const sage = "#7fa878";
    const cols = 7;
    const rows = 6;
    const cell = 0.17;
    const w = (cols * cell) / 2 + 0.04;
    const h = rows * cell + 0.09;
    // De abajo hacia arriba.
    const chips = ["oxxoxox", ".oxxo.o", "..oxx..", "..xo...", "...o...", "......."];
    const board = () => {
      const shape = new THREE.Shape();
      shape.moveTo(-w, 0).lineTo(w, 0).lineTo(w, h).lineTo(-w, h).closePath();
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const hole = new THREE.Path();
          hole.absarc((col - (cols - 1) / 2) * cell, 0.045 + (row + 0.5) * cell, 0.066, 0, PI * 2, true);
          shape.holes.push(hole);
        }
      }
      return shape;
    };
    table(k, 1.5, 0.62, 0.24);
    k.at([0, 0.25, 0], -0.12, 1, () => {
      // Dos tapas de madera con las fichas en el medio.
      for (const z of [-0.045, 0.045]) k.cutWood(board(), 0.018, [0, 0, z], undefined, 0.75);
      for (let i = 0; i <= cols; i++) k.wood([0.014, h, 0.06], [(i - cols / 2) * cell, h / 2, 0], undefined, 0.95, 0.004);
      for (const side of [-1, 1]) {
        k.wood([0.04, h + 0.02, 0.13], [side * (w + 0.022), h / 2, 0], undefined, 0.95);
        k.wood([0.07, 0.05, 0.42], [side * (w + 0.022), 0.02, 0], undefined, 0.95);
      }
      chips.forEach((line, row) =>
        [...line].forEach((chip, col) => {
          if (chip === ".") return;
          k.cylinder(0.076, 0.076, 0.045, chip === "o" ? sage : CHIP_RED, [(col - (cols - 1) / 2) * cell, 0.045 + (row + 0.5) * cell, 0], [PI / 2, 0, 0]);
        }),
      );
      // La ficha que está por caer.
      k.part("chip", [cell, h + 0.075, 0], () => k.cylinder(0.076, 0.076, 0.045, sage, [cell, h + 0.075, 0], [PI / 2, 0, 0]));
    });
    k.person([0.5, 0, -0.62], -0.35, "#1f57d6", "up", 1.75, { hands: [[-0.16, 0.8, 0.27], [0.17, 0.22, 0.06]], rig: "player" });
    k.person([-0.5, 0, -0.66], 0.2, "#8fc3ea", "down", 1.6, { rig: "rival" });
    for (let i = 0; i < 4; i++) k.cylinder(0.076, 0.076, 0.03, i % 2 ? sage : CHIP_RED, [0.62, 0.255 + i * 0.031, 0.22]);
  },

  "quien-soy"(k) {
    const { tone } = k.palette;
    // Dos equipos enfrentados: cada uno ve los retratos y el otro, la madera.
    let index = 0;
    const rows: [number, number][] = [[0.72, 2], [0.42, 3], [0.12, 4]];
    for (const [z, count] of rows) {
      const width = (count - 1) * 0.35;
      k.wood([width + 0.36, 0.03, 0.05], [0, 0.03, z], undefined, 0.6);
      for (let i = 0; i < count; i++) portrait(k, -width / 2 + i * 0.35, z, 0, index++, FOLDING_CARDS.includes(index - 1));
    }
    for (const [z, count] of [[-0.2, 4], [-0.48, 3]]) {
      const width = (count - 1) * 0.35;
      for (let i = 0; i < count; i++) portrait(k, -width / 2 + i * 0.35, z, PI, index++);
    }
    k.person([0.18, 0, -0.84], 0, "#8fc3ea", "down", 1.45, { hands: [[-0.17, 0.2, 0.05], [0.07, 0.5, 0.13]] });
    k.person([-0.28, 0, -0.84], 0.2, "#7d1f2d", "front", 1.4, { rig: "rival" });
    k.person([0.84, 0, 0.48], PI + 0.7, tone, "up", 1.4, { hands: [[-0.12, 0.4, 0.24], [0.17, 0.2, 0.05]], rig: "player" });
  },

  "basquet-pileta"(k) {
    pool(k);
    k.at([0.24, 0.17, -0.18], -0.25, 1, () => {
      // Flotador naranja, tres columnas amarillas y el aro inflable.
      k.ring(0.36, 0.095, FLOAT_ORANGE, [0, 0.05, 0]);
      k.ring(0.36, 0.006, "#d9730a", [0, 0.147, 0]);
      k.at([0, 0.72, 0], [0.16, 0, 0], 1, () => {
        k.ring(0.23, 0.07, FLOAT_ORANGE, [0, 0, 0]);
        // Respaldo: el borde de atrás es más alto.
        k.tube([[-0.24, 0.03, -0.04], [-0.17, 0.11, -0.2], [0, 0.14, -0.26], [0.17, 0.11, -0.2], [0.24, 0.03, -0.04]], 0.06, FLOAT_ORANGE);
      });
      for (const angle of [PI / 2 + 0.75, PI / 2 - 0.75, -PI / 2]) {
        k.limb([Math.cos(angle) * 0.34, 0.1, Math.sin(angle) * 0.34], [Math.cos(angle) * 0.24, 0.68, Math.sin(angle) * 0.24], 0.062, NEON);
      }
      const at = (i: number, radius: number, y: number): Vec => [Math.cos((i / 12) * PI * 2) * radius, y, Math.sin((i / 12) * PI * 2) * radius];
      for (let i = 0; i < 12; i++) {
        k.limb(at(i, 0.18, 0.7), at(i + 1, 0.14, 0.56), 0.007, "#ffffff");
        k.limb(at(i + 1, 0.18, 0.7), at(i, 0.14, 0.56), 0.007, "#ffffff");
        k.limb(at(i, 0.14, 0.56), at(i + 1, 0.1, 0.44), 0.007, "#ffffff");
        k.limb(at(i + 1, 0.14, 0.56), at(i, 0.1, 0.44), 0.007, "#ffffff");
      }
    });
    // Volcada: uno salta del agua con la pelota en alto.
    swimmer(k, -0.36, 0.12, PI / 2 + 0.35, [[-0.2, 0.34, 0.1], [0.1, 0.78, 0.12]], 0.24, "player");
    k.part("ball", [-0.24, 1.08, 0.02], () => basketball(k, 0.095, [-0.24, 1.08, 0.02]));
    for (let i = 0; i < 12; i++) k.ball(0.016 + (i % 3) * 0.006, "#eafaff", [-0.36 + Math.cos(i * 2.4) * 0.17, 0.2 + (i % 4) * 0.045, 0.12 + Math.sin(i * 2.4) * 0.17]);
    swimmer(k, 0.35, 0.55, PI + 0.4, undefined, 0, "fan");
    swimmer(k, -0.45, -0.5, 0.7, [[-0.08, 0.6, 0.02], [0.08, 0.6, 0.02]]);
  },

  "voley-pileta"(k) {
    pool(k);
    k.at([0, 0.17, 0], 0.55, 1, () => {
      // Base naranja en doble T con dos conos amarillos y la red.
      k.limb([-0.5, 0.05, 0], [0.5, 0.05, 0], 0.07, FLOAT_ORANGE);
      for (const side of [-1, 1]) {
        k.limb([side * 0.58, 0.05, -0.2], [side * 0.58, 0.05, 0.2], 0.09, FLOAT_ORANGE);
        k.limb([side * 0.58, 0.05, 0], [side * 0.45, 0.05, 0], 0.1, FLOAT_ORANGE);
        k.cylinder(0.045, 0.1, 0.72, NEON, [side * 0.58, 0.45, 0]);
        k.ball(0.046, NEON, [side * 0.58, 0.81, 0]);
        for (const y of [0.4, 0.68]) k.ring(y < 0.5 ? 0.086 : 0.06, 0.008, "#ffffff", [side * 0.58, y, 0]);
      }
      // Red que cae en el medio.
      const sag = (x: number) => 0.09 * (1 - (x / 0.52) ** 2);
      const strands = 14;
      for (let i = 0; i <= strands; i++) {
        const x = -0.52 + (i / strands) * 1.04;
        k.limb([x, 0.4 - sag(x) * 0.4, 0], [x, 0.7 - sag(x), 0], 0.005, "#ffffff");
        if (!i) continue;
        const before = x - 1.04 / strands;
        for (let row = 0; row <= 4; row++) {
          const y = (at: number) => 0.4 - sag(at) * 0.4 + (row / 4) * (0.3 - sag(at) * 0.6);
          k.limb([before, y(before), 0], [x, y(x), 0], row === 4 ? 0.011 : 0.005, "#ffffff");
        }
      }
    });
    k.at([0, 0, 0], 0.55, 1, () => {
      swimmer(k, -0.12, -0.36, 0, [[-0.06, 0.8, 0.12], [0.08, 0.8, 0.12]], 0.18, "near");
      swimmer(k, 0.2, 0.42, PI, [[-0.2, 0.62, 0.06], [0.06, 0.78, 0.1]], 0.08, "far");
      swimmer(k, -0.36, 0.56, PI - 0.4);
      swimmer(k, 0.5, -0.5, -0.4, [[-0.18, 0.36, 0.2], [0.18, 0.36, 0.2]]);
      k.part("ball", [-0.11, 1.16, -0.22], () => {
        k.ball(0.105, "#fbfbfb", [-0.11, 1.16, -0.22]);
        k.patches([-0.11, 1.16, -0.22], [0.103, 0.103, 0.103], ["#ff5c8a", "#38c6e0", "#8ee05a", "#fbfbfb"], 18, 0.042);
      });
    });
  },

  "arco-pileta"(k) {
    pool(k);
    k.at([-0.08, 0.17, -0.42], 0.12, 1, () => {
      // Arco amarillo flúo de esquinas redondas sobre flotador azul.
      const w = 0.52;
      const h = 0.7;
      k.tube([[-w, 0.06, 0.06], [-w, 0.3, 0.03], [-w, h - 0.14, 0], [-w + 0.1, h, 0], [-w + 0.3, h + 0.01, 0], [w - 0.3, h + 0.01, 0], [w - 0.1, h, 0], [w, h - 0.14, 0], [w, 0.3, 0.03], [w, 0.06, 0.06]], 0.075, NEON);
      k.tube([[-w, 0.04, 0.12], [-w, 0.04, -0.2], [-w + 0.12, 0.04, -0.36], [w - 0.12, 0.04, -0.36], [w, 0.04, -0.2], [w, 0.04, 0.12]], 0.08, FLOAT_BLUE);
      // Red en rombos, del travesaño al flotador de atrás.
      const point = (u: number, v: number): Vec => [
        -w + 0.04 + u * (2 * w - 0.08), h - 0.02 - v * (h - 0.1), -0.02 - Math.sin(v * PI * 0.5) * 0.32,
      ];
      const nu = 12;
      const nv = 7;
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          k.limb(point(i / nu, j / nv), point((i + 1) / nu, (j + 1) / nv), 0.005, "#ffffff");
          k.limb(point((i + 1) / nu, j / nv), point(i / nu, (j + 1) / nv), 0.005, "#ffffff");
        }
      }
    });
    swimmer(k, -0.1, -0.2, 0, [[-0.26, 0.56, 0.06], [0.26, 0.6, 0.06]], 0, "keeper");
    swimmer(k, 0.38, 0.12, -2.1, [[-0.2, 0.62, 0.05], [0.08, 0.72, 0.16]], 0.05, "player");
    swimmer(k, -0.48, 0.36, 2.5);
    k.part("ball", [0.12, 0.86, 0.12], () => basketball(k, 0.1, [0.12, 0.86, 0.12]));
    // Salvavidas celeste suelto en el agua.
    k.ring(0.13, 0.058, "#3fa9ea", [0.28, 0.215, 0.6]);
    k.ring(0.13, 0.006, "#ffffff", [0.28, 0.274, 0.6]);
  },

  "tejo-pileta"(k) {
    pool(k);
    k.at([0.08, 0.17, 0.1], [0.05, 0.2, 0], 1, () => k.part("target", [0, 0, 0], () => {
      // Blanco gigante: anillos amarillo, azul, rojo y centro celeste.
      const yellow = "#f7dc1c";
      const navy = "#26388f";
      const red = "#ef4b32";
      k.cylinder(0.56, 0.56, 0.08, yellow, [0, 0.07, 0]);
      k.ring(0.55, 0.115, yellow, [0, 0.09, 0]);
      k.ring(0.355, 0.075, navy, [0, 0.12, 0]);
      k.ring(0.205, 0.068, red, [0, 0.12, 0]);
      k.ball(0.14, "#45b8e8", [0, 0.115, 0], [1, 0.42, 1]);
      digits(k, "20", 0.085, navy, [0, 0.192, 0.205]);
      digits(k, "10", 0.085, "#ffffff", [0, 0.199, 0.355]);
      // Franjas del borde.
      for (const [start, color] of [[2.5, red], [-0.7, navy]] as const) {
        for (let i = 0; i < 4; i++) {
          const angle = start + i * 0.12;
          k.at([Math.cos(angle) * 0.55, 0.09, -Math.sin(angle) * 0.55], angle, 1, () =>
            k.add(new THREE.TorusGeometry(0.116, 0.009, 8, 30), color, [0, 0, 0], undefined, [1, 1, 2.2]),
          );
        }
      }
    }));
    // Tejo celeste en el aire.
    k.part("disc", [-0.14, 0.72, -0.08], () => k.at([-0.14, 0.72, -0.08], [0.55, 0, 0.5], 1, () => {
      k.ring(0.1, 0.045, "#2f9fe0", [0, 0, 0]);
      k.cylinder(0.1, 0.1, 0.03, "#2583c4", [0, 0, 0]);
    }));
    swimmer(k, -0.42, -0.58, 0.55, [[-0.18, 0.4, 0.12], [0.1, 0.62, 0.22]], 0, "player");
    swimmer(k, 0.1, -0.7, 0.1, undefined, 0, "fan");
    swimmer(k, 0.62, -0.52, -0.5, [[-0.16, 0.3, 0.14], [0.16, 0.3, 0.14]]);
  },

  "dinos-inflables"(k) {
    // Los cuatro trajes, en el orden de la foto.
    const suits: [number, number, number, string, string, number][] = [
      [-0.66, 0.0, 0.5, "#2f8fe0", "#c2344e", 0.02],
      [-0.24, 0.3, 0.2, "#e22b3c", "#4a1022", -0.08],
      [0.22, -0.12, 0, "#c9731f", "#6b3560", 0.14],
      [0.62, 0.26, -0.35, "#35d65a", "#a03a86", -0.1],
    ];
    let dino = 0;
    for (const [x, z, facing, body, spot, arms] of suits) {
      k.at([x, 0, z], facing, 0.96, () => k.part(`dino${dino++}`, [0, 0, 0], () => {
        dinoBody(k, body, spot, arms);
        for (const side of [-1, 1]) dinoLeg(k, body, spot, side);
      }));
    }
  },

  "plaza-blanda"(k) {
    // Goma espuma forrada: piso encastrado, escalera, rampa, túnel y pelotero.
    const [red, yellow, blue, green, pink] = ["#f0564e", "#ffcf3a", "#3f9be8", "#5cc46a", "#ff7fb0"];
    const tiles = [mix(blue, "#ffffff", 0.45), mix(yellow, "#ffffff", 0.45), mix(pink, "#ffffff", 0.45)];
    k.soft(() => {
      for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) {
        if ((x === 0 || x === 3) && (z === 0 || z === 3)) continue;
        k.box([0.462, 0.05, 0.462], tiles[(x + z * 2) % 3], [(x - 1.5) * 0.465, 0.025, (z - 1.5) * 0.465], undefined, 0.012);
      }
      k.box([0.45, 0.6, 0.42], red, [-0.45, 0.35, -0.42], undefined, 0.035);
      k.box([0.45, 0.4, 0.26], yellow, [-0.45, 0.25, -0.08], undefined, 0.035);
      k.box([0.45, 0.2, 0.26], blue, [-0.45, 0.15, 0.18], undefined, 0.035);
      const slide = new THREE.Shape();
      slide.moveTo(0, 0).lineTo(0.74, 0).lineTo(0.74, 0.05).lineTo(0, 0.58).closePath();
      k.plate(slide, 0.24, green, [-0.2, 0.05, -0.42]);
      for (const z of [-0.6, -0.24]) k.at([0, 0, 0], 0, 1, () => k.limb([-0.17, 0.66, z], [0.53, 0.15, z], 0.05, yellow));
      // Túnel: bloque con el hueco redondo.
      const tunnel = new THREE.Shape();
      tunnel.moveTo(-0.27, 0).lineTo(-0.27, 0.44).lineTo(0.27, 0.44).lineTo(0.27, 0).lineTo(0.17, 0);
      tunnel.lineTo(0.17, 0.14).absarc(0, 0.14, 0.17, 0, PI, false).lineTo(-0.17, 0).closePath();
      k.plate(tunnel, 0.26, blue, [0.6, 0.06, 0.06], [0, -0.35, 0]);
      k.cylinder(0.1, 0.1, 0.44, pink, [0.62, 0.6, 0.06], [0, -0.35, PI / 2]);
      // Pelotero cuadrado.
      for (const side of [-1, 1]) {
        k.box([0.74, 0.2, 0.1], side < 0 ? pink : red, [0.14, 0.15, 0.58 + side * 0.24], undefined, 0.03);
        k.box([0.1, 0.2, 0.4], side < 0 ? yellow : green, [0.14 + side * 0.32, 0.15, 0.58], undefined, 0.03);
      }
    }, 0.6);
    k.box([0.56, 0.1, 0.4], blue, [0.14, 0.1, 0.58], undefined, 0.02);
    const balls = [red, yellow, blue, green, pink];
    for (let i = 0; i < 40; i++) {
      const [col, row] = [i % 8, Math.floor(i / 8)];
      k.ball(0.042, balls[(i * 3 + row) % 5], [-0.1 + col * 0.068 + (row % 2) * 0.02, 0.175 + ((i * 7) % 3) * 0.014, 0.43 + row * 0.075]);
    }
    k.person([-0.45, 0.65, -0.42], PI / 2, yellow, "up", 0.8, { rig: "kid", shorts: "#3a62b5" });
    k.person([0.2, 0.03, 0.56], 0.3, blue, "up", 0.68, { hairStyle: "tail" });
  },

  kermesse(k) {
    // Los inflables de la kermés del reel: lápices para embocar aros y la mesa de los conos.
    const [blue, yellow, teal, orange, pink] = ["#1f5fd0", "#ffd61f", "#12a08a", "#f8791f", "#e0359a"];
    const tilt = 0.55;
    k.at([-0.3, 0, -0.2], 0.22, 1, () => {
      const side = new THREE.Shape();
      side.moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0.5, 0.11).lineTo(-0.4, 0.655).lineTo(-0.5, 0.66).closePath();
      for (const x of [-0.45, 0.45]) k.plate(side, 0.08, blue, [x, 0.02, 0], [0, -PI / 2, 0]);
      k.box([0.9, 0.16, 0.12], blue, [0, 0.09, 0.47], undefined, 0.05);
      k.box([0.9, 0.6, 0.1], blue, [0, 0.31, -0.45], undefined, 0.04);
      k.box([0.94, 0.24, 0.17], teal, [0, 0.78, -0.43], [-0.12, 0, 0], 0.075);
      k.at([0, 0.13, 0.47], [tilt, 0, 0], 1, () => {
        for (const x of [-0.28, 0, 0.28]) k.box([0.285, 0.1, 1.02], yellow, [x, 0, -0.52], undefined, 0.035);
        const pencils = [[blue, orange], [orange, blue], [blue, pink], [teal, orange], [orange, teal], [teal, pink], [orange, blue], [blue, teal], [teal, blue]];
        pencils.forEach(([body, tip], i) => {
          const [x, z] = [((i % 3) - 1) * 0.28, -0.2 - Math.floor(i / 3) * 0.29];
          k.cylinder(0.072, 0.076, 0.15, body, [x, 0.12, z]);
          k.cylinder(0.004, 0.077, 0.085, tip, [x, 0.235, z]);
        });
      });
    });
    k.at([0.62, 0, 0.22], -0.28, 1, () => {
      for (const z of [-0.36, 0.36]) k.box([0.5, 0.24, 0.16], orange, [0, 0.12, z], undefined, 0.05);
      k.box([0.52, 0.15, 0.94], orange, [0, 0.27, 0], undefined, 0.05);
      k.box([0.5, 0.06, 0.92], blue, [0, 0.35, 0], undefined, 0.03);
      k.tube([[0, 0.4, 0.42], [0, 0.41, 0.28], [0, 0.45, 0.14], [0, 0.41, 0], [0, 0.45, -0.14], [0, 0.41, -0.28], [0, 0.4, -0.42]], 0.06, yellow);
      for (const x of [-0.065, 0.065]) k.limb([x, 0.375, -0.41], [x, 0.375, 0.41], 0.03, teal);
      const cones = [teal, orange, yellow, "#e23b4a", pink];
      for (let i = 0; i < 10; i++) k.cylinder(0.004, 0.05, 0.12, cones[(i + (i > 4 ? 2 : 0)) % 5], [i > 4 ? 0.18 : -0.18, 0.435, ((i % 5) - 2) * 0.18]);
      // Pelotitas en el aire, sopladas desde los conos.
      k.part("balls", [0, 0.5, 0], () => {
        for (const [x, y, z, color] of [[-0.18, 0.56, 0.18, yellow], [0.18, 0.62, 0, "#39b8e8"], [-0.18, 0.6, -0.18, pink], [0.18, 0.55, 0.36, "#6bd04a"]] as const) k.ball(0.035, color, [x, y, z]);
      });
    });
    // Tacho con el número y aros de repuesto.
    k.cylinder(0.1, 0.095, 0.2, "#d8232f", [0.28, 0.1, 0.8]);
    for (const y of [0.05, 0.12, 0.19]) k.ring(0.1, 0.008, "#b81823", [0.28, y, 0.8]);
    k.cylinder(0.085, 0.085, 0.01, "#5e0d14", [0.28, 0.197, 0.8]);
    k.person([-0.28, 0, 0.74], PI + 0.3, "#23407f", "front", 1.1, { hands: [[-0.17, 0.22, 0.05], [0.12, 0.44, 0.24]], rig: "player" });
    k.part("ring", [-0.49, 0.56, 0.52], () => k.at([-0.49, 0.56, 0.52], [0.5, 0, 0.15], 1, () => k.ring(0.115, 0.016, "#cfd4dc", [0, 0, 0])));
  },

  "combo-a-medida"(k) {
    const { tone, light, deep, cream } = k.palette;
    k.box([1.0, 0.72, 1.0], tone, [0, 0.36, 0], undefined, 0.08);
    k.box([0.2, 0.735, 1.04], cream, [0, 0.365, 0], undefined, 0.03);
    k.box([1.04, 0.735, 0.2], cream, [0, 0.365, 0], undefined, 0.03);
    const extras = ["#ffca05", "#ff5095", "#32a875"];
    // Lo que salta de la caja al abrirse.
    for (let i = 0; i < 4; i++) k.part(`gift${i}`, [0, 0.6, 0], () => k.ball(0.1, [...extras, tone][i], [0, 0.6, 0]));
    k.part("lid", [0, 0.76, 0], () => {
      k.box([1.12, 0.2, 1.12], light, [0, 0.76, 0], undefined, 0.08);
      k.box([0.2, 0.22, 1.15], cream, [0, 0.77, 0], undefined, 0.03);
      k.box([1.15, 0.22, 0.2], cream, [0, 0.77, 0], undefined, 0.03);
      for (const side of [-1, 1]) {
        k.tube([[0, 0.9, 0], [side * 0.2, 1.18, 0], [side * 0.42, 1.2, 0], [side * 0.36, 0.98, 0], [0, 0.9, 0]], 0.07, deep);
      }
      k.ball(0.11, deep, [0, 0.93, 0]);
    });
    // Juegos en miniatura alrededor.
    football(k, 0.13, [0.74, 0.13, 0.3]);
    for (let level = 0; level < 6; level++) for (let i = -1; i <= 1; i++) {
      k.wood(level % 2 ? [0.066, 0.045, 0.21] : [0.21, 0.045, 0.066], level % 2 ? [0.5 + i * 0.07, 0.024 + level * 0.048, 0.72] : [0.5, 0.024 + level * 0.048, 0.72 + i * 0.07], undefined, ((level * 5 + i + 1) % 7) / 7, 0.008);
    }
    k.ring(0.12, 0.055, "#ffca05", [0.12, 0.055, 0.8]);
    for (let i = 0; i < 4; i++) k.at([0.12, 0.055, 0.8], (i * PI) / 2, 1, () => k.add(new THREE.TorusGeometry(0.056, 0.009, 6, 16), "#ff5095", [0.12, 0, 0], undefined, [1, 1, 3]));
  },

  "animacion-y-desafios-por-equipos"(k) {
    // La ronda de los reels: los chicos de la mano y el profe en el medio, montado en el pato.
    const kids = ["#e0382f", "#24a3e0", "#ff7fb0", "#ffca05", "#f4f4f2"];
    const radius = 0.74;
    k.part("round", [0, 0, 0], () => {
      kids.forEach((color, i) => {
        const angle = ((i + 0.5) / kids.length) * PI * 2;
        const at: Vec = [Math.sin(angle) * radius, 0, Math.cos(angle) * radius];
        k.person(at, angle + PI, color, "down", 0.88, {
          hands: [[-0.46, 0.34, 0.31], [0.46, 0.34, 0.31]], stride: i % 2 ? 0.05 : -0.05,
        });
      });
    });
    k.part("duck", [0, 0, 0], () => {
      const [yellow, orange, black] = ["#ffd83a", "#f47a1f", "#1b1512"];
      k.person([0, 0.2, 0], 0, "#f4f4f2", "front", 1.3, { hair: "#2b1a0b", hands: [[-0.17, 0.3, 0.12], [0.07, 0.5, 0.15]], hairStyle: "short" });
      k.ball(0.25, yellow, [0, 0.36, -0.03], [1, 0.86, 1.15]);
      k.ball(0.17, yellow, [0, 0.5, 0.25], [1.05, 1, 0.92]);
      k.limb([0, 0.45, -0.28], [0, 0.55, -0.36], 0.06, yellow);
      for (const side of [-1, 1]) {
        k.limb([side * 0.1, 0.22, 0], [side * 0.11, 0.07, 0], 0.07, orange);
        k.ball(0.085, orange, [side * 0.11, 0.035, 0.04], [0.95, 0.45, 1.45]);
        k.ball(0.09, yellow, [side * 0.235, 0.38, -0.06], [0.45, 0.8, 1.2]);
        k.ball(0.042, "#ffffff", [side * 0.075, 0.545, 0.375], [0.8, 1.2, 0.5]);
        k.ball(0.027, black, [side * 0.073, 0.54, 0.392], [0.8, 1.2, 0.5]);
        k.ball(0.009, "#ffffff", [side * 0.066, 0.556, 0.406]);
      }
      k.ball(0.075, orange, [0, 0.475, 0.41], [1.35, 0.55, 1]);
      k.ball(0.06, "#d95f12", [0, 0.445, 0.395], [1.1, 0.45, 0.9]);
      k.ball(0.03, yellow, [0, 0.68, 0.24], [0.7, 1.5, 0.7]);
      // Gorra y megáfono.
      k.add(new THREE.SphereGeometry(0.15, 20, 8, 0, PI * 2, 0, 1.25), "#12b5b0", [0, 0.95, -0.005], [-0.3, 0, 0]);
      k.ball(0.09, "#0f9a96", [0, 1.012, 0.16], [1.1, 0.16, 1], [-0.2, 0, 0]);
      k.part("horn", [0.1, 0.87, 0.17], () => k.at([0.1, 0.865, 0.17], [0.05, 0.75, 0], 1, () => {
        k.cylinder(0.095, 0.03, 0.2, "#f7f7f5", [0, 0, 0.14], [PI / 2, 0, 0]);
        k.ring(0.095, 0.014, orange, [0, 0, 0.24], [PI / 2, 0, 0]);
        k.cylinder(0.034, 0.034, 0.07, orange, [0, 0, 0.02], [PI / 2, 0, 0]);
      }));
    });
  },
};

/** Castillo inflable para los juegos que todavía no tienen su miniatura. */
function castle(k: Kit) {
  const { tone, light, deep, cream } = k.palette;
  k.box([1.4, 0.28, 1.2], tone, [0, 0.14, 0], undefined, 0.12);
  for (const x of [-0.58, 0.58]) {
    for (const z of [-0.48, 0.48]) {
      k.limb([x, 0.3, z], [x, 0.95, z], 0.14, z < 0 ? light : cream);
      k.cylinder(0, 0.2, 0.32, deep, [x, 1.22, z]);
    }
  }
  for (const y of [0.42, 0.62, 0.82]) {
    k.limb([-0.5, y, -0.5], [0.5, y, -0.5], 0.09, y === 0.62 ? cream : tone);
    for (const x of [-0.6, 0.6]) k.limb([x, y, -0.4], [x, y, 0.4], 0.08, y === 0.62 ? cream : tone);
  }
  k.person([0, 0.34, 0.05], 0, deep, "up", 1.1, { rig: "kid" });
}

/** Con pileta, para los juegos acuáticos nuevos. */
function floatingRings(k: Kit) {
  const { tone, light } = k.palette;
  pool(k);
  k.ring(0.28, 0.12, tone, [-0.35, 0.24, -0.2]);
  k.ring(0.24, 0.1, "#ffca05", [0.42, 0.23, 0.25]);
  k.ball(0.2, light, [0.3, 0.36, -0.45]);
  swimmer(k, -0.1, 0.45, 0.4, undefined, 0, "kid");
}

export function buildModel(kit: Kit, gameId: string, category: CategoryId) {
  const known = Object.prototype.hasOwnProperty.call(models, gameId) ? models[gameId] : undefined;
  (known ?? (category === "agua" ? floatingRings : castle))(kit);
}
