import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { defaultConfig } from "@/lib/config/defaults";
import { createAct } from "./acts";
import { Kit, paletteFor } from "./kit";
import type { IslandMaterials } from "./materials";
import { buildModel } from "./models";

const plain = new THREE.MeshBasicMaterial();
const materials = { solid: plain, clear: plain, wood: plain, water: plain, update() {} } as unknown as IslandMaterials;

/** Dónde está cada pieza que se ve. */
const snapshot = (parts: Map<string, THREE.Object3D>) =>
  [...parts.values()].flatMap((part) =>
    part.visible ? [...part.position.toArray(), ...part.quaternion.toArray().map(Math.abs), ...part.scale.toArray()] : [],
  );
const isSame = (a: number[], b: number[]) => a.length === b.length && a.every((value, i) => Math.abs(value - b[i]) < 0.015);

const games = [...defaultConfig.games, { ...defaultConfig.games[0], id: "juego-nuevo" }];
for (const { id, category } of games) {
  test(`${id}: al tocarlo se mueve y vuelve a su lugar`, () => {
    const kit = new Kit(paletteFor("#ff7a00"));
    buildModel(kit, id, category);
    const model = new THREE.Group();
    const parts = kit.addTo(model, materials, { floor: true });
    const act = createAct(id, model, parts);
    const rest = snapshot(parts);
    let moved = false;
    for (let time = 0; time < act.seconds; time += 1 / 60) {
      act.pose(time);
      for (const part of parts.values()) {
        assert.ok([...part.position.toArray(), ...part.scale.toArray()].every(Number.isFinite));
      }
      moved ||= !isSame(snapshot(parts), rest);
    }
    assert.ok(moved);
    // El último cuadro ya es el reposo: no hay un salto al terminar.
    act.pose(act.seconds - 0.0001);
    assert.ok(isSame(snapshot(parts), rest));
    assert.ok(Math.abs(model.scale.y - 1) < 0.001);
  });
}
