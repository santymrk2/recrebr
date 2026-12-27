import * as THREE from "three";
import type { Kit, Vec } from "@/components/island/kit";

// Rulo y Belu en versión muñeco, a partir de su foto de "Quiénes somos". Las cabezas
// miden 1 de radio, están centradas en el origen y miran a +z.

const WHITE = "#fffdf8";
const DARK = "#17100c";
const MOUTH = "#7c2230";
const LOGO_BLUE = "#58c4d8";

/** Ojos, nariz, orejas, cejas y sonrisa. */
function face(k: Kit, skin: string, brow: string, browSize: number, lip: string) {
  k.ball(1, skin, [0, 0, 0], [0.92, 1, 0.92]);
  k.ball(0.13, skin, [0, -0.08, 0.93], [0.95, 0.9, 1]);
  for (const side of [-1, 1]) {
    k.ball(0.2, skin, [side * 0.92, -0.05, 0], [0.55, 1, 0.8]);
    k.ball(0.165, WHITE, [side * 0.33, 0.13, 0.8], [1, 1.05, 0.55]);
    k.ball(0.095, "#3a2417", [side * 0.32, 0.13, 0.875], [1, 1.1, 0.5]);
    k.ball(0.032, WHITE, [side * 0.32 + 0.035, 0.175, 0.925]);
    k.tube([[side * 0.15, 0.4, 0.86], [side * 0.34, 0.47, 0.79], [side * 0.54, 0.37, 0.7]], browSize, brow);
  }
  // Sonrisa con dientes.
  const smile = (width: number, z: number): Vec[] =>
    [-1, -0.55, 0, 0.55, 1].map((t) => [t * width, -0.46 + t * t * 0.16, z - t * t * 0.09]);
  k.tube(smile(0.3, 0.88), 0.1, lip);
  k.tube(smile(0.26, 0.94), 0.072, WHITE);
}

export function ruloHead(k: Kit) {
  const skin = "#d99e76";
  const cap = "#b59a7d";
  // Barba tupida: cubre la mandíbula y sube hasta las orejas.
  k.add(new THREE.SphereGeometry(1.05, 32, 20, 0, Math.PI * 2, Math.PI * 0.63, Math.PI * 0.37), DARK, [0, 0.02, 0.01], undefined, [0.94, 1.03, 0.95]);
  k.patches([0, 0.02, 0.01], [0.98, 1.07, 0.99], [DARK, "#241811"], 150, 0.14, (n) => n.y < -0.42 && n.y > -0.98 && !(n.z > 0.72 && n.y > -0.62 && Math.abs(n.x) < 0.42));
  face(k, skin, DARK, 0.062, MOUTH);
  k.tube([[-0.42, -0.27, 0.86], [-0.2, -0.24, 0.96], [0, -0.28, 0.99], [0.2, -0.24, 0.96], [0.42, -0.27, 0.86]], 0.062, DARK);
  for (const side of [-1, 1]) {
    k.limb([side * 0.83, 0.3, 0.12], [side * 0.8, -0.42, 0.24], 0.17, DARK);
  }
  // Rulos que asoman por debajo de la gorra.
  for (let i = 0; i < 22; i++) {
    const angle = -0.28 + (i / 21) * (Math.PI + 0.56);
    k.ball(0.17 + (i % 3) * 0.025, i % 2 ? DARK : "#241811", [Math.cos(angle) * 0.88, 0.3 - (i % 2) * 0.2, -Math.sin(angle) * 0.86]);
  }
  for (let i = 0; i < 7; i++) k.ball(0.12, DARK, [(i - 3) * 0.2, 0.55 - Math.abs(i - 3) * 0.025, 0.8 - (i - 3) ** 2 * 0.032]);
  // Gorra con visera y el logo.
  k.add(new THREE.SphereGeometry(1.04, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), cap, [0, 0.3, -0.02], [-0.1, 0, 0], [0.98, 0.86, 0.98]);
  k.add(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 32, 1, false, -Math.PI / 2, Math.PI), cap, [0, 0.62, 0.72], [0.2, 0, 0], [1, 1, 0.95]);
  k.ball(0.08, cap, [0, 1.19, -0.05], [1, 0.6, 1]);
  k.at([0, 0.84, 0.86], [-0.55, 0, 0], 1, () => {
    for (const x of [-0.2, 0, 0.2]) k.box([0.17, 0.22, 0.12], LOGO_BLUE, [x, 0, 0], undefined, 0.03);
  });
}

