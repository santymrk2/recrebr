import * as THREE from "three";
import { Kit, paletteFor } from "./kit";
import type { IslandLayout, PlacedIsland, Spot } from "./layout";
import type { IslandMaterials } from "./materials";
import { seededRandom } from "./random";

const TAU = Math.PI * 2;
const GRASS = "#9ccb5c";
const GRASS_LIGHT = "#acd76c";
const RIVER = "#5fd3ee";

/** Color del piso alrededor de cada juego. */
export type GroundOf = (spot: Spot) => string;

/** Un arbolito de ≈ 1 de alto; `variety` cambia el verde. */
export function plantTree(kit: Kit, variety: number) {
  const tone = ["#4fae5b", "#5cb450", "#3f9e5e"][Math.abs(Math.round(variety)) % 3];
  kit.soft(() => {
    kit.cylinder(0.04, 0.07, 0.45, "#8a5a34", [0, 0.2, 0]);
    kit.limb([0, 0.3, 0], [0.13, 0.48, 0.03], 0.025, "#8a5a34");
  });
  kit.foliage(0.27, tone, [0, 0.62, 0]);
  kit.foliage(0.19, tone, [0.17, 0.7, 0.06]);
  kit.foliage(0.17, tone, [-0.12, 0.82, -0.05]);
}

/** Matas de pasto y flores donde no hay juegos. */
function plantGrass(kit: Kit, { radius, spots }: IslandLayout, random: () => number) {
  const count = radius * 16;
  kit.soft(() => {
    for (let i = 0, planted = 0; i < 900 && planted < count; i++) {
      const angle = random() * TAU;
      const distance = radius * Math.sqrt(random()) * 0.95;
      const [x, z] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
      if (spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.3)) continue;
      planted++;
      for (let blade = 0; blade < 3; blade++) {
        const lean = blade * 2.1 + angle;
        kit.add(
          new THREE.ConeGeometry(0.018, 0.1 + random() * 0.07, 3, 1, true), blade ? "#7fb845" : "#94cf55",
          [x + Math.cos(lean) * 0.025, 0.05, z + Math.sin(lean) * 0.025], [Math.sin(lean) * 0.35, 0, -Math.cos(lean) * 0.35],
        );
      }
      if (planted % 5 === 0) kit.ball(0.028, ["#ffffff", "#ffd23f", "#ff8fb1"][planted % 3], [x, 0.13, z], [1, 0.6, 1]);
    }
  });
}

