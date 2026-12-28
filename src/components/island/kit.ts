import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shadeCreases } from "./creases";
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
  /** Con el agua a la cintura: de la rodilla para abajo no se ve. */
  wading?: boolean;
  /** Largo del paso, para los que corren. */
  stride?: number;
  /** Separación de los pies. */
  spread?: number;
  /** Mano izquierda y derecha (x negativa y positiva). */
  hands?: [Vec, Vec];
  hairStyle?: "short" | "tail" | "curls";
  /** Nombre de la pieza móvil: la persona entera, con los brazos en `<rig>.left` y `<rig>.right`. */
  rig?: string;
};

const FINISHES = ["solid", "wood", "water", "clear"] as const;

/** Lo que se mueve junto: el cuerpo del modelo o una pieza con nombre. */
type Part = {
  name: string;
  parent: Part | null;
  /** Dónde está su eje dentro de la pieza que la contiene. */
  rest: THREE.Matrix4;
  geometries: Record<Finish, THREE.BufferGeometry[]>;
};

const newPart = (name: string, parent: Part | null, rest: THREE.Matrix4): Part => ({
  name, parent, rest, geometries: { solid: [], clear: [], wood: [], water: [] },
});

/** Lados y anillos de una esfera: las chicas se ven igual con muchas menos caras. */
const ballDetail = (radius: number): [number, number] =>
  radius > 0.2 ? [24, 16] : radius > 0.12 ? [18, 12] : radius > 0.07 ? [14, 10] : radius > 0.04 ? [10, 7] : radius > 0.02 ? [8, 6] : [6, 4];

/** Los modelos repiten mucho las mismas cajas y tablas. */
const roundedBoxes = new Map<string, THREE.BufferGeometry>();
function roundedBox(size: Vec, segments: number, radius: number) {
  const key = [...size, segments, radius].join();
  let box = roundedBoxes.get(key);
  if (!box) roundedBoxes.set(key, (box = mergeVertices(new RoundedBoxGeometry(...size, segments, radius))));
  return box.clone();
}

/**
 * Junta piezas simples en una sola malla con color por vértice: cada juego se
 * dibuja de una vez, que es lo que hace que la isla ande fluida en el celular.
 * Lo que después se anima va aparte, con `part`.
 */
export class Kit {
  private body = newPart("", null, new THREE.Matrix4());
  private parts = [this.body];
  private current = this.body;
  private matte = 0;
  /** Cuánto tapa lo transparente, de 0 a 1. */
  private cover = 0.42;
  private people = 0;
  private matrix = new THREE.Matrix4();

