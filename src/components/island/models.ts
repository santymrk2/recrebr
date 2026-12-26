import * as THREE from "three";
import type { CategoryId } from "@/lib/config/types";
import type { Kit, Vec } from "./kit";

// Una miniatura por juego, armada con piezas simples. Ocupan un círculo de
// radio 1 apoyado en y = 0 y miran hacia +z. La clave es el id del juego; un
// juego nuevo cargado en /admin usa el modelo genérico de más abajo.

const PI = Math.PI;
const WATER = "#5fd3ee";

/** Pileta redonda; lo que flota va en y ≈ 0,2. */
function pool(k: Kit) {
  k.cylinder(0.98, 0.98, 0.16, WATER, [0, 0.1, 0]);
  k.ring(0.98, 0.1, k.palette.cream, [0, 0.14, 0]);
  k.ring(0.6, 0.012, "#c9f3fb", [0.1, 0.182, 0.1]);
  k.ring(0.3, 0.012, "#c9f3fb", [-0.4, 0.182, 0.35]);
}

/** Jugador con el agua a la cintura. */
const swimmer = (k: Kit, x: number, z: number, facing: number, color: string) =>
  k.person([x, -0.06, z], facing, color, "up", 0.95);

function football(k: Kit, radius: number, position: Vec) {
  k.ball(radius, "#ffffff", position);
  const phi = (1 + Math.sqrt(5)) / 2;
  const spots: Vec[] = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) spots.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (const spot of spots) {
    const dir = new THREE.Vector3(...spot).normalize().multiplyScalar(radius * 0.8);
    k.ball(radius * 0.3, k.palette.dark, [position[0] + dir.x, position[1] + dir.y, position[2] + dir.z]);
  }
}

function net(k: Kit, width: number, height: number, position: Vec, cells = 6) {
  const [x, y, z] = position;
  for (let i = 0; i <= cells; i++) {
    const at = -width / 2 + (i / cells) * width;
    k.limb([x + at, y, z], [x + at, y + height, z], 0.008, "#ffffff");
  }
  const rows = Math.max(2, Math.round((cells * height) / width));
  for (let i = 0; i <= rows; i++) {
    const at = y + (i / rows) * height;
    k.limb([x - width / 2, at, z], [x + width / 2, at, z], 0.008, "#ffffff");
  }
}

function dino(k: Kit, body: string, belly: string) {
  const { dark } = k.palette;
  k.ball(0.32, body, [0, 0.52, 0], [0.85, 1.1, 0.95]);
  k.ball(0.25, belly, [0, 0.48, 0.13], [0.8, 1.1, 0.85]);
  k.limb([0, 0.75, 0.05], [0, 0.98, 0.12], 0.17, body);
  k.box([0.32, 0.2, 0.46], body, [0, 1.1, 0.26], undefined, 0.09);
  k.box([0.26, 0.09, 0.36], belly, [0, 0.97, 0.26], undefined, 0.04);
  for (const side of [-1, 1]) {
    k.ball(0.05, "#ffffff", [side * 0.14, 1.18, 0.16]);
    k.ball(0.028, dark, [side * 0.175, 1.185, 0.18]);
    k.limb([side * 0.17, 0.28, 0], [side * 0.19, 0.1, 0.02], 0.11, body);
    k.ball(0.12, body, [side * 0.19, 0.07, 0.1], [0.9, 0.55, 1.4]);
    k.limb([side * 0.22, 0.68, 0.2], [side * 0.2, 0.62, 0.36], 0.04, body);
  }
  k.limb([0, 0.42, -0.2], [0, 0.26, -0.5], 0.15, body);
  k.limb([0, 0.26, -0.5], [0, 0.22, -0.76], 0.08, body);
  for (let i = 0; i < 4; i++) k.ball(0.06, belly, [0, 1.16 - i * 0.18, -0.02 - i * 0.09], [0.5, 1, 1]);
}

