import * as THREE from "three";
import { sumoSuit } from "@/components/island/models";
import { TONES } from "@/lib/config/types";
import { cloud, fixedSteps, STEP, tree, turf, type CreateGame } from "./stage";
import { createSumoRules, FALL } from "./sumoRules";

/** Radio del círculo: el que lo pisa pierde. */
const RING = 2;
/** Del medio de la lucha al centro de cada luchador. */
const APART = 0.47;
const FLOOR = 0.34;
/** Un traje por rival, para que se note que cambió. El de la persona es el amarillo de siempre. */
const RIVALS = ["#3f7fd0", "#d9483b", "#7652b7", "#2f9a63", "#e0702a"];

const rivals = (count: number) => `${count} ${count === 1 ? "rival" : "rivales"}`;

export const createSumo: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, canvas, model, light } = stage;
  light(0, 0, 0, 6);
  model(TONES.orange, (k) => {
    turf(k, 13, 13, 0, 1.5);
    k.cylinder(2.75, 2.85, FLOOR - 0.04, "#fff3e0", [0, (FLOOR - 0.04) / 2, 0]);
    k.cylinder(2.74, 2.74, 0.05, "#f2f3f4", [0, FLOOR - 0.025, 0]);
    k.ring(2.78, 0.07, TONES.orange, [0, FLOOR - 0.1, 0]);
    k.cylinder(0.75, 0.75, 0.012, "#d3202c", [0, FLOOR, 0]);
    k.add(new THREE.RingGeometry(RING - 0.05, RING + 0.05, 96).rotateX(-Math.PI / 2), "#d3202c", [0, FLOOR + 0.004, 0]);
    for (const [x, z, size] of [[-5, -3, 1.2], [-3.6, -3.9, 1.5], [-1.4, -4.2, 1.1], [1.2, -4, 1.4], [3.5, -3.8, 1.2], [5, -2.9, 1.5]]) tree(k, x, z, size);
  });
  for (let i = 0; i < 5; i++) {
    model("#ffffff", (k) => cloud(k, i + 14)).position.set((i - 2) * 5, 4.4 + (i % 2) * 1.5, -12);
  }

  /** Mira a +z; `turn` lo gira hacia su rival. */
  const wrestler = (turn: number, suit?: string) => {
    const group = new THREE.Group();
    scene.add(group);
    model(TONES.yellow, (k) => sumoSuit(k, 0, 0, [[-0.26, 0.74, 0.5], [0.24, 0.64, 0.5]], suit), group);
    group.rotation.order = "YXZ";
    group.rotation.y = turn;
    return group;
  };
  const player = wrestler(Math.PI / 2);
  const opponents = RIVALS.map((suit) => wrestler(-Math.PI / 2, suit));

  let rules = createSumoRules();
  let playing = false;
  let time = 0;
  /** Sacudón del último toque, de 1 a 0. */
  let punch = 0;
  let shown = 0;

  const push = () => {
    if (playing && rules.push()) punch = 1;
  };
  canvas.addEventListener("pointerdown", push);

  const advance = fixedSteps(() => rules.step(STEP));

  /** El que sale del círculo se va de espaldas y cae al pasto. */
  const pose = (group: THREE.Group, side: number, falling: number) => {
    const { position } = rules.state;
    const t = falling * FALL;
    const x = position * (RING - APART) + side * APART + side * Math.min(t * 2.6, 2.1);
    const drop = Math.max(0, t - 0.35);
    group.position.set(x, Math.max(FLOOR - drop * drop * 6, falling ? 0.12 : FLOOR), 0);
    group.rotation.x = falling ? -Math.min(t * 2.4, 1.45) : 0.05 + (side < 0 ? punch * 0.16 : -punch * 0.1);
    // Balanceo de un pie al otro.
    group.rotation.z = falling ? 0 : Math.sin(time * 9 + (side > 0 ? 1.3 : 0)) * 0.05;
    const squash = side > 0 ? punch * 0.07 : 0;
    group.scale.set(1 + squash, 1 - squash, 1 - squash);
  };

  return {
    start() {
      rules = createSumoRules();
      shown = 0;
      punch = 0;
      playing = true;
    },
    input(action, down) {
      if (action === "jump" && down) push();
    },
    update(dt) {
      time += dt;
      if (playing) advance(dt);
      punch = Math.max(0, punch - dt * 7);
      const { level, fallen, fall, over } = rules.state;
      const falling = fallen ? Math.max(0.001, fall / FALL) : 0;
      pose(player, -1, fallen === "player" ? falling : 0);
      opponents.forEach((group, i) => {
        group.visible = i === (level - 1) % opponents.length;
        if (group.visible) pose(group, 1, fallen === "rival" ? falling : 0);
      });
      if (!playing) return;
      if (level !== shown) {
        shown = level;
        onHud({ score: `Rival ${level}` });
      }
      if (over) {
        playing = false;
        onOver({
          title: "Te sacaron",
          score: `Sacaste a ${rivals(level - 1)}`,
          record: { points: level - 1, label: rivals },
        });
      }
    },
    resize(aspect) {
      camera.fov = 30;
      const tan = Math.tan(THREE.MathUtils.degToRad(15));
      const distance = Math.max(5.9 / (2 * tan * aspect), 4.4 / (2 * tan));
      camera.position.set(0, 0.9 + distance * 0.3, distance);
      camera.lookAt(0, 0.95, 0);
    },
  };
};
