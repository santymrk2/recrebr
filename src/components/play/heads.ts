import * as THREE from "three";
import { football } from "@/components/island/models";
import { TONES } from "@/lib/config/types";
import { beluHead, headsBody, headsLeg, ruloHead } from "./headsModels";
import { BALL, createHeadsRules, createRival, FIELD, HEAD, HEAD_Y, KICK_TIME, noControl } from "./headsRules";
import { cloud, fixedSteps, STEP, tree, turf, type CreateGame } from "./stage";

const PEOPLE = [
  { name: "Rulo", head: ruloHead, skin: "#d99e76", shorts: "#dfe0d8", shoe: TONES.orange },
  { name: "Belu", head: beluHead, skin: "#f1c3a3", shorts: "#23242b", shoe: TONES.blue },
];
const HIP = 0.3;
/** Fondo de la cancha, de adelante hacia atrás. */
const DEPTH = 1.5;
/** Alto de los botones del celular, en px: con la pantalla apaisada la cancha queda arriba de ellos. */
const PAD = 96;
/** Alto de la escena que siempre se ve. */
const VIEW_HEIGHT = 7.6;

export const createHeads: CreateGame = (stage, { onHud, onOver }) => {
  const { scene, camera, model, light } = stage;
  light(0, 0, 0, 10);
  const { half, goalHeight, goalDepth } = FIELD;

  model(TONES.green, (k) => {
    turf(k, 19, 7, 0, -0.6);
    k.box([half * 2 + 2.4, 0.06, DEPTH * 2], "#7fbf4d", [0, 0, 0], undefined, 0.02);
    for (const x of [-half, 0, half]) k.box([0.07, 0.02, DEPTH * 2 - 0.2], "#ffffff", [x, 0.03, 0], undefined, 0.008);
    // Baranda inflable del fondo.
    for (const [y, color] of [[0.28, TONES.yellow], [0.76, "#fff3e0"]] as const) {
      k.limb([-half - 0.9, y, -DEPTH - 0.2], [half + 0.9, y, -DEPTH - 0.2], 0.26, color);
    }
    for (let i = 0; i < 8; i++) tree(k, (i - 3.5) * 2.35, -3.1 - (i % 2) * 0.45, 1.1 + (i % 3) * 0.25);
  });
  for (const side of [-1, 1]) {
    model(TONES.orange, (k) => {
      const x = side * half;
      const back = side * (half + goalDepth);
      for (const z of [-1, 1]) {
        k.limb([x, 0.1, z], [x, goalHeight, z], 0.12, TONES.orange);
        k.limb([x, goalHeight, z], [back, goalHeight * 0.72, z], 0.06, TONES.orange);
        k.limb([back, 0.1, z], [back, goalHeight * 0.72, z], 0.06, TONES.orange);
      }
      k.limb([x, goalHeight, -1], [x, goalHeight, 1], 0.12, TONES.orange);
      // Red del fondo y del lado de atrás.
      for (let i = 0; i <= 8; i++) {
        const z = -1 + i / 4;
        k.limb([back, 0.05, z], [back, goalHeight * 0.72, z], 0.008, "#ffffff");
        k.limb([x, goalHeight, z], [back, goalHeight * 0.72, z], 0.008, "#ffffff");
        const y = (i / 8) * goalHeight * 0.72;
        k.limb([back, y, -1], [back, y, 1], 0.008, "#ffffff");
        k.limb([x, y, -1], [back, y, -1], 0.008, "#ffffff");
      }
    });
  }
  for (let i = 0; i < 5; i++) {
    model("#ffffff", (k) => cloud(k, i + 9)).position.set((i - 2) * 6, 5.4 + (i % 2) * 1.6, -13);
  }

  const people = PEOPLE.map(({ head, skin, shorts, shoe }) => {
    const group = new THREE.Group();
    scene.add(group);
    const top = model(TONES.orange, head, group);
    top.position.y = HEAD_Y;
    top.scale.setScalar(HEAD * 0.98);
    const body = model(TONES.orange, (k) => headsBody(k, shorts, skin), group);
    const legs = [-1, 1].map((side) => {
      const leg = model(TONES.orange, (k) => headsLeg(k, shorts, skin, shoe), group);
      leg.position.set(side * 0.12, HIP, 0);
      return leg;
    });
    return { group, top, body, legs };
  });
  const ball = model(TONES.green, (k) => football(k, BALL, [0, 0, 0]));

  let rules = createHeadsRules();
  let rival = createRival(1);
  let control = noControl();
  /** Quién ataca a la derecha (la persona) y quién a la izquierda (la computadora). */
  let cast: [number, number] = [0, 1];
  let playing = false;
  let time = 0;
  let shown = "";
  let viewWidth = 16;
  let viewX = 0;

  const advance = fixedSteps(() => rules.step(STEP, [control, rival(rules.state, STEP)]));

  return {
    start(choice) {
      cast = choice ? [1, 0] : [0, 1];
      rules = createHeadsRules();
      rival = createRival(1);
      control = noControl();
      shown = "";
      playing = true;
    },
    input(action, down) {
      if (action !== "down" && action !== "drop") control[action] = down;
    },
    update(dt) {
      time += dt;
      if (playing) advance(dt);
      const { state } = rules;

      state.players.forEach((player, i) => {
        const { group, top, body, legs } = people[cast[i]];
        group.position.set(player.x, player.y, 0);
        // De tres cuartos: miran al rival y se les ve la cara.
        group.rotation.y = player.side * 0.62;
        const pace = Math.min(1, Math.abs(player.vx) / 4);
        const stride = Math.sin(time * 16) * pace * 0.7;
        legs[0].rotation.x = stride;
        legs[1].rotation.x = -stride;
        const swing = player.kick / KICK_TIME;
        if (swing > 0) legs[1].rotation.x = -1.7 * Math.sin(swing * Math.PI);
        const scored = state.pause > 0 && state.ball.x * player.side > 0;
        const hop = scored ? Math.abs(Math.sin(time * 9)) * 0.35 : 0;
        group.position.y += hop;
        top.rotation.z = -player.vx * 0.025 * player.side;
        top.position.y = HEAD_Y + Math.sin(time * 3 + i * 2) * 0.015;
        body.rotation.y = stride * 0.2;
      });

      ball.position.set(state.ball.x, state.ball.y, 0);
      if (playing) ball.rotation.z -= (state.ball.vx * dt) / BALL;

      // En vertical no entra toda la cancha: la cámara sigue la jugada.
      const room = Math.max(0, half + goalDepth + 0.5 - viewWidth / 2);
      const focus = playing ? (state.ball.x + state.players[0].x) / 2 : 0;
      viewX += (THREE.MathUtils.clamp(focus, -room, room) - viewX) * Math.min(1, dt * 5);
      camera.position.x = viewX;

      if (!playing) return;
      const [left, right] = cast.map((index) => PEOPLE[index].name);
      const score = `${left} ${state.goals[0]} - ${state.goals[1]} ${right}`;
      const seconds = Math.ceil(state.time);
      if (shown !== `${score}${seconds}`) {
        shown = `${score}${seconds}`;
        onHud({ score, time: `${seconds} s` });
      }
      if (state.over) {
        playing = false;
        const [mine, theirs] = state.goals;
        onOver({ title: mine === theirs ? "Empate" : `Ganó ${mine > theirs ? left : right}`, score });
      }
    },
    resize(aspect, height) {
      camera.fov = 30;
      viewWidth = aspect > 1.25 ? 16.2 : THREE.MathUtils.clamp(aspect * 13, 8, 16.2);
      const covered = aspect > 1 && matchMedia("(pointer: coarse)").matches ? Math.min(PAD / height, 0.4) : 0;
      const viewHeight = VIEW_HEIGHT / (1 - covered);
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const distance = Math.max(viewWidth / (2 * tan * aspect), viewHeight / (2 * tan));
      viewWidth = distance * 2 * tan * aspect;
      camera.position.set(viewX, 3.1 + distance * 0.1, distance);
      // Con los botones en pantalla la cancha va un poco más arriba.
      const drop = aspect < 1 ? distance * 0.03 : (viewHeight - VIEW_HEIGHT) / 2;
      camera.rotation.set(-Math.atan((camera.position.y - 2.5 + drop) / distance), 0, 0);
    },
  };
};