  /** Con `isMuted` todas las piezas salen en gris. */
  constructor(
    readonly palette: Palette,
    readonly isMuted = false,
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

  /** Lo que arma `build` se puede mover aparte del resto; gira alrededor de `pivot`. */
  part(name: string, pivot: Vec, build: () => void) {
    const { matrix, current } = this;
    const part = newPart(name, current, matrix.clone().multiply(new THREE.Matrix4().makeTranslation(...pivot)));
    this.parts.push(part);
    this.current = part;
    this.matrix = new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]);
    build();
    this.matrix = matrix;
    this.current = current;
  }

  /** Tela, piel u hojas: sin el brillo de los inflables. `amount` 1 es mate del todo. */
  soft(build: () => void, amount = 1) {
    const previous = this.matte;
    this.matte = amount;
    build();
    this.matte = previous;
  }

  /** Lo transparente que arma `build` tapa `amount` de lo que tiene atrás. */
  sheer(amount: number, build: () => void) {
    const previous = this.cover;
    this.cover = amount;
    build();
    this.cover = previous;
  }

  add(
    source: THREE.BufferGeometry,
    color: string,
    position: Vec = [0, 0, 0],
    rotation: Vec = [0, 0, 0],
    scale: Vec = [1, 1, 1],
    finish: Finish = "solid",
  ) {
    if (this.isMuted) {
      color = mute(color);
      // Las texturas de madera y agua tienen color propio.
      if (finish !== "clear") finish = "solid";
    }
    // Solo la madera y el agua tienen textura.
    if (finish === "solid" || finish === "clear") source.deleteAttribute("uv");
    // Para juntarlas todas tienen que tener índice.
    const geometry = source.index ? source : mergeVertices(source);
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
        new THREE.Vector3(...scale),
      ),
    );
    geometry.applyMatrix4(this.matrix);
    const { r, g, b } = new THREE.Color(color);
    const { count } = geometry.attributes.position;
    const tint = finish === "clear" ? [r, g, b, this.cover] : [r, g, b];
    const colors = new Float32Array(count * tint.length);
    for (let i = 0; i < colors.length; i += tint.length) colors.set(tint, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, tint.length));
    geometry.setAttribute("matte", new THREE.BufferAttribute(new Float32Array(count).fill(this.matte), 1));
    this.current.geometries[finish].push(geometry);
    return geometry;
  }

  box(size: Vec, color: string, position: Vec, rotation?: Vec, round = 0.05) {
    const radius = Math.min(round, Math.min(...size) / 2.01);
    this.add(roundedBox(size, Math.max(...size) > 0.25 ? 2 : 1, radius), color, position, rotation);
  }

  ball(radius: number, color: string, position: Vec, scale?: Vec, rotation?: Vec) {
    this.add(new THREE.SphereGeometry(radius, ...ballDetail(radius * Math.max(...(scale ?? [1])))), color, position, rotation, scale);
  }

  /** Sombra suave en el piso, para lo transparente, que no proyecta la suya. */
  shade(radius: number, position: Vec) {
    const { color } = this.add(new THREE.CircleGeometry(radius, 24).rotateX(-Math.PI / 2), "#1d2a12", position, undefined, undefined, "clear").attributes;
    // El centro es el primer vértice; el borde se pierde.
    for (let i = 0; i < color.count; i++) color.setW(i, i ? 0 : 0.42);
  }

  cylinder(top: number, bottom: number, height: number, color: string, position: Vec, rotation?: Vec) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, Math.max(top, bottom) > 0.5 ? 44 : Math.max(top, bottom) > 0.1 ? 22 : 16), color, position, rotation);
  }

  /** Aro acostado; con `rotation` [π/2, 0, 0] queda parado. */
  ring(radius: number, thickness: number, color: string, position: Vec, rotation: Vec = [0, 0, 0]) {
    const geometry = new THREE.TorusGeometry(radius, thickness, thickness < 0.02 ? 4 : thickness < 0.05 ? 7 : 10, radius > 0.5 ? 56 : radius > 0.2 ? 28 : 20).rotateX(Math.PI / 2);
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
      : new THREE.CapsuleGeometry(radius, direction.length(), radius > 0.06 ? 3 : 2, radius > 0.09 ? 16 : radius > 0.045 ? 12 : radius > 0.03 ? 8 : 6);
    geometry.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    );
    const middle = a.add(b).multiplyScalar(0.5);
    this.add(geometry, color, [middle.x, middle.y, middle.z]);
  }

  /** Tubo inflado que pasa por varios puntos. */
  tube(points: Vec[], radius: number, color: string) {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    this.add(new THREE.TubeGeometry(curve, points.length * 4, radius, radius > 0.04 ? 12 : radius > 0.01 ? 6 : 4), color);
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
    this.add(roundedBox(size, 1, radius), woodColor(shade), position, rotation, undefined, "wood");
  }

  /** Madera cortada a láser: caras claras y canto quemado. */
  cutWood(shape: THREE.Shape, depth: number, position: Vec, rotation?: Vec, shade = 0.2) {
    const edge = new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1, curveSegments: 9,
    }).translate(0, 0, -depth / 2);
    const face = new THREE.ExtrudeGeometry(shape, {
      depth: depth + 0.018, bevelEnabled: false, curveSegments: 9,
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
        new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), colors[i % colors.length],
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
    const hairStyle = look.hairStyle ?? (["short", "tail", "short", "curls"] as const)[index % 4];
    const { rig } = look;
    /** Con `rig`, lo que arma `build` queda como pieza móvil. */
    const piece = (suffix: string, pivot: Vec, build: () => void) => (rig ? this.part(rig + suffix, pivot, build) : build());
    this.at(position, facing, scale, () => piece("", [0, 0, 0], () => this.soft(() => {
      for (const side of [-1, 1]) {
        const step = side * stride;
        const spread = look.spread ?? 0.055;
        this.limb([side * 0.05, 0.24, 0], [side * spread, 0.17, step * 0.5], 0.052, shorts);
        if (look.wading) continue;
        this.limb([side * spread, 0.15, step * 0.5], [side * spread, 0.05, step], 0.034, skin);
        this.ball(0.045, look.shoes ?? "#f4f4f2", [side * spread, 0.03, step + 0.025], [0.85, 0.65, 1.5]);
      }
      const torso = look.bare ? skin : color;
      this.add(new THREE.CapsuleGeometry(0.082, 0.13, 4, 16), torso, [0, 0.33, 0], undefined, [1.12, 1, 0.82]);
      this.ball(0.09, shorts, [0, 0.245, 0], [1.02, 0.55, 0.85]);
      this.limb([0, 0.43, 0], [0, 0.47, 0], 0.032, skin);
      this.ball(0.088, skin, [0, 0.55, 0], [0.92, 1.05, 0.95]);
      // Pelo: casquete corrido hacia atrás y un mechón adelante.
      this.ball(0.094, hair, [0, 0.578, -0.016], [0.98, 0.86, 0.98]);
      this.ball(0.05, hair, [0.02, 0.632, 0.035], [1.25, 0.55, 0.9]);
      if (hairStyle === "tail") {
        this.ball(0.026, color || "#ff5095", [0, 0.6, -0.105]);
        this.limb([0, 0.6, -0.12], [0, 0.47, -0.15], 0.034, hair);
      }
      if (hairStyle === "curls") {
        for (let i = 0; i < 11; i++) {
          const angle = Math.PI + (i / 10) * Math.PI;
          this.ball(0.036, hair, [Math.cos(angle) * 0.078, 0.575 + (i % 2) * 0.045, Math.sin(angle) * 0.075 - 0.01]);
        }
        for (const x of [-0.045, 0, 0.045]) this.ball(0.034, hair, [x, 0.655, 0]);
      }
      // Cara: nariz y sonrisa.
      this.ball(0.012, mix(skin, "#b5562f", 0.25), [0, 0.533, 0.084]);
      this.tube([[-0.024, 0.517, 0.078], [0, 0.507, 0.083], [0.024, 0.517, 0.078]], 0.0045, "#8c3b2e");
      for (const side of [-1, 1]) {
        this.ball(0.011, "#1b120b", [side * 0.032, 0.545, 0.08]);
        this.ball(0.018, skin, [side * 0.082, 0.54, 0]);
        this.limb([side * 0.044, 0.57, 0.072], [side * 0.02, 0.572, 0.079], 0.0045, hair);
        this.ball(0.013, mix(skin, "#f0605a", 0.4), [side * 0.05, 0.521, 0.062], [1, 0.7, 0.5]);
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
        piece(side < 0 ? ".left" : ".right", shoulder, () => {
          this.limb(shoulder, cuff, 0.036, sleeve);
          this.limb(shoulder, elbow, 0.027, skin);
          this.limb(elbow, [x, y, z], 0.025, skin);
          this.ball(0.032, skin, [x, y, z]);
        });
      }
    })));
  }

  /** Copa de árbol: una bola irregular, más clara donde le da el sol. */
  foliage(radius: number, color: string, position: Vec) {
    const source = new THREE.IcosahedronGeometry(radius, 3).deleteAttribute("uv").deleteAttribute("normal");
    const leaves = mergeVertices(source, 1e-4);
    const points = leaves.attributes.position;
    const point = new THREE.Vector3();
    const [a, b] = [position[0] * 9, position[1] * 7];
    for (let i = 0; i < points.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(points, i).divideScalar(radius);
      const lump = Math.sin(x * 5 + a) * Math.sin(y * 6 + b) * Math.sin(z * 5 + a);
      const leaf = Math.sin(x * 11 + b) * Math.sin(z * 12) * Math.sin(y * 10 + a);
      point.multiplyScalar(radius * (1 + lump * 0.13 + leaf * 0.06)).toArray(points.array, i * 3);
    }
    leaves.computeVertexNormals();
    this.soft(() => {
      const { color: colors, normal } = this.add(leaves, color, position).attributes;
      for (let i = 0; i < colors.count; i++) {
        const light = 0.94 + 0.2 * normal.getY(i);
        colors.setXYZ(i, colors.getX(i) * light * (light > 1 ? 1.15 : 1), colors.getY(i) * light, colors.getZ(i) * light);
      }
    });
  }

  /** El cuerpo del modelo, sin las piezas móviles. */
  geometry(finish: Finish) {
    return this.merge(this.body, finish);
  }

  private merge({ geometries }: Part, finish: Finish) {
    const pieces = geometries[finish];
    if (!pieces.length) return null;
    const merged = mergeGeometries(pieces);
    pieces.forEach((piece) => piece.dispose());
    geometries[finish] = [];
    return merged;
  }

  /**
   * Suma a `parent` una malla por acabado y por pieza móvil, y devuelve las piezas por
   * nombre. `floor`: el modelo está apoyado en y = 0.
   */
  addTo(parent: THREE.Object3D, materials: IslandMaterials, { floor = false } = {}) {
    const groups = new Map<Part, THREE.Object3D>([[this.body, parent]]);
    const places = new Map([[this.body, new THREE.Matrix4()]]);
    const moving = new Map<string, THREE.Object3D>();
    const placed: Parameters<typeof shadeCreases>[0] = [];
    for (const part of this.parts) {
      if (part.parent) {
        const group = new THREE.Group();
        part.rest.decompose(group.position, group.quaternion, group.scale);
        groups.get(part.parent)!.add(group);
        groups.set(part, group);
        places.set(part, places.get(part.parent)!.clone().multiply(part.rest));
        moving.set(part.name, group);
      }
      for (const finish of FINISHES) {
        const geometry = this.merge(part, finish);
        if (!geometry) continue;
        const mesh = new THREE.Mesh(geometry, materials[finish]);
        mesh.castShadow = finish === "solid" || finish === "wood";
        mesh.receiveShadow = finish !== "clear";
        groups.get(part)!.add(mesh);
        if (finish !== "clear") placed.push({ geometry, matrix: places.get(part)! });
      }
    }
    shadeCreases(placed, floor);
    return moving;
  }
}
