import * as THREE from "three";
import type { Kit } from "@/components/island/kit";
import { football } from "@/components/island/models";
import { TONES } from "@/lib/config/types";
import { createBubbleRules, LANE, SPAWN_AT, type Item } from "./bubbleRules";
import { cloud, fixedSteps, STEP, tree, turf, type CreateGame } from "./stage";

const RADIUS = 0.62;
const TRACK = LANE * 3 + 0.3;
/** Largo del paisaje que se repite. */
const LOOP = 72;
const BEHIND = 12;
/** Cuánto hay que deslizar el dedo, en px. */
const SWIPE = 24;
/** Lo que se ve del golpe antes del resultado. */
const CRASH = 0.7;

type Look = "ball" | "tube" | "cones" | "tower" | "column";
const LOOKS: Record<Item["kind"], Look[]> = { ball: ["ball"], low: ["tube", "cones"], high: ["tower", "column"] };

const BUILDERS: Record<Look, (k: Kit) => void> = {
  ball: (k) => football(k, 0.27, [0, 0.42, 0]),
  tube: (k) => {
    k.limb([-0.42, 0.3, 0], [0.42, 0.3, 0], 0.28, TONES.orange);
    for (const x of [-0.42, 0, 0.42]) k.ring(0.28, 0.03, "#ffffff", [x, 0.3, 0], [0, 0, Math.PI / 2]);
  },
  cones: (k) => {
    for (const x of [-0.42, 0, 0.42]) {
      k.box([0.4, 0.06, 0.4], TONES.pink, [x, 0.03, 0], undefined, 0.03);
      k.cylinder(0.05, 0.16, 0.54, TONES.pink, [x, 0.32, 0]);
      k.cylinder(0.1, 0.125, 0.11, "#ffffff", [x, 0.34, 0]);
    }
  },
  tower: (k) => {
    for (let level = 0; level < 9; level++) {
      const turn = level % 2 ? Math.PI / 2 : 0;
      for (let i = -1; i <= 1; i++) {
        const offset = i * 0.37;
        k.wood([1.1, 0.24, 0.35], [turn ? offset : 0, 0.13 + level * 0.255, turn ? 0 : offset], [0, turn, 0], ((level * 5 + i + 1) % 7) / 7, 0.03);
      }
    }
  },
  column: (k) => {
    const colors = [TONES.blue, "#ffffff"];
    for (let level = 0; level < 5; level++) k.ball(0.55, colors[level % 2], [0, 0.32 + level * 0.44, 0], [1, 0.58, 1]);
    k.ball(0.3, TONES.yellow, [0, 2.4, 0]);
  },
};

