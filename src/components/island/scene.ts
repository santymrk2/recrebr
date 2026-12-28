import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CATEGORY_TONES, TONES, type CategoryId } from "@/lib/config/types";
import { createAct, type Act } from "./acts";
import { Kit, mix, mute, paletteFor } from "./kit";
import { layoutArchipelago, type IslandGame, type PlacedIsland, type Spot } from "./layout";
import { pixelRatioFor } from "@/lib/pixelRatio";
import { lightScene } from "./look";
import { createMaterials } from "./materials";
import { buildModel } from "./models";
import { seededRandom } from "./random";
import { soften } from "./soften";
import { buildTerrain } from "./terrain";

/** Qué mira la cámara: toda la isla, una categoría o un juego. */
export type IslandView = { category: CategoryId } | { game: string } | null;

/** Dónde queda libre la escena, en px: el resto lo tapan la ficha o el comprobante. */
export type Frame = {
  /** Cuánto se corre el centro respecto del medio del contenedor. */
  shiftX: number;
  shiftY: number;
  width: number;
  height: number;
};

type Options = {
  host: HTMLElement;
  games: IslandGame[];
  /** Juegos del pedido: van en color y con un pin; los demás, en gris. Sin pedido, todos en color. */
  chosen?: string[];
  frame: (view: IslandView, width: number, height: number) => Frame;
  /**
   * Capa fija detrás de una página que se scrollea. El canvas la ocupa entera y dibuja
   * las islas donde esté `host`: así nada se corta contra los bordes de la sección.
   * Arrancan grandes, como una foto fija gris y borrosa, y van a su lugar con el scroll.
   */
  backdrop?: HTMLElement;
  reduceMotion: boolean;
  onProgress: (progress: number) => void;
  onPick: (gameId: string | null) => void;
  /** Tocaron el piso de la isla de una categoría. */
  onPickCategory: (category: CategoryId) => void;
  /** En el celular: 1 si deslizaron hacia lo que sigue, -1 hacia lo anterior. */
  onSwipe: (step: 1 | -1) => void;
  onHover: (gameId: string | null) => void;
  onLost: () => void;
};

const FOV = 30;
const HOME_POLAR = 1.13;
/** En vertical sobra alto: mirando más desde arriba los juegos se ven más grandes. */
const HOME_POLAR_TALL = 0.86;
const PAD_HEIGHT = 0.12;
/** Hasta este ancho las islas se ven de a una: deslizar pasa a la de al lado en vez de girar. */
const PHONE_WIDTH = 760;
const SWIPE = 40;
/** Hasta cuánto se puede correr el dedo o el mouse, en px, y que siga siendo un toque. */
const TAP = 12;
/** Lo que tardan las islas en pasar de su sección a la pantalla completa, y al revés. */
const GLIDE_MS = 700;

const toneOf = (spot: Spot) => TONES[CATEGORY_TONES[spot.game.category]];

/** La foto de fondo, respecto de la pantalla: como va borrosa, no hace falta entera. */
const STILL_SCALE = 1 / 3;
/** Cuánto se desenfoca, en px de esa foto. */
const STILL_BLUR = 2;
/** Muy sutil: no puede competir con la portada ni con los textos. */
const BACKDROP_OPACITY = 0.09;

/**
 * Cuánto llegó la isla a su lugar según el scroll, de 0 a 1. Empieza cuando su lugar
 * asoma por abajo y termina antes de donde deja la página el link a la sección.
 */
function scrollEntrance(host: HTMLElement) {
  const top = host.getBoundingClientRect().top;
  const inSection = top - (host.closest("section")?.getBoundingClientRect().top ?? top);
  const from = innerHeight;
  const to = Math.min(Math.max(innerHeight * 0.4, inSection + 12), innerHeight * 0.7);
  return THREE.MathUtils.clamp((from - top) / (from - to), 0, 1);
}

/** Cuánto se fue la isla, de 0 a 1: termina antes de que haya que leer la sección que sigue. */
function scrollExit(host: HTMLElement) {
  const { bottom } = host.getBoundingClientRect();
  return 1 - THREE.MathUtils.smoothstep(bottom, innerHeight * 0.2, innerHeight * 0.7);
}

