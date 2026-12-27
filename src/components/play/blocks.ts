import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Kit, paletteFor } from "@/components/island/kit";
import { TONES } from "@/lib/config/types";
import { CLEAR, cellsOf, COLUMNS, createBlocksRules, ROWS } from "./blocksRules";
import { cloud, fixedSteps, hiddenBelow, STEP, tree, turf, type CreateGame } from "./stage";

/** Una madera por pieza, de la más clara a la más oscura. */
const WOODS = ["#f6dcae", "#e3a653", "#c9743c", "#8a5636", "#b4492f", "#d8b98a", "#6b4330"].map((color) => new THREE.Color(color));
const GHOST = new THREE.Color("#a8622a");
const MAX_BLOCKS = COLUMNS * ROWS + 8;
const NEXT_X = COLUMNS / 2 + 1.75;

export const createBlocks: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, model, materials, light } = stage;
  light(0, ROWS / 2, 0, 12);

  model(TONES.purple, (k) => {
    k.at([0, -0.55, 0], 0, 1, () => {
      turf(k, 26, 7, 0, -1.2);
      for (const [x, z, size] of [[-9.5, -3, 2.1], [-7.2, -3.4, 1.6], [7.4, -3.2, 1.9], [9.8, -2.8, 1.5]]) tree(k, x, z, size);
    });
    // Marco de madera y fondo claro con las columnas marcadas.
    const half = COLUMNS / 2 + 0.24;
    for (const side of [-1, 1]) k.wood([0.44, ROWS + 0.5, 1.2], [side * half, ROWS / 2 - 0.2, 0], undefined, 0.75, 0.08);
    k.wood([COLUMNS + 1.6, 0.5, 1.7], [0, -0.27, 0], undefined, 0.85, 0.08);
    k.box([COLUMNS + 0.1, ROWS + 0.1, 0.1], "#fff3e0", [0, ROWS / 2, -0.58], undefined, 0.02);
    for (let i = 1; i < COLUMNS; i++) k.box([0.035, ROWS, 0.02], "#ecd9bd", [i - COLUMNS / 2, ROWS / 2, -0.52], undefined, 0.005);
  });
  for (let i = 0; i < 6; i++) {
    model("#ffffff", (k) => cloud(k, i + 21)).position.set((i % 2 ? 1 : -1) * (7 + (i % 3) * 3), 5 + i * 2.6, -14);
  }

  /** Copias de una pieza de madera, cada una con su lugar y su color. */
  const copies = (size: [number, number, number], round: number, count: number, finish: "wood" | "clear") => {
    const kit = new Kit(paletteFor("#ffffff"));
    kit.add(new RoundedBoxGeometry(...size, 3, round), "#ffffff", undefined, undefined, undefined, finish);
    const mesh = new THREE.InstancedMesh(kit.geometry(finish)!, materials[finish], count);
    mesh.setColorAt(0, WOODS[0]);
    mesh.castShadow = mesh.receiveShadow = finish === "wood";
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const cubes = copies([0.95, 0.95, 0.95], 0.1, MAX_BLOCKS, "wood");
  // Unen los bloques de una misma pieza para que se vea tallada de una sola madera.
  const joints = copies([0.4, 0.86, 0.9], 0.03, MAX_BLOCKS * 2, "wood");
  const ghosts = copies([0.9, 0.9, 0.5], 0.08, 4, "clear");

  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const stretch = new THREE.Vector3();
  const flat = new THREE.Quaternion();
  const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const put = (mesh: THREE.InstancedMesh, x: number, y: number, size: number, color: THREE.Color, turn = flat) => {
    const index = mesh.count++;
    mesh.setMatrixAt(index, matrix.compose(place.set(x, y, 0), turn, stretch.setScalar(size)));
    mesh.setColorAt(index, color);
  };
  /** Dibuja una pieza suelta con su esquina en `x`, `y`. */
  const putPiece = (cells: ReturnType<typeof cellsOf>, kind: number, x: number, y: number, size: number) => {
    const has = (cx: number, cy: number) => cells.some(([a, b]) => a === cx && b === cy);
    for (const [cx, cy] of cells) {
      put(cubes, x + (cx + 0.5) * size, y + (cy + 0.5) * size, size, WOODS[kind]);
      if (has(cx + 1, cy)) put(joints, x + (cx + 1) * size, y + (cy + 0.5) * size, size, WOODS[kind]);
      if (has(cx, cy + 1)) put(joints, x + (cx + 0.5) * size, y + (cy + 1) * size, size, WOODS[kind], upright);
    }
  };

  let rules = createBlocksRules();
  let playing = false;
  let shown = -1;

  const draw = () => {
    const { rows, falling, clearing, next } = rules.state;
    cubes.count = joints.count = ghosts.count = 0;
    const left = -COLUMNS / 2;
    rows.forEach((row, y) => {
      const going = clearing.rows.includes(y);
      const size = going ? Math.max(0.01, clearing.left / CLEAR) : 1;
      row.forEach((block, x) => {
        if (!block) return;
        const color = WOODS[block.kind];
        put(cubes, left + x + 0.5, y + 0.5, size, color);
        if (going) return;
        if (row[x + 1]?.piece === block.piece) put(joints, left + x + 1, y + 0.5, 1, color);
        if (rows[y + 1]?.[x]?.piece === block.piece && !clearing.rows.includes(y + 1)) put(joints, left + x + 0.5, y + 1, 1, color, upright);
      });
    });
    if (falling) {
      const cells = cellsOf(falling.kind, falling.turn);
      putPiece(cells, falling.kind, left + falling.x, falling.y, 1);
      const landing = rules.landing();
      if (landing < falling.y) for (const [cx, cy] of cells) put(ghosts, left + falling.x + cx + 0.5, landing + cy + 0.5, 1, GHOST);
    }
    // La que sigue, al costado del marco.
    const cells = cellsOf(next, 0);
    const wide = Math.max(...cells.map(([x]) => x)) + 1;
    putPiece(cells, next, NEXT_X - (wide * 0.6) / 2, ROWS - 3, 0.6);
    for (const mesh of [cubes, joints, ghosts]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  };

  const advance = fixedSteps(() => rules.step(STEP));

  return {
    start() {
      rules = createBlocksRules();
      shown = -1;
      playing = true;
    },
    input(action, down) {
      if (!playing) return;
      if (action === "left" || action === "right" || action === "down") rules.hold(action, down);
      else if (down && action === "jump") rules.rotate();
      else if (down && action === "drop") rules.drop();
    },
    update(dt) {
      if (playing) advance(dt);
      draw();
      if (!playing) return;
      const { score, over } = rules.state;
      if (score !== shown) onHud({ score: `${(shown = score)} puntos` });
      if (over) {
        playing = false;
        onOver({
          title: "Se llenó la torre",
          score: `${score} puntos`,
          record: { points: score, label: (points) => `${points} puntos` },
        });
      }
    },
    resize(aspect, height) {
      // La torre entera entra entre el puntaje y los botones; acostado, van a los costados.
      const touch = matchMedia("(pointer: coarse)").matches;
      const beside = touch && aspect > 1;
      const above = beside ? 12 : 72;
      const below = hiddenBelow(height) + (beside ? 12 : touch ? 150 : 24);
      const perPixel = (ROWS + 1.2) / Math.max(120, height - above - below);
      const tan = Math.tan(THREE.MathUtils.degToRad(12));
      const tall = Math.max(perPixel * height, (COLUMNS + 6.4) / aspect);
      camera.fov = 24;
      const distance = tall / (2 * tan) + 0.6;
      const middle = ROWS / 2 - 0.25 - ((below - above) / 2) * (tall / height);
      // Apenas de costado, para que se vea el espesor de la madera.
      camera.position.set(distance * 0.05, middle + distance * 0.04, distance);
      camera.lookAt(0, middle, 0);
    },
  };
};
