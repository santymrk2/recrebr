import * as THREE from "three";
import { LASER_BEAM, laserBlaster, laserTarget, TARGET_RINGS } from "@/components/island/models";
import { TONES } from "@/lib/config/types";
import { createLaserRules, FLIP } from "./laserRules";
import { cloud, fixedSteps, STEP, tree, turf, type CreateGame } from "./stage";

/** Escalones con trincheras inflables: los blancos se asoman por detrás de cada una. */
const ROWS = [
  { z: -6.5, y: 0, xs: [-1.9, 0, 1.9] },
  { z: -9, y: 1.05, xs: [-3, -1, 1, 3] },
  { z: -11.5, y: 2.1, xs: [-3.6, -1.2, 1.2, 3.6] },
];
const SLOTS = ROWS.flatMap(({ z, y, xs }) => xs.map((x) => ({ x, y, z })));
const SCALE = 1.75;
const RADIUS = TARGET_RINGS[0] * SCALE;
const RAISED = 1.45;

function pointsSprite(points: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.font = "900 92px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 18;
  context.lineJoin = "round";
  context.strokeStyle = "#ffffff";
  context.fillStyle = points === 50 ? "#c4178f" : "#b34d00";
  context.strokeText(`+${points}`, 128, 66);
  context.fillText(`+${points}`, 128, 66);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export const createLaser: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, model, light, canvas } = stage;
  light(0, 0, -8, 10);

  const course = new THREE.Group();
  scene.add(course);
  const bunkers: { group: THREE.Group; x: number }[] = [];
  ROWS.forEach(({ z, y, xs }, row) => {
    const step = model(TONES.green, (k) => turf(k, 30, 2.9, 0, 0), course);
    step.position.set(0, y, z - 0.6);
    xs.forEach((x, i) => {
      const tone = [TONES.orange, TONES.purple, TONES.blue][(row + i) % 3];
      const group = model(tone, (k) => {
        const { tone: color, light: pale } = k.palette;
        for (const [level, half] of [[0, 0.62], [1, 0.5]] as const) {
          k.limb([-half, 0.26 + level * 0.42, 0.45], [half, 0.26 + level * 0.42, 0.45], 0.25, level ? pale : color);
        }
      }, course);
      group.position.set(x, y, z);
      bunkers.push({ group, x });
    });
  });
  model(TONES.green, (k) => {
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) tree(k, side * (5.6 + i * 1.1), -12.4 - (i % 2) * 0.5, 1.2 + (i % 3) * 0.3);
  }, course).position.y = 2.1;
  const clouds = Array.from({ length: 5 }, (_, i) => {
    const group = model("#ffffff", (k) => cloud(k, i + 5));
    group.position.set((i - 2) * 6.5, 6.2 + (i % 2) * 2.2, -24);
    return group;
  });

  // Un blanco por lugar: se esconde y vuelve a salir.
  const targets = SLOTS.map((slot) => {
    const group = model(TONES.orange, (k) => {
      k.limb([0, -1, -0.05], [0, 0, -0.05], 0.05, k.palette.deep);
      k.at([0, 0, 0], 0, SCALE, () => laserTarget(k));
    }, course);
    const area = new THREE.Mesh(new THREE.CircleGeometry(RADIUS * 1.12, 24));
    area.position.z = 0.15;
    area.visible = false;
    group.add(area);
    return { group, area, slot, id: -1 };
  });

  const blaster = new THREE.Group();
  camera.add(blaster);
  model(TONES.orange, (k) => k.at([0, -0.72, 0], 0, 1, () => laserBlaster(k)), blaster).rotation.y = Math.PI / 2;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 1, 8).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: LASER_BEAM, transparent: true }),
  );
  beam.visible = false;
  scene.add(beam);

  const crosshair = new THREE.Group();
  const line = new THREE.MeshBasicMaterial({ color: "#c4178f", depthTest: false, transparent: true });
  crosshair.add(new THREE.Mesh(new THREE.RingGeometry(0.021, 0.026, 32), line), new THREE.Mesh(new THREE.CircleGeometry(0.005, 16), line));
  crosshair.children.forEach((child) => (child.renderOrder = 10));
  crosshair.visible = false;
  camera.add(crosshair);

  const maps = { 10: pointsSprite(10), 25: pointsSprite(25), 50: pointsSprite(50) } as Record<number, THREE.Texture>;
  const floats = Array.from({ length: 6 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps[10], transparent: true, depthTest: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, age: 1 };
  });

  let rules = createLaserRules(SLOTS.length);
  let playing = false;
  let spread = 1;
  let time = 0;
  let flash = 0;
  let shown = "";
  const aim = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector3();

  const aimAt = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    aim.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
  };
  const shoot = () => {
    raycaster.setFromCamera(aim, camera);
    const up = targets.filter(({ id }) => id >= 0);
    const hit = raycaster.intersectObjects(up.map(({ area }) => area))[0];
    if (hit) {
      const target = up.find(({ area }) => area === hit.object)!;
      const center = target.area.getWorldPosition(new THREE.Vector3());
      const points = rules.hit(target.id, center.distanceTo(hit.point) / RADIUS);
      if (points) {
        const float = floats.reduce((a, b) => (a.age > b.age ? a : b));
        float.age = 0;
        float.sprite.material.map = maps[points];
        float.sprite.position.copy(center).add(new THREE.Vector3(0, 0.5, 0.4));
      }
      point.copy(hit.point);
    } else raycaster.ray.at(16, point);
    flash = 1;
  };
  const onDown = (event: PointerEvent) => {
    if (!playing) return;
    aimAt(event);
    shoot();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", aimAt);

  const advance = fixedSteps(() => rules.step(STEP));

  return {
    start() {
      rules = createLaserRules(SLOTS.length);
      shown = "";
      playing = true;
    },
    // Con el teclado también se puede: las flechas mueven la mira y el espacio dispara.
    input(action, down) {
      if (!down || !playing) return;
      if (action === "jump") shoot();
      else if (action === "left" || action === "right") aim.x = THREE.MathUtils.clamp(aim.x + (action === "left" ? -0.12 : 0.12), -1, 1);
    },
    update(dt) {
      time += dt;
      if (playing) advance(dt);
      const { state } = rules;

      targets.forEach((target, slot) => {
        const live = state.targets.find((item) => item.slot === slot);
        target.id = live && !live.hit && playing ? live.id : -1;
        const { group } = target;
        group.visible = !!live && playing;
        if (!live) return;
        const { x, y, z } = target.slot;
        const rise = Math.min(1, live.age / FLIP, (live.life - live.age) / FLIP);
        group.position.set(x * spread + live.drift * Math.sin(live.age * 2.6) * 0.55, y + RAISED - (1 - rise) * 1.5, z);
        group.rotation.y = live.hit ? live.age * 24 : 0;
      });

      raycaster.setFromCamera(aim, camera);
      // El arma apunta a donde está la mira.
      const far = camera.worldToLocal(raycaster.ray.at(12, new THREE.Vector3()));
      blaster.lookAt(camera.localToWorld(blaster.position.clone().multiplyScalar(2).sub(far)));
      blaster.position.z = -1.9 + flash * 0.1;
      crosshair.visible = playing;
      crosshair.position.copy(camera.worldToLocal(raycaster.ray.at(1, new THREE.Vector3())));

      flash = Math.max(0, flash - dt * 7);
      beam.visible = flash > 0;
      if (beam.visible) {
        const from = blaster.localToWorld(new THREE.Vector3(0, 0, -0.65));
        beam.position.copy(from).add(point).multiplyScalar(0.5);
        beam.scale.set(1, 1, from.distanceTo(point));
        beam.lookAt(point);
        beam.material.opacity = flash;
      }
      for (const float of floats) {
        float.age += dt * 1.5;
        float.sprite.visible = float.age < 1;
        float.sprite.position.y += dt * 0.9;
        float.sprite.scale.set(1.5, 0.75, 1);
        float.sprite.material.opacity = Math.min(1, (1 - float.age) * 3);
      }
      clouds.forEach((group, i) => (group.position.x = (i - 2) * 6.5 + Math.sin(time * 0.1 + i) * 0.8));

      if (!playing) return;
      const label = `${state.score} ${Math.ceil(state.time)}`;
      if (label !== shown) {
        shown = label;
        onHud({ score: `${state.score} puntos`, time: `${Math.ceil(state.time)} s` });
      }
      if (state.over) {
        playing = false;
        onOver({ title: "Se acabó el tiempo", score: `${state.score} puntos`, record: { points: state.score, label: (points) => `${points} puntos` } });
      }
    },
    resize(aspect) {
      // En vertical las trincheras se juntan para que entren todas.
      spread = THREE.MathUtils.clamp(aspect * 0.85, 0.56, 1);
      bunkers.forEach(({ group, x }) => {
        group.position.x = x * spread;
        group.scale.x = Math.max(spread, 0.72);
      });
      const wide = Math.atan(((4.5 * spread) / 11.5) * 1.06);
      camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(wide) / aspect)), 38, 72);
      camera.position.set(0, 3.5, 2.2);
      camera.lookAt(0, aspect > 1 ? 2.1 : 1.7, -9);
      camera.updateMatrixWorld();
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.9;
      blaster.position.set(Math.min(half * aspect * 0.42, 0.7), -half * 0.86, -1.9);
      blaster.scale.setScalar(half * 0.62);
    },
  };
};
