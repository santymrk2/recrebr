import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Finish, IslandMaterials } from "./materials";

export type Vec = [number, number, number];

/** Paleta de un juego: todo sale del color de su categoría. */
export type Palette = { tone: string; light: string; deep: string; cream: string; dark: string };

export const mix = (a: string, b: string, amount: number) =>
  `#${new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString()}`;

/** El mismo color casi en gris y más claro, para los juegos que no se eligieron. */
export function mute(color: string) {
  const { r, g, b } = new THREE.Color(color);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const gray = `#${new THREE.Color(light, light, light).getHexString()}`;
  return mix(mix(color, gray, 0.92), "#dcdad6", 0.3);
}

export function paletteFor(tone: string): Palette {
  return {
    tone,
    light: mix(tone, "#ffffff", 0.55),
    deep: mix(tone, "#201205", 0.5),
    cream: "#fff3e0",
    dark: "#2b1a0b",
  };
}

const woodColor = (shade: number) => mix("#f0cf9c", "#c08a50", shade);

type Look = {
  skin?: string;
  hair?: string;
  shorts?: string;
  shoes?: string;
  /** Sin remera, para la pileta. */
  bare?: boolean;
  /** Largo del paso, para los que corren. */
  stride?: number;
  /** Separación de los pies. */
  spread?: number;
  /** Mano izquierda y derecha (x negativa y positiva). */
  hands?: [Vec, Vec];
};

/**
 * Junta piezas simples en una sola malla con color por vértice: cada juego se
 * dibuja de una vez, que es lo que hace que la isla ande fluida en el celular.
 */
export class Kit {
  private parts: Record<Finish, THREE.BufferGeometry[]> = { solid: [], clear: [], wood: [], water: [] };
  private people = 0;
  private matrix = new THREE.Matrix4();

  /** Con `muted` todas las piezas salen en gris. */
  constructor(
    readonly palette: Palette,
    private readonly muted = false,
  ) {}

