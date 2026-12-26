import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec = [number, number, number];

/** Paleta de un juego: todo sale del color de su categoría. */
export type Palette = { tone: string; light: string; deep: string; cream: string; dark: string };

export const mix = (a: string, b: string, amount: number) =>
  `#${new THREE.Color(a).lerp(new THREE.Color(b), amount).getHexString()}`;

export function paletteFor(tone: string): Palette {
  return {
    tone,
    light: mix(tone, "#ffffff", 0.55),
    deep: mix(tone, "#201205", 0.5),
    cream: "#fff3e0",
    dark: "#2b1a0b",
  };
}

/**
 * Junta piezas simples en una sola malla con color por vértice: cada juego se
 * dibuja de una vez, que es lo que hace que la isla ande fluida en el celular.
 */
export class Kit {
  private solid: THREE.BufferGeometry[] = [];
  private clear: THREE.BufferGeometry[] = [];
  private matrix = new THREE.Matrix4();

  constructor(readonly palette: Palette) {}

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
    target = this.solid,
  ) {
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
        new THREE.Vector3(...scale),
      ),
    );
    geometry.applyMatrix4(this.matrix);
    geometry.deleteAttribute("uv");
    const { r, g, b } = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([r, g, b], i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    target.push(geometry);
  }

  box(size: Vec, color: string, position: Vec, rotation?: Vec, round = 0.05) {
    const radius = Math.min(round, Math.min(...size) / 2.01);
    this.add(new RoundedBoxGeometry(...size, 3, radius), color, position, rotation);
  }

  ball(radius: number, color: string, position: Vec, scale?: Vec, rotation?: Vec) {
    this.add(new THREE.SphereGeometry(radius, 20, 14), color, position, rotation, scale);
  }

  /** Esfera transparente. */
  bubble(radius: number, color: string, position: Vec) {
    this.add(new THREE.SphereGeometry(radius, 28, 20), color, position, undefined, undefined, this.clear);
  }

  cylinder(top: number, bottom: number, height: number, color: string, position: Vec, rotation?: Vec) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, 24), color, position, rotation);
  }

  /** Aro acostado; con `rotation` [π/2, 0, 0] queda parado. */
  ring(radius: number, thickness: number, color: string, position: Vec, rotation: Vec = [0, 0, 0]) {
    const geometry = new THREE.TorusGeometry(radius, thickness, 12, 32).rotateX(Math.PI / 2);
    this.add(geometry, color, position, rotation);
  }

  /** Tubo inflado entre dos puntos, con las puntas redondas. */
  limb(from: Vec, to: Vec, radius: number, color: string) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    const geometry = new THREE.CapsuleGeometry(radius, direction.length(), 5, 14);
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

  /** Jugador de unos 0,62 de alto que mira hacia +z. */
  person(position: Vec, facing: number, color: string, arms: "down" | "up" | "front" = "down", scale = 1) {
    const { dark } = this.palette;
    const skin = "#f0b98d";
    this.at(position, facing, scale, () => {
      this.limb([-0.06, 0.05, 0], [-0.05, 0.2, 0], 0.045, dark);
      this.limb([0.06, 0.05, 0], [0.05, 0.2, 0], 0.045, dark);
      this.limb([0, 0.25, 0], [0, 0.36, 0], 0.1, color);
      this.ball(0.1, skin, [0, 0.54, 0]);
      this.ball(0.105, dark, [0, 0.565, -0.018], [1, 0.8, 1]);
      const hands: Record<typeof arms, Vec> = {
        down: [0.17, 0.2, 0.03],
        up: [0.19, 0.58, 0.02],
        front: [0.09, 0.34, 0.22],
      };
      const [x, y, z] = hands[arms];
      for (const side of [-1, 1]) this.limb([side * 0.1, 0.37, 0], [side * x, y, z], 0.035, skin);
    });
  }

  build() {
    const merge = (parts: THREE.BufferGeometry[]) => {
      if (!parts.length) return null;
      const merged = mergeGeometries(parts);
      parts.forEach((part) => part.dispose());
      return merged;
    };
    return { solid: merge(this.solid), clear: merge(this.clear) };
  }
}
