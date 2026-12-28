import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** La misma luz para la isla y para los juegos que se juegan. Devuelve el sol, sin ubicar. */
export function lightScene(renderer: THREE.WebGLRenderer, scene: THREE.Scene, parent: THREE.Object3D = scene) {
  renderer.shadowMap.enabled = true;
  // Conserva los colores de la marca y evita que lo claro se queme.
  renderer.toneMapping = THREE.NeutralToneMapping;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  // Casi todo es mate: con reflejos chicos alcanza, y se arman mucho más rápido.
  scene.environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 128 }).texture;
  scene.environmentIntensity = 0.42;
  room.dispose();
  pmrem.dispose();

  const sun = new THREE.DirectionalLight("#ffefd6", 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 4;
  parent.add(new THREE.HemisphereLight("#e6f2ff", "#dfb27c", 0.75), sun, sun.target);
  return sun;
}