export const createBubble: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, canvas, model, light } = stage;
  light(0, 0, -7, 13);
  model(TONES.green, (k) => {
    turf(k, 15, 110, 0, -45);
    k.box([TRACK, 0.04, 109], "#86bd4a", [0, 0.005, -45], undefined, 0.01);
    for (const side of [-1, 1]) k.box([0.1, 0.02, 109], "#ffffff", [(side * TRACK) / 2, 0.03, -45], undefined, 0.005);
  });

  // Paisaje que pasa: cada pieza vuelve a entrar por el fondo.
  const scenery: { group: THREE.Group; z: number }[] = [];
  const pass = (ahead: number, build: (k: Kit) => void) => scenery.push({ group: model(TONES.green, build), z: -ahead });
  for (let i = 0; i < LOOP / 4; i++) {
    pass(i * 4, (k) => {
      // Franjas del pasto cortado y rayas de los carriles: hacen sentir la velocidad.
      if (i % 2) k.box([TRACK - 0.1, 0.012, 4], "#94c957", [0, 0.024, 0], undefined, 0.002);
      for (const side of [-1, 1]) k.box([0.07, 0.015, 1.5], "#ffffff", [(side * LANE) / 2, 0.03, 0], undefined, 0.005);
      for (const side of [-1, 1]) tree(k, side * (3.7 + ((i * 3 + side) % 4) * 0.65), side * 0.9, 1.1 + ((i * 5 + side + 1) % 4) * 0.25);
    });
  }
  pass(30, (k) => k.arch(TRACK + 1.6, 6.6, 0.36, TONES.orange));
  pass(30 + LOOP / 2, (k) => k.arch(TRACK + 1.6, 6.6, 0.36, TONES.purple));
  for (let i = 0; i < 9; i++) {
    model("#ffffff", (k) => cloud(k, i + 40)).position.set((i - 4) * 9, 11 + (i % 3) * 5, -85);
  }

  const bubble = new THREE.Group();
  scene.add(bubble);
  model(TONES.blue, (k) => {
    k.person([0, -0.36, 0], Math.PI, TONES.orange, "up", 1.12);
    k.bubble(RADIUS, k.palette.light, [0, 0, 0]);
    k.ring(RADIUS - 0.01, 0.035, TONES.blue, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (const side of [-1, 1]) k.ring(RADIUS * 0.8, 0.03, TONES.blue, [side * RADIUS * 0.6, 0, 0], [0, 0, Math.PI / 2]);
    k.ring(RADIUS - 0.01, 0.03, "#ffffff", [0, 0, 0], [Math.PI / 2, 0, 0]);
  }, bubble);

  // Cada cosa se arma una vez y se reusa.
  const pool: Partial<Record<Look, THREE.Group[]>> = {};
  const shown = new Map<number, { look: Look; group: THREE.Group }>();
  const syncItems = (time: number) => {
    const { items } = rules.state;
    const alive = new Set(items.map(({ id }) => id));
    for (const [id, { look, group }] of shown) {
      if (alive.has(id)) continue;
      group.visible = false;
      (pool[look] ??= []).push(group);
      shown.delete(id);
    }
    for (const { id, kind, lane, ahead } of items) {
      let entry = shown.get(id);
      if (!entry) {
        const look = LOOKS[kind][id % LOOKS[kind].length];
        entry = { look, group: pool[look]?.pop() ?? model(TONES.green, BUILDERS[look]) };
        entry.group.visible = true;
        shown.set(id, entry);
      }
      const { group } = entry;
      group.position.set(lane * LANE, 0, -ahead);
      // Crece al aparecer en el fondo, para que no salga de golpe.
      group.scale.setScalar(THREE.MathUtils.clamp((SPAWN_AT - ahead) / 8, 0.01, 1));
      if (kind === "ball") group.rotation.y = time * 3;
    }
  };

  let rules = createBubbleRules();
  let playing = false;
  let time = 0;
  let crash = 0;
  let score = -1;
  let view = 0;

  // Un movimiento por vez que se apoya el dedo.
  let swipe: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener("pointerdown", ({ pointerId, clientX, clientY }) => {
    swipe = { id: pointerId, x: clientX, y: clientY };
  });
  stage.listen("pointermove", ({ pointerId, clientX, clientY }) => {
    if (!playing || swipe?.id !== pointerId) return;
    const dx = clientX - swipe.x;
    const dy = clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    swipe = null;
    if (Math.abs(dx) > Math.abs(dy)) rules.move(Math.sign(dx));
    else if (dy < 0) rules.jump();
    else rules.dive();
  });

  const advance = fixedSteps(() => rules.step(STEP));
  const roll = new THREE.Quaternion();
  const axis = new THREE.Vector3();

  return {
    start() {
      rules = createBubbleRules();
      playing = true;
      swipe = null;
      crash = 0;
      score = -1;
    },
    input(action, down) {
      if (!playing || !down) return;
      if (action === "left" || action === "right") rules.move(action === "left" ? -1 : 1);
      else if (action === "jump") rules.jump();
      else if (action === "down") rules.dive();
    },
    update(dt) {
      time += dt;
      const before = { x: rules.state.x, distance: rules.state.distance };
      if (playing) advance(dt);
      const { x, y, distance, over } = rules.state;
      const moved = distance - before.distance;
      for (const item of scenery) {
        item.z += moved;
        if (item.z > BEHIND) item.z -= LOOP;
        item.group.position.z = item.z;
      }
      syncItems(time);

      // Al chocar rebota para atrás.
      if (over) crash += dt;
      const bounce = Math.min(crash, 1);
      const back = over ? (1 - (1 - bounce) ** 2) * 2.2 : 0;
      const hop = over ? Math.abs(Math.sin(bounce * Math.PI * 2)) * (1 - bounce) * 1.1 : 0;
      bubble.position.set(x, RADIUS + 0.03 + Math.max(y * (1 - bounce), hop), back);
      const forward = over ? (bounce < 1 ? -dt * 4 : 0) : moved;
      const sideways = x - before.x;
      const turned = Math.hypot(forward, sideways);
      if (turned > 0) {
        axis.set(-forward, 0, -sideways).normalize();
        bubble.quaternion.premultiply(roll.setFromAxisAngle(axis, turned / RADIUS));
      }

      view += (x * 0.55 - view) * Math.min(1, dt * 8);
      camera.position.set(view, 4.3, 7.8);
      camera.lookAt(view, 0.9, -4.5);

      if (!playing) return;
      if (rules.score() !== score) onHud({ score: `${(score = rules.score())} puntos` });
      if (over && crash >= CRASH) {
        playing = false;
        onOver({
          title: "Chocaste",
          score: `${score} puntos`,
          record: { points: score, label: (points) => `${points} puntos` },
        });
      }
    },
    resize(aspect) {
      // En vertical se abre la vista hasta que entran los tres carriles.
      camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(0.38, 0.29 / aspect)));
    },
  };
};