/** Superficie de revolución deformable: `point` ubica cada vértice. */
function revolve(rows: number, segments: number, point: (row: number, angle: number, i: number) => THREE.Vector3) {
  const positions: number[] = [];
  const index: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i <= segments; i++) {
      const wrapped = i % segments;
      positions.push(...point(row, (wrapped / segments) * TAU, wrapped).toArray());
      if (row && i) {
        const a = row * (segments + 1) + i;
        const b = a - segments - 1;
        index.push(b - 1, b, a - 1, b, a, a - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Ángulo por donde el agua sale de la zona acuática: entre dos piletas del borde. */
export function riverAngle({ spots }: IslandLayout) {
  const outer = Math.max(...spots.map((spot) => Math.hypot(spot.x, spot.z)));
  const pools = spots.filter(
    (spot) => spot.game.category === "agua" && Math.hypot(spot.x, spot.z) > outer - 0.5,
  );
  if (pools.length < 2) return null;
  const middle = Math.floor(pools.length / 2);
  return (pools[middle - 1].angle + pools[middle].angle) / 2;
}

/** Pinta el piso: pasto con una zona del color de cada categoría. */
function groundTexture(layout: IslandLayout, groundOf: GroundOf, river: number | null) {
  const SIZE = Math.round(THREE.MathUtils.clamp(layout.radius * 92, 256, 768));
  const extent = layout.radius * 1.1;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(SIZE, SIZE);
  const rgb = (hex: string) => {
    const value = parseInt(hex.slice(1), 16);
    return [value >> 16, (value >> 8) & 255, value & 255];
  };
  const grass = rgb(GRASS);
  const grassLight = rgb(GRASS_LIGHT);
  const water = rgb(RIVER);
  const zones = layout.spots.map((spot) => ({ ...spot, color: rgb(groundOf(spot)) }));
  const flow = river === null ? null : [Math.cos(river), Math.sin(river)];
  const pixel = (extent * 2) / SIZE;
  const cover = (distance: number) => Math.min(Math.max(distance / pixel + 0.5, 0), 1);

  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const x = ((px + 0.5) / SIZE) * 2 * extent - extent;
      const z = ((py + 0.5) / SIZE) * 2 * extent - extent;
      const wave = Math.sin(x * 2.1 + z) * 0.5 + Math.sin(z * 2.7 - x * 1.3) * 0.5;
      const sunny = THREE.MathUtils.smoothstep(wave, 0.1, 0.6);
      let color = grass.map((channel, c) => channel + (grassLight[c] - channel) * sunny);

      let nearest = Infinity;
      let zone = zones[0];
      for (const spot of zones) {
        const distance = Math.hypot(spot.x - x, spot.z - z);
        if (distance < nearest) {
          nearest = distance;
          zone = spot;
        }
      }
      let other = Infinity;
      for (const spot of zones) {
        if (spot.game.category !== zone.game.category) other = Math.min(other, Math.hypot(spot.x - x, spot.z - z));
      }
      // Entre dos categorías queda un sendero de pasto.
      const inside = Math.min(1.62 + wave * 0.05 - nearest, (other - nearest) / 2 - 0.13);
      const blend = (over: number[], amount: number) => {
        if (amount > 0) color = color.map((channel, c) => channel + (over[c] - channel) * amount);
      };
      blend(zone.color, cover(inside));

      if (flow) {
        const along = x * flow[0] + z * flow[1];
        const across = Math.abs(x * -flow[1] + z * flow[0]);
        if (along > layout.radius - Math.min(3.4, layout.radius * 0.6)) blend(water, cover(0.24 + wave * 0.03 - across));
      }
      image.data.set([color[0], color[1], color[2], 255], (py * SIZE + px) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, extent };
}

export function buildTerrain(
  layout: PlacedIsland,
  groundOf: GroundOf,
  materials: IslandMaterials,
  /** Cada isla con el suyo tiene otro borde, otras piedras y otros árboles. */
  seed: number,
) {
  const { radius } = layout;
  const group = new THREE.Group();
  const random = seededRandom(7 + seed);
  /** Borde irregular de la isla. */
  const coast = (angle: number) =>
    1 +
    0.028 * Math.sin(3 * angle + 1 + seed) +
    0.02 * Math.sin(5 * angle + 2 + seed * 2) +
    0.012 * Math.sin(11 * angle);
  const river = riverAngle(layout);

  // Pasto: tapa plana con el borde redondeado que cae sobre la tierra.
  const lip = [
    [0, 0],
    [0.5, 0],
    [0.965, 0],
    [0.99, -0.05],
    [1.005, -0.17],
    [1.005, -0.34],
    [0.975, -0.5],
  ];
  const grass = revolve(lip.length, 144, (row, angle) => {
    const [scale, y] = lip[row];
    const drip = row >= 5 ? 0.14 * Math.sin(angle * 23) + 0.1 * Math.sin(angle * 37 + 1) : 0;
    const distance = radius * scale * coast(angle);
    return new THREE.Vector3(Math.cos(angle) * distance, y + drip, Math.sin(angle) * distance);
  });
  const { texture, extent } = groundTexture(layout, groundOf, river);
  const position = grass.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / extent / 2 + 0.5;
    uv[i * 2 + 1] = 0.5 - position.getZ(i) / extent / 2;
  }
  grass.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const grassMesh = new THREE.Mesh(grass, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 }));
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  // Tierra: capas facetadas que se afinan hacia abajo.
  const layers = [
    [0.985, -0.25, "#d79c60"],
    [0.95, -0.95, "#c98a4e"],
    [0.86, -1.6, "#b3723d"],
    [0.7, -2.5, "#99603a"],
    [0.5, -3.5, "#855033"],
    [0.3, -4.6, "#6f422c"],
    [0.12, -5.6, "#5f3826"],
    [0, -6.2, "#5f3826"],
  ] as const;
  const depth = Math.max(radius / 8.4, 0.5);
  const rock = revolve(layers.length, 40, (row, angle) => {
    const [scale, y] = layers[row];
    const rough = row === 0 || scale === 0 ? 0 : 1;
    const bump = 1 + rough * (random() - 0.5) * 0.17;
    const distance = radius * scale * coast(angle) * bump;
    return new THREE.Vector3(
      Math.cos(angle) * distance,
      (y + rough * (random() - 0.5) * 0.5) * depth,
      Math.sin(angle) * distance,
    );
  });
  // La última columna repite a la primera: sin esto queda una grieta.
  const rockPosition = rock.attributes.position as THREE.BufferAttribute;
  for (let row = 0; row < layers.length; row++) {
    const first = row * 41;
    rockPosition.setXYZ(first + 40, rockPosition.getX(first), rockPosition.getY(first), rockPosition.getZ(first));
  }
  const facets = rock.toNonIndexed();
  const colors = new Float32Array(facets.attributes.position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < facets.attributes.position.count; i += 3) {
    const row = Math.min(Math.floor(i / (40 * 6)), layers.length - 2);
    color.set(layers[row][2]).multiplyScalar(0.92 + random() * 0.16);
    for (let v = 0; v < 3; v++) color.toArray(colors, (i + v) * 3);
  }
  facets.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const rockMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  group.add(new THREE.Mesh(facets, rockMaterial));

  // Piedras sueltas que flotan alrededor de la base.
  const pebbles = Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * TAU + random();
    const size = 0.16 + random() * 0.32;
    const distance = radius * (0.62 + random() * 0.32);
    return { size, x: Math.cos(angle) * distance, y: (-3.4 - random() * 1.8) * depth, z: Math.sin(angle) * distance };
  });
  const pebbleMaterial = new THREE.MeshStandardMaterial({ color: "#a86d40", flatShading: true, roughness: 1 });
  const pebbleMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), pebbleMaterial, pebbles.length);
  pebbleMesh.frustumCulled = false;
  group.add(pebbleMesh);
  const pose = new THREE.Object3D();
  const float = (time: number) => {
    pebbles.forEach(({ size, x, y, z }, i) => {
      pose.position.set(x, y + Math.sin(time * 0.9 + i * 1.7) * 0.1, z);
      pose.rotation.y = time * 0.2 + i;
      pose.scale.setScalar(size);
      pose.updateMatrix();
      pebbleMesh.setMatrixAt(i, pose.matrix);
    });
    pebbleMesh.instanceMatrix.needsUpdate = true;
  };
  float(0);

  // Arbolitos en los huecos cerca del borde.
  const kit = new Kit(paletteFor("#32a875"));
  const maxTrees = Math.min(16, Math.ceil(radius * 1.7));
  let trees = 0;
  for (let i = 0; i < 160 && trees < maxTrees; i++) {
    const angle = random() * TAU;
    const distance = radius * (0.3 + random() * 0.62);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const nearRiver = river !== null && Math.abs(Math.sin((angle - river) / 2)) < 0.07;
    // Adelante, un árbol taparía a los juegos.
    const inFront = Math.cos(angle - layout.facing) > 0.45;
    if (nearRiver || inFront || layout.spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.42)) continue;
    trees++;
    kit.at([x, 0, z], random() * TAU, 0.7 + random() * 0.4, () => {
      plantTree(kit, trees);
    });
  }
  plantGrass(kit, layout, random);
  kit.addTo(group, materials);

  const waterfall = river === null ? null : buildWaterfall(radius * coast(river), river, depth);
  if (waterfall) group.add(waterfall.mesh);

  return {
    group,
    update(time: number) {
      float(time);
      if (waterfall) waterfall.texture.offset.y = (time * 0.55) % 1;
    },
  };
}