  /** Dibuja `build` movido, girado y escalado. */
  at(position: Vec, rotation: Vec | number, scale: number, build: () => void) {
    const previous = this.matrix.clone();
    const [x, y, z] = typeof rotation === "number" ? [0, rotation, 0] : rotation;
    this.matrix.multiply(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)),
        new THREE.Vector3(scale, scale, scale),
      ),
    );
    build();
    this.matrix = previous;
  }

  add(
    source: THREE.BufferGeometry,
    color: string,
    position: Vec = [0, 0, 0],
    rotation: Vec = [0, 0, 0],
    scale: Vec = [1, 1, 1],
    finish: Finish = "solid",
  ) {
    if (this.muted) {
      color = mute(color);
      // Las texturas de madera y agua tienen color propio.
      if (finish !== "clear") finish = "solid";
    }
    const geometry = source;
    if (!geometry.index) {
      // Para juntarlas todas tienen que tener índice.
      geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
    }
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
        new THREE.Vector3(...scale),
      ),
    );
    geometry.applyMatrix4(this.matrix);
    // Solo la madera y el agua tienen textura.
    if (finish === "solid" || finish === "clear") geometry.deleteAttribute("uv");
    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts[finish].push(geometry);
  }

  box(size: Vec, color: string, position: Vec, rotation?: Vec, round = 0.05) {
    const radius = Math.min(round, Math.min(...size) / 2.01);
    this.add(new RoundedBoxGeometry(...size, 3, radius), color, position, rotation);
  }

  ball(radius: number, color: string, position: Vec, scale?: Vec, rotation?: Vec) {
    this.add(new THREE.SphereGeometry(radius, ...(radius > 0.06 ? ([26, 18] as const) : ([12, 8] as const))), color, position, rotation, scale);
  }

  /** Esfera transparente. */
  bubble(radius: number, color: string, position: Vec) {
    this.add(new THREE.SphereGeometry(radius, 28, 20), color, position, undefined, undefined, "clear");
  }

  cylinder(top: number, bottom: number, height: number, color: string, position: Vec, rotation?: Vec) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, 36), color, position, rotation);
  }

  /** Aro acostado; con `rotation` [π/2, 0, 0] queda parado. */
  ring(radius: number, thickness: number, color: string, position: Vec, rotation: Vec = [0, 0, 0]) {
    const geometry = new THREE.TorusGeometry(radius, thickness, 14, 48).rotateX(Math.PI / 2);
    this.add(geometry, color, position, rotation);
  }

  /** Tubo inflado entre dos puntos, con las puntas redondas. */
  limb(from: Vec, to: Vec, radius: number, color: string) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    // Hilos y sogas: muchos y muy finos, alcanza con pocas caras.
    const geometry = radius < 0.013
      ? new THREE.CylinderGeometry(radius, radius, direction.length(), 5, 1, true)
      : new THREE.CapsuleGeometry(radius, direction.length(), radius > 0.06 ? 7 : 4, radius > 0.06 ? 20 : 10);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    );
    const middle = a.add(b).multiplyScalar(0.5);
    this.add(geometry, color, [middle.x, middle.y, middle.z]);
  }

  /** Tubo inflado que pasa por varios puntos. */
  tube(points: Vec[], radius: number, color: string) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    this.add(new THREE.TubeGeometry(curve, 32, radius, 12), color);
    this.ball(radius, color, points[0]);
    this.ball(radius, color, points[points.length - 1]);
  }

  /** Arco inflable parado, de frente a z. */
  arch(width: number, height: number, radius: number, color: string, position: Vec = [0, 0, 0]) {
    const [x, y, z] = position;
    const half = width / 2;
    const points: Vec[] = [[x - half, y, z], [x - half, y + height * 0.55, z]];
    for (let i = 1; i < 6; i++) {
      const angle = Math.PI - (i / 6) * Math.PI;
      points.push([x + Math.cos(angle) * half, y + height * 0.55 + Math.sin(angle) * height * 0.45, z]);
    }
    points.push([x + half, y + height * 0.55, z], [x + half, y, z]);
    this.tube(points, radius, color);
  }

  /** Figura recortada con espesor, centrada en z. */
  plate(shape: THREE.Shape, depth: number, color: string, position: Vec, rotation?: Vec) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 14,
    }).translate(0, 0, -depth / 2);
    this.add(geometry, color, position, rotation);
  }

  /** Tabla o bloque de madera; `shade` va de 0 (clara) a 1 (tostada). */
  wood(size: Vec, position: Vec, rotation?: Vec, shade = 0.3, round = 0.012) {
    const radius = Math.min(round, Math.min(...size) / 2.01);
    this.add(new RoundedBoxGeometry(...size, 2, radius), woodColor(shade), position, rotation, undefined, "wood");
  }

  /** Madera cortada a láser: caras claras y canto quemado. */
  cutWood(shape: THREE.Shape, depth: number, position: Vec, rotation?: Vec, shade = 0.2) {
    const edge = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1, curveSegments: 24,
    }).translate(0, 0, -depth / 2);
    const face = new THREE.ExtrudeGeometry(shape, {
      depth: depth + 0.018, bevelEnabled: false, curveSegments: 24,
    }).translate(0, 0, -depth / 2 - 0.009);
    this.add(edge, "#2e2013", position, rotation);
    this.add(face, woodColor(shade), position, rotation, undefined, "wood");
  }

  /** Manchas pegadas a un elipsoide: camuflaje, piel de dinosaurio, pelotas. */
  patches(center: Vec, radii: Vec, colors: string[], count: number, size: number, keep?: (normal: THREE.Vector3) => boolean) {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const angle = i * 2.39996;
      const flat = Math.sqrt(1 - y * y);
      const normal = new THREE.Vector3(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
      if (keep && !keep(normal)) continue;
      const position = new THREE.Vector3(...radii).multiply(normal);
      const up = normal.clone().divide(new THREE.Vector3(...radii)).normalize();
      const turn = new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up),
      );
      const width = size * (0.75 + ((i * 7) % 5) * 0.13);
      this.add(
        new THREE.SphereGeometry(1, 10, 6), colors[i % colors.length],
        [center[0] + position.x, center[1] + position.y, center[2] + position.z],
        [turn.x, turn.y, turn.z], [width, size * 0.16, width * (0.6 + ((i * 3) % 4) * 0.15)],
      );
    }
  }

  /** Jugador de unos 0,64 de alto que mira hacia +z. */
  person(position: Vec, facing: number, color: string, arms: "down" | "up" | "front" = "down", scale = 1, look: Look = {}) {
    // Cada uno sale distinto, pero siempre igual entre visitas.
    const index = this.people++ + Math.round(Math.abs(position[0] * 7 + position[2] * 13));
    const skin = look.skin ?? ["#f0b98d", "#c98a5c", "#e3a577", "#a66a43"][index % 4];
    const hair = look.hair ?? ["#1d130c", "#2b1a0b", "#4a2c14"][index % 3];
    const shorts = look.shorts ?? "#23242b";
    const sleeve = look.bare ? skin : color;
    const stride = look.stride ?? 0;
    const hands = look.hands ?? {
      down: [[-0.17, 0.2, 0.05], [0.17, 0.2, 0.05]] as [Vec, Vec],
      up: [[-0.2, 0.62, 0.04], [0.2, 0.62, 0.04]] as [Vec, Vec],
      front: [[-0.09, 0.34, 0.24], [0.09, 0.34, 0.24]] as [Vec, Vec],
    }[arms];
    this.at(position, facing, scale, () => {
      for (const side of [-1, 1]) {
        const step = side * stride;
        const spread = look.spread ?? 0.055;
        this.limb([side * 0.05, 0.24, 0], [side * spread, 0.17, step * 0.5], 0.052, shorts);
        this.limb([side * spread, 0.15, step * 0.5], [side * spread, 0.05, step], 0.034, skin);
        this.ball(0.045, look.shoes ?? "#f4f4f2", [side * spread, 0.03, step + 0.025], [0.85, 0.65, 1.5]);
      }
      const torso = look.bare ? skin : color;
      this.add(new THREE.CapsuleGeometry(0.082, 0.13, 6, 18), torso, [0, 0.33, 0], undefined, [1.12, 1, 0.82]);
      this.ball(0.09, shorts, [0, 0.245, 0], [1.02, 0.55, 0.85]);
      this.limb([0, 0.43, 0], [0, 0.47, 0], 0.032, skin);
      this.ball(0.088, skin, [0, 0.55, 0], [0.92, 1.05, 0.95]);
      // Pelo: casquete corrido hacia atrás y un mechón adelante.
      this.ball(0.094, hair, [0, 0.578, -0.016], [0.98, 0.86, 0.98]);
      this.ball(0.05, hair, [0.02, 0.632, 0.035], [1.25, 0.55, 0.9]);
      for (const side of [-1, 1]) {
        this.ball(0.011, "#1b120b", [side * 0.032, 0.545, 0.08]);
        this.ball(0.018, skin, [side * 0.082, 0.54, 0]);
        const [x, y, z] = hands[side < 0 ? 0 : 1];
        const shoulder: Vec = [side * 0.098, 0.4, 0];
        const reach = Math.hypot(x - shoulder[0], y - shoulder[1], z);
        // Codo apenas flexionado hacia afuera.
        const bend = Math.max(0, 0.3 - reach) * 0.55 + 0.012;
        const elbow: Vec = [(shoulder[0] + x) / 2 + side * bend, (shoulder[1] + y) / 2 - bend * 0.5, z / 2 - bend * 0.3];
        const cuff: Vec = [
          shoulder[0] + (elbow[0] - shoulder[0]) * 0.7,
          shoulder[1] + (elbow[1] - shoulder[1]) * 0.7,
          elbow[2] * 0.7,
        ];
        this.limb(shoulder, cuff, 0.036, sleeve);
        this.limb(shoulder, elbow, 0.027, skin);
        this.limb(elbow, [x, y, z], 0.025, skin);
        this.ball(0.032, skin, [x, y, z]);
      }
    });
  }

  geometry(finish: Finish) {
    const parts = this.parts[finish];
    if (!parts.length) return null;
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    this.parts[finish] = [];
    return merged;
  }

  /** Suma a `parent` una malla por acabado. */
  addTo(parent: THREE.Object3D, materials: IslandMaterials) {
    for (const finish of ["solid", "wood", "water", "clear"] as const) {
      const geometry = this.geometry(finish);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, materials[finish]);
      mesh.castShadow = finish === "solid" || finish === "wood";
      mesh.receiveShadow = finish !== "clear";
      parent.add(mesh);
    }
  }
}
