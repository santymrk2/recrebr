import * as THREE from "three";

/** Una malla y dónde queda dentro del modelo. */
type Placed = { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 };

/** Celdas a lo largo del lado más largo del modelo. */
const RESOLUTION = 36;
/** En algo más grande que un juego (un terreno) la grilla queda muy gruesa y mancha. */
const MAX_CELL = 0.1;
/** A qué distancia de la superficie se busca algo cerca, en celdas, y cuánto pesa. */
const PROBES = [[1.7, 0.45], [2.8, 0.35], [4.2, 0.2]] as const;

/**
 * Oscurece los rincones: donde una pieza toca a otra o al piso llega menos luz.
 * Marca en una grilla por dónde pasa el modelo y, desde cada vértice, mira cuánto
 * hay enfrente. Es aproximado, pero tarda milisegundos y no hay nada que descargar.
 */
export function shadeCreases(meshes: Placed[], floor: boolean) {
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  const placed = meshes.map(({ geometry, matrix }) => {
    const source = geometry.attributes.position;
    const points = new Float32Array(source.count * 3);
    for (let i = 0; i < source.count; i++) {
      bounds.expandByPoint(point.fromBufferAttribute(source, i).applyMatrix4(matrix));
      point.toArray(points, i * 3);
    }
    return { geometry, matrix, points };
  });
  const extent = bounds.getSize(new THREE.Vector3());
  const cell = Math.max(extent.x, extent.y, extent.z) / RESOLUTION;
  if (!(cell > 0) || cell > MAX_CELL) return;
  const MARGIN = 2;
  const [nx, ny, nz] = extent.toArray().map((side) => Math.ceil(side / cell) + MARGIN * 2 + 1);
  const { x: ox, y: oy, z: oz } = bounds.min;
  const filled = new Uint8Array(nx * ny * nz);

  for (const { geometry, points } of placed) {
    const index = geometry.index!;
    // Sin arrays intermedios: esto corre cientos de miles de veces.
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i) * 3;
      const b = index.getX(i + 1) * 3;
      const c = index.getX(i + 2) * 3;
      const ax = (points[a] - ox) / cell + MARGIN + 0.5;
      const ay = (points[a + 1] - oy) / cell + MARGIN + 0.5;
      const az = (points[a + 2] - oz) / cell + MARGIN + 0.5;
      const bx = (points[b] - points[a]) / cell;
      const by = (points[b + 1] - points[a + 1]) / cell;
      const bz = (points[b + 2] - points[a + 2]) / cell;
      const cx = (points[c] - points[a]) / cell;
      const cy = (points[c + 1] - points[a + 1]) / cell;
      const cz = (points[c + 2] - points[a + 2]) / cell;
      const steps = Math.ceil(
        Math.max(Math.abs(bx), Math.abs(by), Math.abs(bz), Math.abs(cx), Math.abs(cy), Math.abs(cz), Math.abs(bx - cx), Math.abs(by - cy), Math.abs(bz - cz)),
      ) || 1;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const s = u / steps;
          const t = v / steps;
          filled[((ax + bx * s + cx * t) | 0) + nx * (((ay + by * s + cy * t) | 0) + ny * ((az + bz * s + cz * t) | 0))] = 1;
        }
      }
    }
  }

  /** Cuánto hay alrededor de un punto, de 0 a 1, sin escalones entre celdas. */
  const density = (x: number, y: number, z: number) => {
    const gx = (x - ox) / cell + MARGIN;
    const gy = (y - oy) / cell + MARGIN;
    const gz = (z - oz) / cell + MARGIN;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const z0 = Math.floor(gz);
    if (x0 < 0 || y0 < 0 || z0 < 0 || x0 >= nx - 1 || y0 >= ny - 1 || z0 >= nz - 1) return 0;
    let sum = 0;
    for (let corner = 0; corner < 8; corner++) {
      const dx = corner & 1;
      const dy = (corner >> 1) & 1;
      const dz = corner >> 2;
      if (!filled[x0 + dx + nx * (y0 + dy + ny * (z0 + dz))]) continue;
      sum += (dx ? gx - x0 : 1 - gx + x0) * (dy ? gy - y0 : 1 - gy + y0) * (dz ? gz - z0 : 1 - gz + z0);
    }
    return sum;
  };

  const normal = new THREE.Vector3();
  for (const { geometry, matrix, points } of placed) {
    const turn = new THREE.Matrix3().getNormalMatrix(matrix);
    const creases = new Float32Array(points.length / 3);
    for (let i = 0; i < creases.length; i++) {
      normal.fromBufferAttribute(geometry.attributes.normal, i).applyMatrix3(turn).normalize();
      const x = points[i * 3];
      const y = points[i * 3 + 1];
      const z = points[i * 3 + 2];
      let shade = 0;
      for (let probe = 0; probe < PROBES.length; probe++) {
        const reach = PROBES[probe][0] * cell;
        const weight = PROBES[probe][1];
        const height = y + normal.y * reach;
        const ground = floor ? THREE.MathUtils.clamp(0.5 - height / (cell * 2), 0, 1) * (0.5 - normal.y / 2) : 0;
        shade += weight * Math.max(ground, density(x + normal.x * reach, height, z + normal.z * reach));
      }
      creases[i] = Math.min(shade, 1);
    }
    geometry.setAttribute("crease", new THREE.BufferAttribute(creases, 1));
  }
}