function wrestler(k: Kit, facing: number, z: number, belt: string) {
  const skin = "#f3c49b";
  const { dark } = k.palette;
  k.at([0, 0.1, z], facing, 1, () => {
    for (const side of [-1, 1]) {
      k.limb([side * 0.16, 0.08, 0], [side * 0.13, 0.22, 0], 0.11, skin);
      k.limb([side * 0.3, 0.62, 0.05], [side * 0.27, 0.55, 0.34], 0.09, skin);
    }
    k.ball(0.35, skin, [0, 0.48, 0], [1, 0.95, 0.95]);
    k.ring(0.32, 0.055, belt, [0, 0.34, 0]);
    k.box([0.16, 0.2, 0.05], belt, [0, 0.26, 0.31]);
    k.ball(0.17, skin, [0, 0.9, 0.05]);
    k.ball(0.175, dark, [0, 0.95, 0.01], [1, 0.75, 1]);
    k.ball(0.07, dark, [0, 1.1, 0]);
  });
}

const models: Record<string, (k: Kit) => void> = {
  "gel-blaster"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    k.at([-0.05, 0.12, 0], [0.12, 0.35, 0.16], 1, () => {
      k.box([1.05, 0.3, 0.24], tone, [0, 0.62, 0], undefined, 0.09);
      k.box([0.5, 0.12, 0.26], cream, [0.12, 0.6, 0], undefined, 0.05);
      k.cylinder(0.075, 0.075, 0.5, dark, [0.74, 0.64, 0], [0, 0, PI / 2]);
      k.cylinder(0.11, 0.11, 0.14, light, [0.95, 0.64, 0], [0, 0, PI / 2]);
      k.limb([-0.22, 0.45, 0], [-0.32, 0.14, 0], 0.09, deep);
      k.limb([0.3, 0.42, 0], [0.3, 0.2, 0], 0.07, deep);
      k.limb([-0.5, 0.62, 0], [-0.82, 0.55, 0], 0.09, deep);
      k.box([0.12, 0.4, 0.2], deep, [-0.88, 0.5, 0], undefined, 0.05);
      k.ball(0.22, "#9be8f7", [0.02, 0.95, 0], [1.15, 1, 1]);
      k.cylinder(0.09, 0.12, 0.12, dark, [0.02, 0.77, 0]);
    });
    const gel = ["#9be8f7", light, tone];
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4;
      k.ball(0.07, gel[i % 3], [Math.cos(angle) * (0.45 + i * 0.05), 0.07, Math.sin(angle) * (0.45 + i * 0.05)]);
    }
  },

  sumo(k) {
    const { tone, deep, cream } = k.palette;
    k.cylinder(0.95, 0.98, 0.1, cream, [0, 0.05, 0]);
    k.ring(0.84, 0.045, tone, [0, 0.1, 0]);
    k.at([0, 0, 0], PI / 2, 1, () => {
      wrestler(k, 0, -0.4, tone);
      wrestler(k, PI, 0.4, deep);
    });
  },

  torpedo(k) {
    const { tone, light, deep, cream } = k.palette;
    k.at([0, 0, 0], 0.35, 1, () => {
      k.limb([-0.66, 0.42, 0], [0.62, 0.42, 0], 0.2, tone);
      k.ball(0.205, cream, [0.7, 0.42, 0], [1.25, 0.96, 0.96]);
      for (const x of [-0.45, 0.35]) k.ring(0.2, 0.03, light, [x, 0.42, 0], [0, 0, PI / 2]);
      for (let i = 0; i < 4; i++) {
        const angle = PI / 4 + (i * PI) / 2;
        k.box([0.24, 0.26, 0.07], deep,
          [-0.8, 0.42 + Math.sin(angle) * 0.22, Math.cos(angle) * 0.22], [PI / 2 - angle, 0, 0], 0.03);
      }
      [-0.3, 0, 0.3].forEach((x, i) =>
        k.at([x, 0.12, 0], PI / 2, 1.2, () => k.person([0, 0, 0], 0, [cream, deep, light][i], "up")),
      );
    });
  },

  "laser-shot"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    const beam = "#ff4fd0";
    k.at([-0.28, 0.05, 0.1], [0, 0.25, 0.1], 0.95, () => {
      k.box([0.72, 0.26, 0.2], cream, [0, 0.72, 0], undefined, 0.1);
      k.box([0.46, 0.1, 0.23], tone, [-0.05, 0.78, 0], undefined, 0.05);
      k.cylinder(0.05, 0.09, 0.3, deep, [0.48, 0.72, 0], [0, 0, -PI / 2]);
      for (const x of [0.4, 0.5, 0.6]) k.ring(0.1, 0.022, beam, [x, 0.72, 0], [0, 0, PI / 2]);
      k.limb([-0.18, 0.58, 0], [-0.27, 0.22, 0], 0.09, tone);
      k.ring(0.08, 0.02, dark, [0.0, 0.53, 0], [PI / 2, 0, 0]);
      k.box([0.2, 0.08, 0.06], dark, [-0.1, 0.9, 0]);
      k.limb([0.68, 0.72, 0], [1.02, 0.72, 0], 0.022, beam);
    });
    k.at([0.72, 0, -0.18], -PI / 2 + 0.25, 1, () => {
      k.cylinder(0.05, 0.16, 0.5, deep, [0, 0.25, 0]);
      [[0.32, light], [0.22, tone], [0.11, beam]].forEach(([radius, color], i) =>
        k.cylinder(radius as number, radius as number, 0.07, color as string, [0, 0.82, i * 0.03], [PI / 2, 0, 0]),
      );
    });
  },

  gladiadores(k) {
    const { tone, light, deep, cream } = k.palette;
    k.box([1.7, 0.2, 1.05], light, [0, 0.1, 0], undefined, 0.1);
    for (const z of [-0.5, 0.5]) k.limb([-0.8, 0.24, z], [0.8, 0.24, z], 0.09, tone);
    for (const side of [-1, 1]) {
      k.cylinder(0.2, 0.28, 0.45, side < 0 ? tone : deep, [side * 0.42, 0.42, 0]);
      k.cylinder(0.24, 0.24, 0.07, cream, [side * 0.42, 0.66, 0]);
      k.at([side * 0.42, 0.69, 0], (-side * PI) / 2, 1, () => {
        k.person([0, 0, 0], 0, side < 0 ? deep : tone, "front", 1.15);
        k.limb([-0.3, 0.3, 0.26], [0.3, 0.52, 0.26], 0.025, cream);
        k.limb([-0.4, 0.26, 0.26], [-0.26, 0.31, 0.26], 0.08, tone);
        k.limb([0.26, 0.5, 0.26], [0.4, 0.55, 0.26], 0.08, tone);
      });
    }
  },

  "toro-mecanico"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    k.cylinder(0.9, 0.9, 0.12, light, [0, 0.06, 0]);
    k.ring(0.8, 0.2, tone, [0, 0.2, 0]);
    k.cylinder(0.12, 0.2, 0.35, dark, [0, 0.3, 0]);
    k.at([0, 0.72, 0], [0, 0.5, 0.16], 1, () => {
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
    });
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
      k.person([0.47, 0.8, 0.05], PI / 2, deep, "up", 0.85);
    });
  },

  "burbu-futbol"(k) {
    const { tone, light, deep } = k.palette;
    const player = (x: number, z: number, facing: number, color: string) => {
      k.person([x, 0.02, z], facing, color, "down", 1.2);
      k.bubble(0.43, light, [x, 0.56, z]);
      k.ring(0.42, 0.028, color, [x, 0.56, z]);
      k.ring(0.29, 0.028, color, [x, 0.88, z]);
      k.ring(0.29, 0.028, color, [x, 0.25, z]);
    };
    player(-0.48, -0.15, PI / 2, tone);
    player(0.5, -0.3, -PI / 2, deep);
    football(k, 0.17, [0.05, 0.17, 0.52]);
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
          k.ball(0.1, colors[index++], [0.22 + row * 0.18, 0.28, z]);
        }
      }
      k.ball(0.1, "#ffffff", [-0.3, 0.28, 0.05]);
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
      k.person([-0.32, 0.1, 0.12], PI / 2, tone, "down", 1.05);
      k.person([0.36, 0.1, -0.16], -PI / 2, deep, "up", 1.05);
      football(k, 0.1, [0.02, 0.2, 0.08]);
    });
  },

  "jenga-xl"(k) {
    const { tone, light, cream } = k.palette;
    const colors = [tone, light, cream];
    for (let level = 0; level < 9; level++) {
      const turned = level % 2 === 1;
      for (let i = 0; i < 3; i++) {
        if ((level === 5 && i === 0) || (level === 7 && i === 2)) continue;
        const offset = (i - 1) * 0.225;
        const out = level === 4 && i === 1 ? 0.24 : 0;
        const size: Vec = turned ? [0.21, 0.155, 0.67] : [0.67, 0.155, 0.21];
        k.box(size, colors[(level + i) % 3], [turned ? offset : out, 0.08 + level * 0.162, turned ? out : offset], undefined, 0.03);
      }
    }
    k.person([0.74, 0, 0.1], -PI / 2, tone, "front", 1.2);
    k.box([0.5, 0.15, 0.2], light, [-0.62, 0.075, 0.5], [0, 0.5, 0], 0.03);
  },

  "balance-xl"(k) {
    const { tone, light, deep, cream } = k.palette;
    k.box([1.3, 0.12, 0.7], deep, [0, 0.06, 0]);
    k.limb([-0.55, 0.12, 0], [-0.55, 1.42, 0], 0.06, tone);
    k.limb([-0.55, 1.42, 0], [0.12, 1.42, 0], 0.06, tone);
    k.at([0.12, 0.5, 0], [0, 0, 0.07], 1, () => {
      k.cylinder(0.52, 0.48, 0.07, tone, [0, 0, 0]);
      k.ring(0.52, 0.035, light, [0, 0.03, 0]);
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * PI * 2 + 0.5;
        k.limb([Math.cos(angle) * 0.5, 0.03, Math.sin(angle) * 0.5], [0, 0.9, 0], 0.012, cream);
      }
      k.box([0.2, 0.2, 0.2], cream, [-0.22, 0.14, 0.12], [0, 0.4, 0], 0.03);
      k.box([0.4, 0.12, 0.16], light, [0.12, 0.1, 0.1], [0, -0.3, 0], 0.03);
      k.box([0.16, 0.24, 0.16], deep, [0.14, 0.28, 0.1], [0, 0.2, 0], 0.03);
      k.cylinder(0.11, 0.11, 0.16, cream, [-0.02, 0.12, -0.24]);
      k.ball(0.09, light, [0.32, 0.12, -0.14]);
    });
  },

  "4-en-linea"(k) {
    const { tone, light, deep, cream } = k.palette;
    const cols = 6;
    const rows = 5;
    const cell = 0.24;
    const board = new THREE.Shape();
    const w = (cols * cell) / 2 + 0.05;
    const h = rows * cell + 0.1;
    board.moveTo(-w, 0).lineTo(w, 0).lineTo(w, h).lineTo(-w, h).closePath();
    const chips = ["......", "..o...", ".xo...", ".oxx..", "oxoxo."];
    k.at([0, 0.16, 0], -0.15, 1, () => {
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = (col - (cols - 1) / 2) * cell;
          const y = h - 0.05 - (row + 0.5) * cell;
          const hole = new THREE.Path();
          hole.absarc(x, y, 0.085, 0, PI * 2, true);
          board.holes.push(hole);
          const chip = chips[row][col];
          if (chip !== ".") k.cylinder(0.1, 0.1, 0.07, chip === "o" ? "#ffca05" : cream, [x, y, 0], [PI / 2, 0, 0]);
        }
      }
      k.plate(board, 0.1, tone, [0, 0, 0]);
      for (const side of [-1, 1]) {
        k.limb([side * (w + 0.05), -0.08, 0], [side * (w + 0.05), h, 0], 0.06, deep);
        k.limb([side * (w + 0.05), -0.1, -0.28], [side * (w + 0.05), -0.1, 0.28], 0.06, deep);
      }
    });
    k.cylinder(0.12, 0.12, 0.05, "#ffca05", [0.35, 0.03, 0.62]);
    k.cylinder(0.12, 0.12, 0.05, light, [0.05, 0.03, 0.72]);
  },

  "quien-soy"(k) {
    const { tone, light, deep, cream, dark } = k.palette;
    const faces = ["#ffca05", "#f24e3f", "#00b4d8", "#32a875"];
    const board = (z: number, facing: number, color: string) =>
      k.at([0, 0, z], facing, 1, () => {
        k.box([1.3, 0.12, 0.5], color, [0, 0.06, 0]);
        k.at([0, 0.1, 0], [-0.35, 0, 0], 1, () => {
          k.box([1.3, 0.82, 0.08], color, [0, 0.42, -0.05]);
          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 5; col++) {
              const x = (col - 2) * 0.24;
              const y = 0.17 + row * 0.25;
              if ((row * 5 + col * 3) % 7 === 0) {
                k.box([0.2, 0.02, 0.2], deep, [x, y - 0.1, 0.08]);
                continue;
              }
              k.box([0.2, 0.22, 0.03], cream, [x, y, 0.01], undefined, 0.012);
              k.ball(0.06, faces[(row + col) % 4], [x, y - 0.01, 0.03], [1, 1.1, 0.5]);
              k.ball(0.062, dark, [x, y + 0.03, 0.025], [1, 0.7, 0.5]);
            }
          }
        });
      });
    board(0.2, 0, tone);
    board(-0.45, PI, light);
    k.at([0, 1.02, -0.15], 0, 1, () => {
      k.tube([[-0.15, 0.3, 0], [-0.08, 0.44, 0], [0.1, 0.44, 0], [0.15, 0.28, 0], [0.02, 0.17, 0], [0, 0.08, 0]], 0.055, tone);
      k.ball(0.07, tone, [0, -0.08, 0]);
    });
  },

  "basquet-pileta"(k) {
    const { tone, light, deep, cream } = k.palette;
    pool(k);
    k.at([0.25, 0.2, -0.3], -0.35, 1, () => {
      k.ring(0.34, 0.11, tone, [0, 0.03, 0]);
      k.limb([0, 0.05, -0.18], [0, 0.95, -0.18], 0.08, light);
      k.box([0.78, 0.52, 0.1], cream, [0, 1.12, -0.12], undefined, 0.05);
      k.box([0.3, 0.22, 0.03], deep, [0, 1.08, -0.06], undefined, 0.01);
      k.ring(0.19, 0.035, "#ff7a00", [0, 0.95, 0.15]);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * PI * 2;
        k.limb([Math.cos(angle) * 0.18, 0.94, 0.15 + Math.sin(angle) * 0.18],
          [Math.cos(angle) * 0.1, 0.72, 0.15 + Math.sin(angle) * 0.1], 0.009, "#ffffff");
      }
    });
    k.ball(0.14, "#ff7a00", [-0.12, 1.32, 0.18]);
    k.ring(0.14, 0.008, k.palette.dark, [-0.12, 1.32, 0.18], [0.4, 0, 0.5]);
    swimmer(k, -0.4, 0.4, 2.4, deep);
  },

  "voley-pileta"(k) {
    const { tone, light, deep, cream } = k.palette;
    pool(k);
    k.at([0, 0, 0], 0.7, 1, () => {
      for (const x of [-0.72, 0.72]) {
        k.ring(0.16, 0.07, light, [x, 0.22, 0]);
        k.limb([x, 0.2, 0], [x, 1.0, 0], 0.075, tone);
      }
      net(k, 1.3, 0.42, [0, 0.52, 0], 9);
      k.limb([-0.66, 0.96, 0], [0.66, 0.96, 0], 0.035, cream);
      swimmer(k, -0.2, 0.5, PI, deep);
      swimmer(k, 0.25, -0.5, 0, tone);
      k.ball(0.14, "#ffca05", [0.12, 1.28, 0.2]);
      k.ring(0.135, 0.015, cream, [0.12, 1.28, 0.2], [0.6, 0, 0.3]);
    });
  },

  "arco-pileta"(k) {
    const { tone, deep, cream } = k.palette;
    pool(k);
    k.at([0, 0.2, -0.32], -0.25, 1, () => {
      k.arch(1.15, 0.82, 0.1, tone);
      k.limb([-0.57, 0, 0], [-0.4, 0, -0.38], 0.07, cream);
      k.limb([0.57, 0, 0], [0.4, 0, -0.38], 0.07, cream);
      k.limb([-0.4, 0, -0.38], [0.4, 0, -0.38], 0.07, cream);
      net(k, 0.95, 0.66, [0, 0.02, -0.12], 8);
    });
    swimmer(k, 0.0, -0.18, 0, deep);
    football(k, 0.15, [0.35, 0.32, 0.45]);
    swimmer(k, -0.42, 0.5, 2.6, tone);
  },

  "tejo-pileta"(k) {
    const { tone, deep, cream } = k.palette;
    pool(k);
    k.at([0.12, 0.22, -0.1], [0.12, 0, 0], 1, () => {
      k.ring(0.52, 0.1, tone, [0, 0, 0]);
      k.ring(0.33, 0.09, cream, [0, 0.01, 0]);
      k.ring(0.15, 0.08, deep, [0, 0.02, 0]);
      k.ball(0.09, "#ffca05", [0, 0.02, 0], [1, 0.6, 1]);
    });
    k.cylinder(0.14, 0.14, 0.07, "#ff7a00", [0.3, 0.36, 0.1], [0.15, 0, 0.1]);
    k.cylinder(0.14, 0.14, 0.07, "#ffca05", [-0.2, 0.9, 0.35], [0.5, 0, 0.5]);
    swimmer(k, -0.58, 0.5, 2.2, deep);
  },

  "dinos-inflables"(k) {
    const { tone, light, deep, cream } = k.palette;
    k.at([-0.28, 0, -0.1], 0.35, 1.1, () => dino(k, tone, cream));
    k.at([0.52, 0, 0.32], -0.5, 0.68, () => dino(k, light, deep));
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
    k.person([-0.45, 0.66, -0.42], 0.6, cream, "up", 0.8);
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
    [[0, -0.18], [0, 0], [0, 0.18], [1, -0.09], [1, 0.09], [2, 0]].forEach(([level, x], i) =>
      k.cylinder(0.07, 0.07, 0.15, [light, tone, "#ffca05"][i % 3], [x, 0.72 + level * 0.155, -0.32]),
    );
    for (const x of [-0.5, 0.5]) k.ball(0.12, x < 0 ? "#ffca05" : "#00b4d8", [x, 0.76, -0.32]);
    k.ball(0.07, dark, [0.45, 0.59, 0.38]);
    k.person([0.1, 0, 0.82], PI, deep, "up", 1.05);
  },

  "combo-a-medida"(k) {
    const { tone, light, deep, cream } = k.palette;
    k.box([1.0, 0.72, 1.0], tone, [0, 0.36, 0], undefined, 0.08);
    k.box([1.12, 0.2, 1.12], light, [0, 0.76, 0], undefined, 0.08);
    k.box([0.2, 0.9, 1.15], cream, [0, 0.43, 0], undefined, 0.03);
    k.box([1.15, 0.9, 0.2], cream, [0, 0.43, 0], undefined, 0.03);
    for (const side of [-1, 1]) {
      k.tube([[0, 0.9, 0], [side * 0.2, 1.18, 0], [side * 0.42, 1.2, 0], [side * 0.36, 0.98, 0], [0, 0.9, 0]], 0.07, deep);
    }
    k.ball(0.11, deep, [0, 0.93, 0]);
    const extras = ["#ffca05", "#ff5095", "#32a875"];
    extras.forEach((color, i) => k.ball(0.13, color, [0.72 - i * 0.1, 0.13, 0.25 + i * 0.27]));
  },

  "animacion-y-desafios-por-equipos"(k) {
    const { tone, light, deep, cream } = k.palette;
    [[0, 0.5, tone], [-0.5, 0.34, light], [0.5, 0.22, deep]].forEach(([x, height, color]) =>
      k.box([0.48, height as number, 0.5], color as string, [x as number, (height as number) / 2, -0.25], undefined, 0.05),
    );
    k.person([0, 0.5, -0.25], 0, cream, "up", 1.15);
    k.person([-0.5, 0.34, -0.25], 0, tone, "up", 1.05);
    k.person([0.5, 0.22, -0.25], 0, light, "up", 1.05);
    k.at([0.05, 0.36, 0.5], [0, 0.4, 0.3], 1, () => {
      k.cylinder(0.27, 0.07, 0.5, tone, [0.12, 0, 0], [0, 0, -PI / 2]);
      k.ring(0.27, 0.04, cream, [0.37, 0, 0], [0, 0, PI / 2]);
      k.cylinder(0.08, 0.08, 0.16, deep, [-0.18, 0, 0], [0, 0, PI / 2]);
      k.limb([-0.05, -0.08, 0], [-0.08, -0.25, 0], 0.045, deep);
    });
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
  k.person([0, 0.34, 0.05], 0, deep, "up", 1.1);
}

/** Con pileta, para los juegos acuáticos nuevos. */
function floatingRings(k: Kit) {
  const { tone, light, deep } = k.palette;
  pool(k);
  k.ring(0.28, 0.12, tone, [-0.35, 0.24, -0.2]);
  k.ring(0.24, 0.1, "#ffca05", [0.42, 0.23, 0.25]);
  k.ball(0.2, light, [0.3, 0.36, -0.45]);
  swimmer(k, -0.35, -0.2, 0.4, deep);
}

export function buildModel(kit: Kit, gameId: string, category: CategoryId) {
  const known = Object.prototype.hasOwnProperty.call(models, gameId) ? models[gameId] : undefined;
  (known ?? (category === "agua" ? floatingRings : castle))(kit);
}
