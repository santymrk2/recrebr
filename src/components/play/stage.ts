import * as THREE from "three";
import { Kit, paletteFor, type Vec } from "@/components/island/kit";
import { lightScene } from "@/components/island/look";
import { createMaterials } from "@/components/island/materials";
import { seededRandom } from "@/components/island/random";
import { plantTree } from "@/components/island/terrain";

/** Lo que cada juego le cuenta a la pantalla. */
export type GameEvents = {
  onHud: (hud: { score: string; time?: string }) => void;
  /** Con `record` se guarda el mejor puntaje; `label` lo escribe. */
  onOver: (result: { title: string; score: string; record?: { points: number; label: (points: number) => string } }) => void;
};

/** Botones del juego: los del teclado y los que se ven en el celular. */
export type Action = "left" | "right" | "down" | "jump" | "kick" | "drop";

export type PlayableGame = {
  /** Empieza o vuelve a empezar. `choice` es el botón con el que se arrancó. */
  start: (choice: number) => void;
  /** Avanza `dt` segundos; se llama siempre, también con el juego quieto. */
  update: (dt: number) => void;
  resize: (aspect: number, height: number) => void;
  input?: (action: Action, down: boolean) => void;
};

export type CreateGame = (stage: Stage, events: GameEvents) => PlayableGame;

/** Cuántos px de abajo del escenario tapa la barra del navegador. */
export const hiddenBelow = (height: number) => Math.max(0, height - (window.visualViewport?.height ?? height));

/** Paso fijo de las reglas: el juego anda igual en pantallas de 60 y de 120 Hz. */
export const STEP = 1 / 120;

/** Llama a `step` las veces que entren en `dt` y guarda lo que sobra. */
export function fixedSteps(step: () => void) {
  let rest = 0;
  return (dt: number) => {
    rest += dt;
    while (rest >= STEP) {
      rest -= STEP;
      step();
    }
  };
}

export type Stage = ReturnType<typeof createStage>;

/** Escena, luces y dibujo compartidos: la misma luz y los mismos materiales que la isla. */
export function createStage(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(camera);
  const materials = createMaterials();

  const sun = lightScene(renderer, scene);

  const cleanups: (() => void)[] = [];
  let game: PlayableGame | null = null;
  let frame = 0;
  let previous = 0;
  let slowFrames = 0;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    game?.resize(camera.aspect, height);
    camera.updateProjectionMatrix();
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const lapse = now - previous;
    previous = now;
    // Más de un cuarto de segundo es una pestaña que estuvo oculta: el juego sigue donde quedó.
    if (lapse > 250) return;
    slowFrames = lapse > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames > 25 && renderer.getPixelRatio() > 1) {
      renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.75));
      slowFrames = 0;
    }
    game?.update(lapse / 1000);
    renderer.render(scene, camera);
  };

  return {
    canvas,
    scene,
    camera,
    materials,
    /** Un grupo con las piezas que arma `build`. */
    model(tone: string, build: (kit: Kit) => void, parent: THREE.Object3D = scene) {
      const kit = new Kit(paletteFor(tone));
      build(kit);
      const group = new THREE.Group();
      kit.addTo(group, materials);
      parent.add(group);
      return group;
    },
    /** Dónde caen las sombras: `radius` alrededor de `x`, `y`, `z`. */
    light(x: number, y: number, z: number, radius: number) {
      sun.target.position.set(x, y, z);
      sun.position.set(x - radius * 0.7, y + radius * 1.6, z + radius * 0.9);
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: radius * 4 });
      sun.shadow.camera.updateProjectionMatrix();
    },
    listen<K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void) {
      addEventListener(type, handler);
      cleanups.push(() => removeEventListener(type, handler));
    },
    async run(next: PlayableGame, onLost: () => void) {
      game = next;
      host.appendChild(canvas);
      const observer = new ResizeObserver(resize);
      observer.observe(host);
      cleanups.push(() => observer.disconnect());
      const lost = () => onLost();
      canvas.addEventListener("webglcontextlost", lost);
      cleanups.push(() => canvas.removeEventListener("webglcontextlost", lost));
      resize();
      await renderer.compileAsync(scene, camera);
      frame = requestAnimationFrame(loop);
    },
    dispose() {
      cancelAnimationFrame(frame);
      cleanups.forEach((cleanup) => cleanup());
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
        object.geometry.dispose();
        object.material.map?.dispose();
        object.material.dispose();
      });
      Object.values(materials).forEach((material) => {
        if (material instanceof THREE.Material) material.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

export function tree(k: Kit, x: number, z: number, scale: number) {
  k.at([x, 0, z], x, scale * 1.55, () => {
    plantTree(k, x);
  });
}

export function cloud(k: Kit, seed: number) {
  const random = seededRandom(seed);
  for (let puff = 0; puff < 5; puff++) {
    const position: Vec = [(puff - 2) * 0.6, random() * 0.3, random() * 0.5];
    k.soft(() => k.ball(0.5 + random() * 0.45, "#ffffff", position, [1, 0.72, 1]));
  }
}

/** Bloque de pasto con tierra abajo, como un pedazo de la isla. La tapa queda en y = 0. */
export function turf(k: Kit, width: number, depth: number, x = 0, z = 0) {
  k.soft(() => {
    k.box([width, 0.5, depth], "#9ccb5c", [x, -0.25, z], undefined, 0.2);
    k.box([width - 0.4, 1.1, depth - 0.3], "#c98a4e", [x, -0.95, z], undefined, 0.2);
    k.box([width - 1.4, 0.9, depth - 0.9], "#99603a", [x, -1.8, z], undefined, 0.3);
  });
}
