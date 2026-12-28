import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CategoryId } from "@/lib/config/types";
import type { Kit, Vec } from "./kit";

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
const SUMO_YELLOW = "#dca63a";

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
  k.person([x, -0.08 + jump, z], facing, "", "up", scale, { bare: true, shorts: "#22252e", hands, rig });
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

export function football(k: Kit, radius: number, position: Vec) {
  k.ball(radius, "#ffffff", position);
  const phi = (1 + Math.sqrt(5)) / 2;
  const spots: Vec[] = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) spots.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (const spot of spots) {
    const dir = new THREE.Vector3(...spot).normalize().multiplyScalar(radius * 0.8);
    k.ball(radius * 0.3, k.palette.dark, [position[0] + dir.x, position[1] + dir.y, position[2] + dir.z]);
  }
}

const DINO_BLACK = "#17131a";

export function dinoLeg(k: Kit, body: string, spot: string, side: number) {
  k.limb([side * 0.1, 0.36, 0], [side * 0.12, 0.13, 0.01], 0.105, body);
  k.patches([side * 0.115, 0.22, 0.005], [0.113, 0.2, 0.113], [spot], 26, 0.026, (n) => n.x * side > -0.3);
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
  // Costura y rayas de la panza.
  k.limb([0, 0.3, 0.205], [0, 0.72, 0.18], 0.006, black);
  for (const y of [0.42, 0.5, 0.58]) for (const side of [-1, 1]) {
    k.limb([side * 0.09, y, 0.2], [side * 0.17, y + 0.045, 0.125], 0.006, black);
  }
  k.patches([0, 0.62, -0.01], [0.175, 0.3, 0.175], [spot], 34, 0.024, (n) => n.z < -0.1);
  // Cola hasta el piso.
  k.tube([[0, 0.38, -0.12], [0.02, 0.22, -0.32], [0.08, 0.1, -0.5]], 0.09, body);
  k.limb([0.08, 0.1, -0.5], [0.17, 0.06, -0.68], 0.045, body);

  // Cabeza: mandíbulas separadas, interior negro, lengua y dientes.
  k.at([0, 1.0, 0.03], 0, 1, () => {
    k.ball(0.135, body, [0, 0.02, -0.03], [1, 1.1, 1]);
    k.ball(0.12, black, [0, 0.05, 0.07], [0.88, 1, 0.95]);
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
    // Capucha cuadrada con la cara a la vista.
    k.ball(0.14, skin, [0, 0.99, 0.045], [0.95, 1.05, 1]);
    for (const side of [-1, 1]) {
      k.box([0.07, 0.3, 0.27], suit, [side * 0.145, 1.02, 0], undefined, 0.035);
      k.ball(0.017, "#1b120b", [side * 0.05, 1.0, 0.18]);
    }
    k.box([0.34, 0.09, 0.3], suit, [0, 1.16, 0.01], undefined, 0.04);
    k.box([0.32, 0.32, 0.1], suit, [0, 1.02, -0.11], undefined, 0.045);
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

/** Pistola láser que apunta a +x, con el caño a 0,72 de alto. */
export function laserBlaster(k: Kit) {
  const { tone, deep, cream, dark } = k.palette;
  k.box([0.72, 0.26, 0.2], cream, [0, 0.72, 0], undefined, 0.1);
  k.box([0.46, 0.1, 0.23], tone, [-0.05, 0.78, 0], undefined, 0.05);
  k.cylinder(0.05, 0.09, 0.3, deep, [0.48, 0.72, 0], [0, 0, -PI / 2]);
  for (const x of [0.4, 0.5, 0.6]) k.ring(0.1, 0.022, LASER_BEAM, [x, 0.72, 0], [0, 0, PI / 2]);
  k.limb([-0.18, 0.58, 0], [-0.27, 0.22, 0], 0.09, tone);
  k.ring(0.08, 0.02, dark, [0.0, 0.53, 0], [PI / 2, 0, 0]);
  k.box([0.2, 0.08, 0.06], dark, [-0.1, 0.9, 0]);
}

/** Radios de los tres discos del blanco, de afuera hacia el centro. */
export const TARGET_RINGS = [0.32, 0.22, 0.11] as const;

/** Blanco centrado en el origen, de frente a +z. */
export function laserTarget(k: Kit) {
  const colors = [k.palette.light, k.palette.tone, LASER_BEAM];
  TARGET_RINGS.forEach((radius, i) => k.cylinder(radius, radius, 0.07, colors[i], [0, 0, i * 0.03], [PI / 2, 0, 0]));
}

/** Los retratos de Quién Soy que se descartan al tocarlo. */
export const FOLDING_CARDS = [1, 2, 4, 5, 8];

const models: Record<string, (k: Kit) => void> = {
  "gel-blaster"(k) {
    const { tone } = k.palette;
    // Trinchera cubierta con red de camuflaje.
    const camo = ["#4d5b33", "#8a7a55", "#2f3a24", "#b3a079"];
    const mounds: [Vec, Vec][] = [
      [[-0.42, 0.04, 0.42], [0.5, 0.4, 0.3]],
      [[0.42, 0.04, 0.5], [0.52, 0.5, 0.32]],
      [[0.02, 0.04, 0.5], [0.4, 0.33, 0.28]],
    ];
    for (const [center, radii] of mounds) {
      k.add(new THREE.SphereGeometry(1, 28, 18, 0, PI * 2, 0, PI / 2 + 0.1), "#74704a", center, undefined, radii);
      k.patches(center, radii, camo, 120, 0.075, (normal) => normal.y > 0.05);
    }
    // El jugador apunta por encima, de perfil para que se vea la lanzadora.
    k.at([-0.16, 0, -0.2], PI / 2 - 0.42, 1.85, () => {
      for (let i = 0; i < 3; i++) k.part(`shot${i}`, [0.055, 0.485, 0.5], () => k.ball(0.022, i % 2 ? "#2fa8e6" : tone, [0.055, 0.485, 0.5]));
      k.part("player", [0, 0, 0], () => {
      k.person([0, 0, 0], 0, "#1f57d6", "front", 1, {
        skin: "#e3a577", stride: 0.05, hands: [[0.03, 0.43, 0.33], [0.075, 0.4, 0.13]],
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
    k.at([-0.28, 0.05, 0.1], [0, 0.25, 0.1], 0.95, () => {
      k.part("gun", [-0.2, 0.3, 0], () => laserBlaster(k));
      k.part("beam", [0.68, 0.72, 0], () => k.limb([0.68, 0.72, 0], [1.02, 0.72, 0], 0.022, LASER_BEAM));
    });
    k.at([0.72, 0, -0.18], -PI / 2 + 0.25, 1, () => {
      k.cylinder(0.05, 0.16, 0.5, k.palette.deep, [0, 0.25, 0]);
      k.at([0, 0.82, 0], 0, 1, () => k.part("target", [0, 0, 0], () => laserTarget(k)));
    });
  },

  gladiadores(k) {
    const { tone, light, deep, cream } = k.palette;
    k.box([1.7, 0.2, 1.05], light, [0, 0.1, 0], undefined, 0.1);
    for (const z of [-0.5, 0.5]) k.limb([-0.8, 0.24, z], [0.8, 0.24, z], 0.09, tone);
    for (const side of [-1, 1]) {
      k.cylinder(0.2, 0.28, 0.45, side < 0 ? tone : deep, [side * 0.42, 0.42, 0]);
      k.cylinder(0.24, 0.24, 0.07, cream, [side * 0.42, 0.66, 0]);
      k.at([side * 0.42, 0.69, 0], (-side * PI) / 2, 1, () => k.part(side < 0 ? "left" : "right", [0, 0, 0], () => {
        k.person([0, 0, 0], 0, side < 0 ? deep : tone, "front", 1.15);
        k.limb([-0.3, 0.3, 0.26], [0.3, 0.52, 0.26], 0.025, cream);
        k.limb([-0.4, 0.26, 0.26], [-0.26, 0.31, 0.26], 0.08, tone);
        k.limb([0.26, 0.5, 0.26], [0.4, 0.55, 0.26], 0.08, tone);
      }));
    }
  },

  "toro-mecanico"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    k.cylinder(0.9, 0.9, 0.12, light, [0, 0.06, 0]);
    k.ring(0.8, 0.2, tone, [0, 0.2, 0]);
    k.cylinder(0.12, 0.2, 0.35, dark, [0, 0.3, 0]);
    k.at([0, 0.72, 0], [0, 0.5, 0.16], 1, () => k.part("bull", [0, -0.2, 0], () => {
      k.limb([-0.32, 0, 0], [0.24, 0, 0], 0.24, deep);
      k.ball(0.25, deep, [0.28, 0.06, 0]);
      k.ball(0.19, deep, [0.56, 0.14, 0], [1.1, 1, 0.95]);
      k.ball(0.12, cream, [0.72, 0.08, 0], [0.9, 0.85, 1.1]);
      for (const side of [-1, 1]) {
        k.tube([[0.52, 0.27, side * 0.12], [0.56, 0.34, side * 0.28], [0.62, 0.48, side * 0.3]], 0.04, cream);
        k.ball(0.03, "#ffffff", [0.68, 0.22, side * 0.1]);
        k.ball(0.018, dark, [0.7, 0.22, side * 0.105]);
        k.ball(0.025, dark, [0.82, 0.09, side * 0.05]);
      }
      k.tube([[-0.54, 0.05, 0], [-0.7, 0.12, 0.05], [-0.74, -0.12, 0.08]], 0.03, dark);
      k.cylinder(0.255, 0.255, 0.26, tone, [-0.06, 0.01, 0], [0, 0, PI / 2]);
      k.person([-0.06, 0.14, 0], PI / 2, cream, "up", 1.05);
    }));
  },

  "carrera-de-obstaculos"(k) {
    const { tone, light, deep, cream } = k.palette;
    k.at([0, 0, 0], 0.3, 1, () => {
      k.box([1.85, 0.16, 0.9], light, [0, 0.08, 0], undefined, 0.07);
      for (const z of [-0.42, 0.42]) k.limb([-0.8, 0.24, z], [0.8, 0.24, z], 0.1, tone);
      k.arch(0.72, 0.85, 0.09, deep, [0, 0, 0]);
      k.at([-0.78, 0.12, 0], PI / 2, 1, () => k.arch(0.72, 0.85, 0.09, cream));
      for (const [x, z] of [[-0.42, -0.18], [-0.42, 0.18], [-0.14, 0]] as const) {
        k.limb([x, 0.2, z], [x, 0.55, z], 0.09, z ? tone : cream);
      }
      const ramp = new THREE.Shape();
      ramp.moveTo(0, 0);
      ramp.lineTo(0.8, 0);
      ramp.lineTo(0.45, 0.62);
      ramp.lineTo(0.3, 0.62);
      ramp.closePath();
      k.plate(ramp, 0.62, tone, [0.1, 0.16, 0]);
      for (let i = 1; i < 4; i++) k.limb([0.12 + i * 0.09, 0.16 + i * 0.17, -0.26], [0.12 + i * 0.09, 0.16 + i * 0.17, 0.26], 0.03, cream);
      k.person([0.47, 0.8, 0.05], PI / 2, deep, "up", 0.85, { rig: "runner" });
    });
  },

  "burbu-futbol"(k) {
    const { tone, light, deep } = k.palette;
    const player = (name: string, x: number, z: number, facing: number, color: string) => k.part(name, [x, 0.13, z], () => {
      k.person([x, 0.02, z], facing, color, "down", 1.2);
      k.bubble(0.43, light, [x, 0.56, z]);
      k.ring(0.42, 0.028, color, [x, 0.56, z]);
      k.ring(0.29, 0.028, color, [x, 0.88, z]);
      k.ring(0.29, 0.028, color, [x, 0.25, z]);
    });
    player("left", -0.48, -0.15, PI / 2, tone);
    player("right", 0.5, -0.3, -PI / 2, deep);
    k.part("ball", [0.05, 0.17, 0.52], () => football(k, 0.17, [0.05, 0.17, 0.52]));
  },

  "futbol-pool"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    k.at([0, 0, 0], 0.3, 1, () => {
      k.box([1.8, 0.18, 1.1], tone, [0, 0.09, 0]);
      for (const z of [-0.54, 0.54]) k.limb([-0.8, 0.22, z], [0.8, 0.22, z], 0.09, deep);
      for (const x of [-0.88, 0.88]) k.limb([x, 0.22, -0.46], [x, 0.22, 0.46], 0.09, deep);
      for (const x of [-0.78, 0, 0.78]) for (const z of [-0.45, 0.45]) k.cylinder(0.1, 0.1, 0.03, dark, [x, 0.185, z]);
      const colors = ["#ffca05", "#f24e3f", "#00b4d8", "#7652b7", "#ff7a00", light];
      let index = 0;
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i <= row; i++) {
          const z = (i - row / 2) * 0.21;
          const at: Vec = [0.22 + row * 0.18, 0.28, z];
          k.part(`ball${index}`, at, () => k.ball(0.1, colors[index++], at));
        }
      }
      k.part("cue", [-0.3, 0.28, 0.05], () => k.ball(0.1, "#ffffff", [-0.3, 0.28, 0.05]));
      k.person([-0.56, 0.18, 0.1], PI / 2, cream, "down", 1.15);
    });
  },

  hyperfutbol(k) {
    const { tone, light, deep, cream } = k.palette;
    k.at([0, 0, 0], 0.3, 1, () => {
      k.box([1.8, 0.1, 1.2], light, [0, 0.05, 0]);
      k.box([0.03, 0.02, 1.0], "#ffffff", [0, 0.105, 0], undefined, 0.005);
      k.ring(0.2, 0.015, "#ffffff", [0, 0.105, 0]);
      for (const y of [0.18, 0.36]) {
        for (const z of [-0.58, 0.58]) k.limb([-0.78, y, z], [0.78, y, z], 0.1, y < 0.2 ? tone : cream);
        for (const x of [-0.86, 0.86]) {
          for (const side of [-1, 1]) k.limb([x, y, side * 0.52], [x, y, side * 0.34], 0.1, y < 0.2 ? tone : cream);
        }
      }
      for (const x of [-0.86, 0.86]) k.at([x, 0.08, 0], PI / 2, 1, () => k.arch(0.56, 0.62, 0.07, deep));
      k.person([-0.32, 0.1, 0.12], PI / 2, tone, "down", 1.05, { rig: "left" });
      k.person([0.36, 0.1, -0.16], -PI / 2, deep, "up", 1.05, { rig: "right" });
      k.part("ball", [0.02, 0.2, 0.08], () => football(k, 0.1, [0.02, 0.2, 0.08]));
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
    const { tone } = k.palette;
    const sage = "#9db892";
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
      for (const z of [-0.045, 0.045]) k.cutWood(board(), 0.018, [0, 0, z], undefined, 0.35);
      for (let i = 0; i <= cols; i++) k.wood([0.014, h, 0.06], [(i - cols / 2) * cell, h / 2, 0], undefined, 0.6, 0.004);
      for (const side of [-1, 1]) {
        k.wood([0.04, h + 0.02, 0.13], [side * (w + 0.022), h / 2, 0], undefined, 0.55);
        k.wood([0.07, 0.05, 0.42], [side * (w + 0.022), 0.02, 0], undefined, 0.55);
      }
      chips.forEach((line, row) =>
        [...line].forEach((chip, col) => {
          if (chip === ".") return;
          k.cylinder(0.076, 0.076, 0.045, chip === "o" ? sage : tone, [(col - (cols - 1) / 2) * cell, 0.045 + (row + 0.5) * cell, 0], [PI / 2, 0, 0]);
        }),
      );
      // La ficha que está por caer.
      k.part("chip", [cell, h + 0.075, 0], () => k.cylinder(0.076, 0.076, 0.045, sage, [cell, h + 0.075, 0], [PI / 2, 0, 0]));
    });
    k.person([0.5, 0, -0.62], -0.35, "#1f57d6", "up", 1.75, { hands: [[-0.16, 0.8, 0.27], [0.17, 0.22, 0.06]], rig: "player" });
    k.person([-0.5, 0, -0.66], 0.2, "#8fc3ea", "down", 1.6, { rig: "rival" });
    for (let i = 0; i < 4; i++) k.cylinder(0.076, 0.076, 0.03, i % 2 ? sage : tone, [0.62, 0.255 + i * 0.031, 0.22]);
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
    const { tone, light, deep, cream } = k.palette;
    k.cylinder(0.98, 0.98, 0.07, cream, [0, 0.035, 0]);
    k.box([0.45, 0.6, 0.45], tone, [-0.45, 0.36, -0.42], undefined, 0.06);
    k.box([0.45, 0.4, 0.3], light, [-0.45, 0.26, -0.06], undefined, 0.06);
    k.box([0.45, 0.2, 0.3], deep, [-0.45, 0.16, 0.22], undefined, 0.06);
    const slide = new THREE.Shape();
    slide.moveTo(0, 0).lineTo(0.72, 0).lineTo(0.72, 0.06).lineTo(0, 0.58).closePath();
    k.plate(slide, 0.38, light, [-0.2, 0.07, -0.42]);
    k.arch(0.5, 0.52, 0.09, tone, [0.52, 0.07, 0.02]);
    k.ring(0.3, 0.1, deep, [0.18, 0.14, 0.55]);
    const balls = [tone, light, "#ffca05", "#00b4d8"];
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4;
      const radius = Math.sqrt(i / 12) * 0.24;
      k.ball(0.075, balls[i % 4], [0.18 + Math.cos(angle) * radius, 0.15, 0.55 + Math.sin(angle) * radius]);
    }
    k.person([-0.45, 0.66, -0.42], PI / 2, cream, "up", 0.8, { rig: "kid" });
  },

  kermesse(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    for (const x of [-0.72, 0.72]) for (const z of [-0.38, 0.38]) k.limb([x, 0.05, z], [x, 1.05, z], 0.04, cream);
    k.box([1.5, 0.45, 0.12], tone, [0, 0.24, 0.38], undefined, 0.04);
    k.box([1.6, 0.07, 0.3], cream, [0, 0.49, 0.38], undefined, 0.03);
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.235;
      const color = i % 2 ? cream : tone;
      k.box([0.235, 0.05, 1.05], color, [x, 1.2, 0.06], [0.28, 0, 0], 0.02);
      k.cylinder(0.117, 0.117, 0.05, color, [x, 1.05, 0.56], [PI / 2, 0, 0]);
    }
    k.box([1.45, 0.05, 0.25], deep, [0, 0.62, -0.32], undefined, 0.02);
    [[0, -0.18], [0, 0], [0, 0.18], [1, -0.09], [1, 0.09], [2, 0]].forEach(([level, x], i) => {
      const at: Vec = [x, 0.72 + level * 0.155, -0.32];
      k.part(`can${i}`, at, () => k.cylinder(0.07, 0.07, 0.15, [light, tone, "#ffca05"][i % 3], at));
    });
    for (const x of [-0.5, 0.5]) k.ball(0.12, x < 0 ? "#ffca05" : "#00b4d8", [x, 0.76, -0.32]);
    k.part("ball", [0.45, 0.59, 0.38], () => k.ball(0.07, dark, [0.45, 0.59, 0.38]));
    k.person([0.1, 0, 0.82], PI, deep, "up", 1.05, { rig: "player" });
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
    extras.forEach((color, i) => k.ball(0.13, color, [0.72 - i * 0.1, 0.13, 0.25 + i * 0.27]));
  },

  "animacion-y-desafios-por-equipos"(k) {
    const { tone, light, deep, cream } = k.palette;
    [[0, 0.5, tone], [-0.5, 0.34, light], [0.5, 0.22, deep]].forEach(([x, height, color]) =>
      k.box([0.48, height as number, 0.5], color as string, [x as number, (height as number) / 2, -0.25], undefined, 0.05),
    );
    k.person([0, 0.5, -0.25], 0, cream, "up", 1.15, { rig: "first" });
    k.person([-0.5, 0.34, -0.25], 0, tone, "up", 1.05, { rig: "second" });
    k.person([0.5, 0.22, -0.25], 0, light, "up", 1.05, { rig: "third" });
    k.at([0.05, 0.36, 0.5], [0, 0.4, 0.3], 1, () => k.part("horn", [0, -0.2, 0], () => {
      k.cylinder(0.27, 0.07, 0.5, tone, [0.12, 0, 0], [0, 0, -PI / 2]);
      k.ring(0.27, 0.04, cream, [0.37, 0, 0], [0, 0, PI / 2]);
      k.cylinder(0.08, 0.08, 0.16, deep, [-0.18, 0, 0], [0, 0, PI / 2]);
      k.limb([-0.05, -0.08, 0], [-0.08, -0.25, 0], 0.045, deep);
    }));
    for (const x of [-0.6, 0.68]) {
      k.cylinder(0.02, 0.12, 0.3, "#ff7a00", [x, 0.17, 0.42]);
      k.cylinder(0.15, 0.15, 0.04, "#ff7a00", [x, 0.02, 0.42]);
      k.cylinder(0.055, 0.075, 0.07, cream, [x, 0.17, 0.42]);
    }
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
