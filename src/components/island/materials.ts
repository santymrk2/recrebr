import * as THREE from "three";
import { seededRandom } from "./random";

/** Los acabados posibles de una pieza. El color lo pone cada vértice. */
export type Finish = "solid" | "clear" | "wood" | "water";

function canvasTexture(size: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Vetas suaves; repite sin costura en las dos direcciones. */
const woodGrain = () =>
  canvasTexture(256, (context) => {
    const random = seededRandom(11);
    context.fillStyle = "#fffaf2";
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) {
      const y = random() * 256;
      const sway = 2 + random() * 5;
      const phase = random() * Math.PI * 2;
      context.strokeStyle = `rgba(150, 95, 45, ${0.08 + random() * 0.2})`;
      context.lineWidth = 0.8 + random() * 2.4;
      for (const top of [y - 256, y, y + 256]) {
        context.beginPath();
        for (let x = 0; x <= 256; x += 8) context.lineTo(x, top + Math.sin((x / 256) * Math.PI * 2 + phase) * sway);
        context.stroke();
      }
    }
  });

/** Reflejos de luz en el agua: bordes entre celdas al azar, sin costura. */
const waterLight = () =>
  canvasTexture(192, (context) => {
    const random = seededRandom(5);
    const cells = Array.from({ length: 26 }, () => [random() * 192, random() * 192]);
    const image = context.createImageData(192, 192);
    const wrap = (distance: number) => Math.min(Math.abs(distance), 192 - Math.abs(distance));
    for (let y = 0; y < 192; y++) {
      for (let x = 0; x < 192; x++) {
        let first = Infinity;
        let second = Infinity;
        for (const cell of cells) {
          const distance = Math.hypot(wrap(cell[0] - x), wrap(cell[1] - y));
          if (distance < first) [first, second] = [distance, first];
          else if (distance < second) second = distance;
        }
        const glow = Math.max(0, 1 - (second - first) / 7) ** 1.6;
        image.data.set([190 + glow * 65, 226 + glow * 29, 238 + glow * 17, 255], (y * 192 + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  });

/** Lo que cada vértice sabe además del color: cuánto brilla (`matte`) y si está en un rincón (`crease`). */
function addSurface(material: THREE.MeshPhysicalMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float matte;\nattribute float crease;\nvarying vec2 vSurface;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurface = vec2(matte, crease);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSurface;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(0.44, 0.38, 0.46), smoothstep(0.08, 0.95, vSurface.y));",
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, vSurface.x);")
      .replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1.0 - vSurface.x) * (1.0 - vSurface.y);\n#endif",
      );
  };
}

/** Plástico transparente: se nota más en los bordes y donde le pega la luz. */
function addRim(material: THREE.MeshPhysicalMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
      float glint = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + rim * 1.4 + glint * 1.6));
      #include <opaque_fragment>`,
    );
  };
}

export function createMaterials() {
  const water = waterLight();
  const materials: Record<Finish, THREE.MeshPhysicalMaterial> = {
    solid: new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.2,
    }),
    clear: new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.06, transparent: true, depthWrite: false,
    }),
    wood: new THREE.MeshPhysicalMaterial({ vertexColors: true, map: woodGrain(), roughness: 0.62 }),
    water: new THREE.MeshPhysicalMaterial({ vertexColors: true, map: water, roughness: 0.12, clearcoat: 0.6 }),
  };
  for (const finish of ["solid", "wood", "water"] as const) addSurface(materials[finish]);
  addRim(materials.clear);
  return {
    ...materials,
    update(time: number) {
      water.offset.set(Math.sin(time * 0.22) * 0.09, time * 0.018);
    },
  };
}

export type IslandMaterials = ReturnType<typeof createMaterials>;