function buildWaterfall(edge: number, angle: number, depth: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = RIVER;
  context.fillRect(0, 0, 64, 128);
  const random = seededRandom(3);
  context.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 16; i++) {
    const y = random() * 128;
    const x = random() * 60;
    const height = 14 + random() * 34;
    // Repetido arriba para que la textura no tenga costura al correr.
    for (const top of [y, y - 128]) context.fillRect(x, top, 2 + random() * 2, height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1.6);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(edge - 0.5, 0.02, 0),
    new THREE.Vector3(edge - 0.05, 0.02, 0),
    new THREE.Vector3(edge + 0.16, -0.2, 0),
    new THREE.Vector3(edge + 0.24, -1.1, 0),
    new THREE.Vector3(edge + 0.27, -4.6 * depth, 0),
  ]);
  const STEPS = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const point = curve.getPointAt(t);
    const half = 0.24 + t * 0.12;
    for (const side of [-1, 1]) {
      positions.push(point.x, point.y, side * half);
      uvs.push((side + 1) / 2, 1 - t);
      colors.push(1, 1, 1, t < 0.55 ? 0.92 : 0.92 * (1 - (t - 0.55) / 0.45));
    }
    if (i) {
      const a = i * 2;
      index.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      map: texture,
      vertexColors: true,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.rotation.y = -angle;
  return { mesh, texture };
}