/** Crece pasándose un poco y vuelve, como algo que se infla. */
const inflate = (t: number) => {
  if (t <= 0) return 0.001;
  if (t >= 1) return 1;
  return 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
};

export type IslandScene = Awaited<ReturnType<typeof createIslandScene>>;

export async function createIslandScene(options: Options) {
  const { host, games, backdrop, reduceMotion, onProgress } = options;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  const surface = backdrop ?? host;
  const still = backdrop && document.createElement("canvas");
  const listeners = new AbortController();
  const scene = new THREE.Scene();
  const cleanups: (() => void)[] = [];

  let disposed = false;
  let frame = 0;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    listeners.abort();
    cleanups.forEach((cleanup) => cleanup());
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const { map } = object.material;
      map?.dispose();
      object.material.dispose();
    });
    scene.environment?.dispose();
    renderer.dispose();
    canvas.remove();
    still?.remove();
  };

  // Armar todo de un tirón congelaría el porcentaje: entre partes se deja pasar un
  // cuadro (o un rato, si la pestaña está oculta y no hay cuadros).
  const breathe = async (progress: number) => {
    onProgress(progress);
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve));
      setTimeout(resolve, 50);
    });
  };

  try {
    const { islands, radius } = layoutArchipelago(games);
    // Todas las islas: flotan juntas.
    const island = new THREE.Group();
    scene.add(island);

    // El sol y a dónde apunta se mueven con la isla: las sombras quedan igual.
    const sun = lightScene(renderer, scene, island);
    sun.position.set(-radius * 0.8, radius * 1.7, radius * 0.7);
    Object.assign(sun.shadow.camera, {
      left: -radius * 1.1, right: radius * 1.1, top: radius * 1.1, bottom: -radius * 1.1, near: 1, far: radius * 4,
    });
    await breathe(0.1);

    const materials = createMaterials();
    const chosen = options.chosen && new Set(options.chosen);
    const isMuted = (spot: Spot) => !!chosen && !chosen.has(spot.game.id);
    const groundOf = (spot: Spot) => {
      const ground = mix(toneOf(spot), "#ffffff", 0.42);
      return isMuted(spot) ? mute(ground) : ground;
    };
    const hitAreas: THREE.Mesh[] = [];
    const addHitArea = (parent: THREE.Group, mesh: THREE.Mesh, target: { game: string } | { category: CategoryId }) => {
      mesh.visible = false; // el raycaster lo encuentra igual
      mesh.userData = target;
      hitAreas.push(mesh);
      parent.add(mesh);
    };
    const terrains: { update: (time: number) => void }[] = [];
    const places: { spot: Spot; ground: THREE.Group; home: PlacedIsland }[] = [];
    for (const [seed, home] of islands.entries()) {
      const terrain = buildTerrain(home, groundOf, materials, seed);
      const ground = terrain.group;
      ground.position.set(home.x, home.y, home.z);
      island.add(ground);
      terrains.push(terrain);
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(home.radius, home.radius * 0.8, 1, 24));
      floor.position.y = -0.5;
      addHitArea(ground, floor, { category: home.category });

      const bases = new Kit(paletteFor(TONES.orange));
      for (const spot of home.spots) {
        const { cream, tone } = paletteFor(toneOf(spot));
        const paint = (color: string) => (isMuted(spot) ? mute(color) : color);
        bases.cylinder(1.12, 1.16, PAD_HEIGHT, paint(cream), [spot.x, PAD_HEIGHT / 2, spot.z]);
        bases.ring(1.13, 0.05, paint(tone), [spot.x, PAD_HEIGHT * 0.6, spot.z]);
      }
      bases.addTo(ground, materials);
      home.spots.forEach((spot) => places.push({ spot, ground, home }));
      await breathe(0.1 + 0.2 * ((seed + 1) / islands.length));
    }

    const entries: { spot: Spot; ground: THREE.Group; model: THREE.Group; base: THREE.Mesh; act: Act; pin: THREE.Group | null; top: number }[] = [];
    for (const [index, { spot, ground }] of places.entries()) {
      const palette = paletteFor(toneOf(spot));
      const model = new THREE.Group();
      model.position.set(spot.x, PAD_HEIGHT, spot.z);
      model.rotation.y = Math.PI / 2 - spot.facing;
      const kit = new Kit(palette, isMuted(spot));
      buildModel(kit, spot.game.id, spot.game.category);
      const act = createAct(spot.game.id, model, kit.addTo(model, materials, { floor: true }));
      const top = PAD_HEIGHT + new THREE.Box3().setFromObject(model).max.y;
      ground.add(model);

      let pin: THREE.Group | null = null;
      if (chosen?.has(spot.game.id)) {
        pin = new THREE.Group();
        pin.position.set(spot.x, top + 0.2, spot.z);
        const pinKit = new Kit(paletteFor(TONES.orange));
        pinKit.cylinder(0.24, 0, 0.42, TONES.orange, [0, 0.21, 0]);
        pinKit.ball(0.27, TONES.orange, [0, 0.5, 0]);
        pinKit.ball(0.13, "#ffffff", [0, 0.5, 0.2], [1, 1, 0.8]);
        pinKit.addTo(pin, materials);
        ground.add(pin);
      }

      const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, top, 12));
      hit.position.set(spot.x, top / 2, spot.z);
      addHitArea(ground, hit, { game: spot.game.id });

      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, PAD_HEIGHT, 24));
      base.position.set(spot.x, PAD_HEIGHT / 2, spot.z);
      base.visible = false;
      ground.add(base);

      entries.push({ spot, ground, model, base, act, pin, top });
      await breathe(0.3 + 0.55 * ((index + 1) / places.length));
      if (disposed) throw new Error("Se cerró la isla antes de terminar de armarla");
    }

    const clouds = buildClouds(radius);
    scene.add(clouds);

    // ---------- Cámara ----------
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
    const controls = new OrbitControls(camera, host);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.autoRotateSpeed = 0.55;
    controls.autoRotate = !reduceMotion;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = 1.62;
    cleanups.push(() => controls.dispose());

    type Pose = {
      target: THREE.Vector3; azimuth: number; polar: number; distance: number; shiftX: number; shiftY: number;
    };
    /** Medio campo visual (tangente) a lo ancho y a lo alto de la parte libre. */
    const reach = ({ width, height }: Frame) => {
      const perPixel = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / host.clientHeight;
      return { wide: perPixel * width, tall: perPixel * height };
    };
    const home = (): Pose => {
      const frame = options.frame(null, host.clientWidth, host.clientHeight);
      const { wide, tall } = reach(frame);
      const landscape = host.clientWidth > host.clientHeight;
      const byWidth = (radius * (landscape ? 1.06 : 0.94)) / wide;
      const byHeight = (radius * 0.7) / tall;
      return {
        target: new THREE.Vector3(0, -radius * 0.13, 0),
        azimuth: controls.getAzimuthalAngle(),
        polar: landscape ? HOME_POLAR : HOME_POLAR_TALL,
        distance: Math.max(byWidth, byHeight),
        shiftX: frame.shiftX,
        shiftY: frame.shiftY,
      };
    };
    let shift = { x: 0, y: 0 };
    const place = (pose: Pose) => {
      shift = { x: pose.shiftX, y: pose.shiftY };
      controls.target.copy(pose.target);
      camera.position.setFromSphericalCoords(pose.distance, pose.polar, pose.azimuth).add(pose.target);
      controls.update();
    };
    // Pose a la que viaja la cámara; null cuando la maneja la persona.
    let goal: Pose | null = null;
    let view: IslandView = null;
    let moved = false;

    const isPhone = () => host.clientWidth <= PHONE_WIDTH;
    const poseFor = (next: IslandView): Pose => {
      if (!next) return home();
      const group = places
        .filter(({ spot }) => ("game" in next ? spot.game.id === next.game : spot.game.category === next.category))
        .map(({ spot, home }) => ({ spot, home, at: new THREE.Vector3(home.x + spot.x, home.y, home.z + spot.z) }));
      if (!group.length) return home();
      const center = group.reduce((sum, { at }) => sum.add(at), new THREE.Vector3()).divideScalar(group.length);
      const spread = Math.max(...group.map(({ at }) => at.distanceTo(center))) + ("category" in next && isPhone() ? 1.3 : 1.7);
      const facing = "game" in next ? group[0].spot.facing : group[0].home.facing;
      const frame = options.frame(next, host.clientWidth, host.clientHeight);
      const { wide, tall } = reach(frame);
      return {
        target: center.clone().setY(center.y + 0.4),
        azimuth: Math.PI / 2 - facing,
        polar: "game" in next ? 1.08 : 0.9,
        distance: Math.max(spread / Math.min(wide, tall * 1.15), 7),
        shiftX: frame.shiftX,
        shiftY: frame.shiftY,
      };
    };

    type Place = { left: number; top: number; width: number; height: number };
    let shown: Place = host.getBoundingClientRect();
    let glide: { from: Place; at: number } | null = null;
    /** Dónde está `host`, o a mitad de camino si acaba de cambiar de lugar. */
    const spotNow = (): Place => {
      const to = host.getBoundingClientRect();
      const progress = glide ? (performance.now() - glide.at) / GLIDE_MS : 1;
      if (!glide || progress >= 1) {
        glide = null;
        return to;
      }
      const ease = THREE.MathUtils.smootherstep(progress, 0, 1);
      const mix = (key: keyof Place) => THREE.MathUtils.lerp(glide!.from[key], to[key], ease);
      return { left: mix("left"), top: mix("top"), width: mix("width"), height: mix("height") };
    };

    /** Corre la imagen adentro del canvas para que las islas queden en `host`. `far`: 1 es de fondo. */
    const settle = (far: number) => {
      const spot = spotNow();
      shown = spot;
      const area = surface.getBoundingClientRect();
      const mix = THREE.MathUtils.lerp;
      const scale = mix(1, Math.max(1.55, (area.height * 1.25) / spot.height), far);
      const [width, height] = [spot.width * scale, spot.height * scale];
      const x = mix(spot.left - area.left, (area.width - width) / 2, far) + shift.x * scale;
      const y = mix(spot.top - area.top, (area.height - height) / 2, far) + shift.y * scale;
      camera.aspect = width / height;
      camera.setViewOffset(width, height, -x, -y, area.width, area.height);
    };

    let needsStill = !!still;
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      needsStill = true;
      renderer.setPixelRatio(pixelRatioFor(surface.clientWidth, surface.clientHeight));
      renderer.setSize(surface.clientWidth, surface.clientHeight);
      settle(0);
      const full = home().distance;
      controls.enableRotate = !isPhone();
      controls.minDistance = 5;
      controls.maxDistance = full * 1.15;
      if (!moved) {
        const pose = poseFor(view);
        if (goal || glide) goal = pose;
        else place(pose);
      }
    };

    if (still) surface.appendChild(still);
    surface.appendChild(canvas);
    camera.position.set(0, 10, 20);
    resize();
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(host);
    sizeObserver.observe(surface);
    cleanups.push(() => sizeObserver.disconnect());

    // ---------- Puntero ----------
    const raycaster = new THREE.Raycaster();
    const targetAt = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - box.left) / box.width) * 2 - 1,
          1 - ((event.clientY - box.top) / box.height) * 2,
        ),
        camera,
      );
      type Target = { game?: string; category?: CategoryId };
      const targets = raycaster.intersectObjects(hitAreas).map(({ object }) => object.userData as Target);
      const floor = targets.findIndex(({ category }) => category);
      const ids = new Set((floor < 0 ? targets : targets.slice(0, floor)).map(({ game }) => game));
      if (ids.size > 1) {
        // El área de un juego es más grande que su dibujo y de cerca tapa a los de atrás:
        // si hay varios en el camino, vale el que se ve ahí.
        const shapes = entries.filter(({ spot }) => ids.has(spot.game.id)).map(({ spot, model, base }) => {
          const [hit] = raycaster.intersectObjects([model, base]);
          return { game: spot.game.id, distance: hit?.distance ?? Infinity };
        });
        const seen = shapes.reduce((best, next) => (next.distance < best.distance ? next : best));
        if (seen.distance < Infinity) return { game: seen.game } as Target;
      }
      return targets[0] ?? {};
    };
    let pressed: { x: number; y: number; id: number } | null = null;
    let lastTap = { x: 0, y: 0, at: -Infinity };
    let hovered: string | null = null;
    const { signal } = listeners;
    host.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      // Con un segundo dedo es zoom, no un toque.
      pressed = pressed ? null : { x: event.clientX, y: event.clientY, id: event.pointerId };
    }, { signal });
    host.addEventListener("pointerup", (event) => {
      const start = pressed;
      pressed = null;
      if (start?.id !== event.pointerId) return;
      const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
      if (isPhone() && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.4) return options.onSwipe(dx < 0 ? 1 : -1);
      if (Math.hypot(dx, dy) >= TAP) return;
      // El segundo toque de un doble caería en lo que quedó ahí al moverse la cámara.
      const isDouble = event.timeStamp - lastTap.at < 400 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24;
      lastTap = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      if (isDouble) return;
      const { game, category } = targetAt(event);
      if (game) perform(game);
      if (category) options.onPickCategory(category);
      else options.onPick(game ?? null);
    }, { signal });
    host.addEventListener("pointercancel", () => (pressed = null), { signal });
    host.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || event.buttons) return;
      const { game, category } = targetAt(event);
      host.style.cursor = game || category ? "pointer" : "grab";
      const next = game ?? null;
      if (next === hovered) return;
      hovered = next;
      options.onHover(next);
    }, { signal });
    host.addEventListener("pointerleave", () => {
      hovered = null;
      options.onHover(null);
    }, { signal });
    canvas.addEventListener("webglcontextlost", () => {
      if (!disposed) options.onLost();
    });
    // Un roce o la inercia de la rueda no pueden dejar el viaje a un juego por la mitad: al
    // soltar, sigue hasta ahí desde el ángulo que haya quedado.
    let interrupted: Pose | null = null;
    controls.addEventListener("start", () => {
      interrupted = goal ?? interrupted;
      goal = null;
      moved = true;
      controls.autoRotate = false;
    });
    controls.addEventListener("end", () => {
      if (interrupted && !goal) {
        goal = { ...interrupted, azimuth: controls.getAzimuthalAngle(), polar: controls.getPolarAngle() };
        moved = false;
      }
      interrupted = null;
    });

    // ---------- Animación ----------
    const labels = new Map<string, HTMLElement>();
    const projected = new THREE.Vector3();
    const clock = new THREE.Timer();
    let introStart: number | null = null;
    let introDone = false;
    let entrance = backdrop ? 0 : 1;

    /** Pasa las islas del fondo de la página a su lugar, según `entrance`, y las apaga al irse. */
    const travel = (time: number) => {
      const far = 1 - THREE.MathUtils.smoothstep(entrance, 0, 1);
      settle(reduceMotion ? 0 : far);
      if (!still) return;
      // Si la isla terminó de cargar con la página ya abierta, aparece de a poco.
      const fadeIn = introStart === null ? 0 : Math.min((time - introStart) / 0.8, 1);
      canvas.style.opacity = String((1 - far) ** 2 * fadeIn * (1 - scrollExit(host)));
      still.style.opacity = String(reduceMotion ? 0 : BACKDROP_OPACITY * far ** 2 * fadeIn);
    };
    /** Copia lo recién dibujado a la foto de fondo, chica y en gris. */
    const takeStill = () => {
      if (!still) return;
      needsStill = false;
      still.width = Math.ceil(surface.clientWidth * STILL_SCALE);
      still.height = Math.ceil(surface.clientHeight * STILL_SCALE);
      const context = still.getContext("2d", { willReadFrequently: true })!;
      context.imageSmoothingQuality = "high";
      context.drawImage(canvas, 0, 0, still.width, still.height);
      const image = context.getImageData(0, 0, still.width, still.height);
      soften(image, STILL_BLUR);
      context.putImageData(image, 0, 0);
    };
    /** El juego que está haciendo su animación, y desde cuándo. */
    let show: { act: Act; at: number } | null = null;
    const perform = (id: string) => {
      const act = entries.find(({ spot }) => spot.game.id === id)?.act;
      if (reduceMotion || !introDone || !act || show?.act === act) return;
      show?.act.pose(0);
      show = { act, at: clock.getElapsed() };
    };

    const render = () => {
      clock.update();
      const time = clock.getElapsed();
      const delta = Math.min(clock.getDelta(), 0.1);

      if (goal) {
        const ease = reduceMotion ? 1 : 1 - Math.exp(-delta * 4.2);
        const offset = camera.position.clone().sub(controls.target);
        const now = new THREE.Spherical().setFromVector3(offset);
        const turn = Math.atan2(Math.sin(goal.azimuth - now.theta), Math.cos(goal.azimuth - now.theta));
        place({
          target: controls.target.clone().lerp(goal.target, ease),
          azimuth: now.theta + turn * ease,
          polar: now.phi + (goal.polar - now.phi) * ease,
          distance: now.radius + (goal.distance - now.radius) * ease,
          shiftX: shift.x + (goal.shiftX - shift.x) * ease,
          shiftY: shift.y + (goal.shiftY - shift.y) * ease,
        });
        const arrived =
          Math.abs(turn) < 0.004 &&
          Math.abs(goal.distance - now.radius) < 0.03 &&
          Math.hypot(goal.shiftX - shift.x, goal.shiftY - shift.y) < 0.5;
        if (arrived && controls.target.distanceTo(goal.target) < 0.02) {
          goal = null;
          controls.autoRotate = !view && !reduceMotion;
        }
      } else {
        controls.update(delta);
      }

      if (backdrop && introStart !== null) {
        const goal = scrollEntrance(host);
        if (reduceMotion) entrance = goal;
        if (entrance !== goal) {
          // Sigue al scroll con suavidad; si la página salta a la sección, llega sola a este ritmo.
          const step = (goal - entrance) * (1 - Math.exp(-delta * 6));
          entrance += THREE.MathUtils.clamp(step, -delta * 1.1, delta * 1.1);
          if (Math.abs(goal - entrance) < 0.002) entrance = goal;
        }
      }
      if (backdrop) {
        if (!introDone && introStart !== null) {
          introDone = true;
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = true;
        }
      } else if (!introDone) {
        const elapsed = introStart === null ? -1 : time - introStart;
        entries.forEach(({ model, pin }, i) => {
          const amount = reduceMotion && introStart !== null ? 1 : inflate((elapsed - i * 0.05) / 0.55);
          model.scale.setScalar(amount);
          pin?.scale.setScalar(amount);
        });
        if (introStart !== null && (reduceMotion || elapsed > entries.length * 0.05 + 0.6)) {
          introDone = true;
          // De acá en más solo se mueve el juego que se toca: la sombra se recalcula ahí.
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = true;
        }
      }

      travel(time);

      const facing = controls.getAzimuthalAngle();
      entries.forEach(({ pin }) => pin && (pin.rotation.y = facing));
      if (!reduceMotion) {
        island.position.y = Math.sin(time * 0.8) * 0.14;
        clouds.rotation.y = time * 0.012;
        terrains.forEach((terrain) => terrain.update(time));
        materials.update(time);
        entries.forEach(({ pin, spot, top }) => {
          if (!pin) return;
          pin.position.y = top + 0.2 + Math.abs(Math.sin(time * 2.2 + spot.angle)) * 0.16;
        });
        if (show) {
          const elapsed = time - show.at;
          const ended = elapsed >= show.act.seconds;
          show.act.pose(ended ? 0 : elapsed);
          if (ended) show = null;
          renderer.shadowMap.needsUpdate = true;
        }
      }

      // El mapa de sombras no se recalcula, pero tiene que seguir a la isla cuando
      // flota: si no, los pisos se ensombrecen solos.
      island.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      renderer.render(scene, camera);

      const area = surface.getBoundingClientRect();
      const box = host.getBoundingClientRect();
      for (const { spot, ground, top, pin } of entries) {
        const label = labels.get(spot.game.id);
        if (!label) continue;
        ground.localToWorld(projected.set(spot.x, top + (pin ? 1.1 : 0.25), spot.z)).project(camera);
        const x = ((projected.x + 1) / 2) * area.width + area.left - box.left;
        const y = ((1 - projected.y) / 2) * area.height + area.top - box.top;
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    };
    // Si el equipo no da abasto, se baja la resolución en vez de ir a los saltos.
    let slowFrames = 0;
    let previousFrame = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const lapse = now - previousFrame;
      previousFrame = now;
      // Mientras es solo el fondo de la página alcanza con la foto: no se dibuja nada.
      const idle = !!still && introDone && entrance === 0 && scrollEntrance(host) === 0;
      if (idle && !needsStill) {
        clock.update();
        travel(clock.getElapsed());
        return;
      }
      // Más de un cuarto de segundo es una pestaña que estuvo oculta, no lentitud.
      if (introDone && lapse < 250) slowFrames = lapse > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames > 25 && renderer.getPixelRatio() > 1) {
        renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.75));
        slowFrames = 0;
      }
      render();
      if (idle) takeStill();
    };

    await renderer.compileAsync(scene, camera);
    render();
    await breathe(1);
    if (disposed) throw new Error("Se cerró la isla antes de terminar de armarla");

    return {
      /** Arranca la animación: se llama cuando el loader se va. */
      start() {
        clock.update();
        introStart = clock.getElapsed();
        frame = requestAnimationFrame(loop);
      },
      /** Frena el dibujo mientras la isla no se ve. */
      setRunning(running: boolean) {
        cancelAnimationFrame(frame);
        if (introStart === null) return;
        if (running) {
          // Si la página saltó, no se la ve hacer el viaje.
          if (backdrop) entrance = scrollEntrance(host);
          frame = requestAnimationFrame(loop);
        } else canvas.style.opacity = "0";
      },
      /** `host` cambió de lugar en la pantalla: las islas viajan hasta ahí en vez de saltar. */
      glide() {
        if (!reduceMotion) glide = { from: shown, at: performance.now() };
      },
      look(next: IslandView) {
        view = next;
        moved = false;
        controls.autoRotate = false;
        goal = poseFor(next);
        // La cámara se va: lo que quedaba bajo el mouse ya no es ese juego.
        hovered = null;
        options.onHover(null);
        if (next && "game" in next) perform(next.game);
      },
      /** Elementos HTML que siguen a cada juego en pantalla. */
      setLabels(next: Map<string, HTMLElement>) {
        labels.clear();
        next.forEach((element, id) => labels.set(id, element));
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/** Nubes de panza chata alrededor de las islas, todas en una sola malla. */
function buildClouds(radius: number) {
  const random = seededRandom(21);
  const kit = new Kit(paletteFor("#ffffff"));
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + random() * 0.5;
    const distance = radius * (1.02 + random() * 0.3);
    const height = -radius * (0.28 + random() * 0.35);
    const scale = 0.7 + random() * 0.6;
    kit.at([Math.cos(angle) * distance, height, Math.sin(angle) * distance], -angle + Math.PI / 2, scale, () => {
      for (let puff = 0; puff < 9; puff++) {
        const side = (puff - 4) / 4;
        const size = (0.78 - Math.abs(side) * 0.42) * (0.8 + random() * 0.4);
        kit.ball(size, "#ffffff", [side * 1.5, size * 0.5, (random() - 0.5) * 0.7], [1.15, 0.72, 1]);
      }
    });
  }
  const material = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#fff6ea", emissiveIntensity: 0.32 });
  return new THREE.Mesh(kit.geometry("solid")!, material);
}
