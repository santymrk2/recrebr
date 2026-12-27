import * as THREE from "three";
import { dinoBody, dinoLeg } from "@/components/island/models";
import { TONES } from "@/lib/config/types";
import { createDinoRules, type ObstacleKind } from "./dinoRules";
import { cloud, fixedSteps, STEP, tree, turf, type CreateGame } from "./stage";

const SKIN = "#35d65a";
const SPOT = "#a03a86";
/** Largo del paisaje que se repite. */
const LOOP = 44;

export const createDino: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, model, light } = stage;
  light(4, 0, 0, 11);
  model(TONES.green, (k) => {
    turf(k, 90, 5.4, 10, -0.6);
    k.box([90, 0.06, 1.5], "#fff3e0", [10, 0, 0], undefined, 0.02);
  });

  // Paisaje que pasa: cada pieza vuelve a entrar por la derecha.
  const scenery: { group: THREE.Group; x: number; pace: number }[] = [];
  const pass = (x: number, pace: number, z: number, build: Parameters<typeof model>[1], y = 0) => {
    const group = model(TONES.green, build);
    group.position.set(x, y, z);
    scenery.push({ group, x, pace });
  };
  for (let i = 0; i < 11; i++) {
    pass(i * 4 + (i % 3), 1, -2 - (i % 2) * 0.6, (k) => tree(k, 0, 0, 0.9 + (i % 3) * 0.22));
    pass(i * 4 + 1.5, 1, 0, (k) => {
      k.cylinder(0.55, 0.55, 0.02, "#acd76c", [0, 0.005, -1.4]);
      k.cylinder(0.4, 0.4, 0.02, "#acd76c", [1.3, 0.005, 1.3]);
      // Rayas de la pista: son las que hacen sentir la velocidad.
      k.box([0.7, 0.02, 0.09], TONES.orange, [0, 0.032, 0.62], undefined, 0.01);
      k.box([0.7, 0.02, 0.09], TONES.orange, [2, 0.032, 0.62], undefined, 0.01);
    });
  }
  for (let i = 0; i < 6; i++) pass(i * 7.3, 0.25, -9 - (i % 2) * 3, (k) => cloud(k, i + 3), 1.5 + (i % 3) * 1.6);

  const dino = new THREE.Group();
  dino.rotation.y = Math.PI / 2;
  scene.add(dino);
  const body = model(TONES.pink, (k) => dinoBody(k, SKIN, SPOT, 0), dino);
  const HIP = 0.36;
  const legs = [-1, 1].map((side) => {
    const leg = model(TONES.pink, (k) => k.at([0, -HIP, 0], 0, 1, () => dinoLeg(k, SKIN, SPOT, side)), dino);
    leg.position.y = HIP;
    return leg;
  });

  const cone = (k: Parameters<Parameters<typeof model>[1]>[0], x: number) => {
    k.box([0.42, 0.07, 0.42], TONES.orange, [x, 0.035, 0], undefined, 0.03);
    k.cylinder(0.05, 0.17, 0.56, TONES.orange, [x, 0.34, 0]);
    k.cylinder(0.105, 0.128, 0.11, "#ffffff", [x, 0.36, 0]);
  };
  const builders: Record<ObstacleKind, Parameters<typeof model>[1]> = {
    cone: (k) => cone(k, 0),
    cones: (k) => [-0.32, 0.32].forEach((x) => cone(k, x)),
    blocks: (k) => {
      for (let level = 0; level < 5; level++) {
        for (let i = -1; i <= 1; i++) {
          const long: [number, number, number] = level % 2 ? [0.165, 0.176, 0.52] : [0.52, 0.176, 0.165];
          k.wood(long, level % 2 ? [i * 0.175, 0.092 + level * 0.184, 0] : [0, 0.092 + level * 0.184, i * 0.175], undefined, ((level * 5 + i) % 7) / 7);
        }
      }
    },
    roll: (k) => {
      k.limb([0, 0.33, -0.5], [0, 0.33, 0.5], 0.33, TONES.blue);
      for (const z of [-0.35, 0, 0.35]) k.ring(0.33, 0.025, "#17223a", [0, 0.33, z], [Math.PI / 2, 0, 0]);
    },
    tejo: (k) =>
      k.at([0, 1.9, 0], [0.35, 0, 0.12], 1, () => {
        k.ring(0.25, 0.1, TONES.pink, [0, 0, 0]);
        k.cylinder(0.24, 0.24, 0.07, "#ffd3e4", [0, 0, 0]);
      }),
  };
  // Cada obstáculo se arma una vez y se reusa.
  const pool = Object.fromEntries(Object.keys(builders).map((kind) => [kind, []])) as unknown as Record<ObstacleKind, THREE.Group[]>;

  let rules = createDinoRules();
  let playing = false;
  let time = 0;
  let deflate = 0;
  let shown = -1;
  const shadowed = new Map<number, { kind: ObstacleKind; group: THREE.Group }>();

  const syncObstacles = () => {
    const alive = new Set(rules.state.obstacles.map(({ id }) => id));
    for (const [id, { kind, group }] of shadowed) {
      if (alive.has(id)) continue;
      group.visible = false;
      pool[kind].push(group);
      shadowed.delete(id);
    }
    for (const { id, kind, x } of rules.state.obstacles) {
      let entry = shadowed.get(id);
      if (!entry) {
        entry = { kind, group: pool[kind].pop() ?? model(TONES.purple, builders[kind]) };
        entry.group.visible = true;
        shadowed.set(id, entry);
      }
      entry.group.position.x = x;
      if (kind === "tejo") entry.group.rotation.y = time * 6;
    }
  };

  const press = () => playing && rules.press();
  stage.canvas.addEventListener("pointerdown", press);
  stage.listen("pointerup", () => rules.release());
  stage.listen("pointercancel", () => rules.release());

  const advance = fixedSteps(() => rules.step(STEP));

  return {
    start() {
      rules = createDinoRules();
      deflate = 0;
      shown = -1;
      playing = true;
    },
    input(action, down) {
      if (action !== "jump") return;
      if (down) press();
      else rules.release();
    },
    update(dt) {
      time += dt;
      const before = rules.state.distance;
      if (playing) advance(dt);
      const { y, velocity, speed, distance, over } = rules.state;
      // Antes de empezar trota en el lugar.
      const moved = playing ? distance - before : 0;
      for (const item of scenery) {
        item.x -= moved * item.pace;
        if (item.x < -14) item.x += LOOP;
        item.group.position.x = item.x;
      }
      syncObstacles();

      const crashed = over && deflate > 0;
      const stride = crashed ? 0 : y > 0 ? 0.5 : Math.sin(time * (playing ? 9 + speed : 7));
      legs[0].rotation.x = -stride * 0.75;
      legs[1].rotation.x = stride * 0.75;
      dino.position.y = y + (y > 0 || crashed ? 0 : Math.abs(stride) * 0.05);
      body.rotation.x = y > 0 ? -velocity * 0.012 : 0.1;

      if (playing) {
        const meters = Math.floor(distance);
        if (meters !== shown) onHud({ score: `${(shown = meters)} m` });
        if (over) {
          playing = false;
          deflate = 0.001;
          onOver({ title: "Chocaste", score: `${meters} m`, record: { points: meters, label: (points) => `${points} m` } });
        }
      }
      // Al chocar, el traje se desinfla.
      if (deflate > 0) deflate = Math.min(1, deflate + dt * 1.8);
      const air = 1 - deflate * 0.62;
      dino.scale.set(1 + deflate * 0.22, air, 1 + deflate * 0.22);
    },
    resize(aspect) {
      // En vertical se mira desde atrás del dinosaurio: así se ve lo que viene.
      if (aspect > 1) {
        camera.fov = 30;
        camera.position.set(1.6, 2.9, 11.4);
        camera.lookAt(aspect > 1.5 ? 3.6 : 2.7, 1.5, 0);
      } else {
        camera.fov = 48;
        camera.position.set(-5.2, 3.6, 5.2);
        camera.lookAt(1.5, 0.9, -0.4);
      }
    },
  };
};