export function beluHead(k: Kit) {
  const skin = "#f1c3a3";
  const brown = "#6a4a32";
  const honey = "#b57c3f";
  face(k, skin, "#5b3d28", 0.034, "#c9606a");
  for (const side of [-1, 1]) k.ball(0.14, "#eda58f", [side * 0.56, -0.17, 0.69], [1, 0.7, 0.35]);
  // Pelo tirante hacia atrás.
  k.add(new THREE.SphereGeometry(1.04, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.56), brown, [0, 0.03, -0.09], [-0.8, 0, 0], [0.97, 1.03, 0.97]);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.19;
    k.tube([[x, 0.8 - x * x * 0.42, 0.56 - x * x * 0.35], [x * 0.8, 0.98 - x * x * 0.2, 0.3], [x * 0.3, 1.06, -0.32]], 0.05, i % 2 ? brown : "#7c5839");
  }
  // Cola alta con colita gris y rulos que se aclaran hacia las puntas.
  k.ring(0.2, 0.1, "#9db0ab", [0, 1.06, -0.48], [-0.5, 0, 0]);
  const curl = (at: Vec, size: number, i: number, far: number) => k.ball(size, far > 0.55 ? (i % 2 ? honey : "#c8924f") : i % 2 ? brown : "#8a5f3a", at);
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const turn = i * 2.4;
    const wide = 0.14 + Math.sin(t * Math.PI) * 0.26;
    curl([Math.cos(turn) * wide + t * 0.62, 1.22 - t * 1.75 - t * t * 0.25, -0.72 - Math.sin(t * Math.PI) * 0.3 + Math.sin(turn) * wide], 0.2 - t * 0.055, i, t);
  }
  // Aros.
  for (const side of [-1, 1]) k.ring(0.1, 0.022, "#d9b25a", [side * 0.98, -0.34, 0.05], [Math.PI / 2, 0, 0]);
}

/** Cuerpo sin piernas, parado en y = 0, con la remera de B&R. */
export function headsBody(k: Kit, shorts: string, skin: string) {
  k.add(new THREE.CapsuleGeometry(0.2, 0.14, 6, 20), WHITE, [0, 0.46, 0], undefined, [1.15, 1, 0.9]);
  k.ball(0.225, shorts, [0, 0.31, 0], [1.05, 0.6, 0.9]);
  k.box([0.13, 0.045, 0.03], "#ff7a00", [0.09, 0.53, 0.175], undefined, 0.012);
  k.box([0.13, 0.05, 0.03], LOGO_BLUE, [0.09, 0.475, 0.18], undefined, 0.012);
  for (const side of [-1, 1]) {
    k.limb([side * 0.2, 0.55, 0], [side * 0.3, 0.44, 0.03], 0.075, WHITE);
    k.limb([side * 0.3, 0.44, 0.03], [side * 0.34, 0.33, 0.08], 0.05, skin);
    k.ball(0.065, skin, [side * 0.35, 0.3, 0.09]);
  }
}

/** Pierna con botín que cuelga desde la cadera (el origen) y apunta a +z. */
export function headsLeg(k: Kit, shorts: string, skin: string, shoe: string) {
  k.limb([0, 0, 0], [0, -0.07, 0], 0.095, shorts);
  k.limb([0, -0.08, 0], [0, -0.19, 0], 0.06, skin);
  k.ball(0.115, shoe, [0, -0.235, 0.06], [0.85, 0.65, 1.55]);
}
