/* Física de las tres letras: se mueven en un plano, giran sobre sí mismas, chocan
   entre ellas y contra los bordes de la pantalla. No hay gravedad. */
const LINEAR_DAMPING = 1;
const ANGULAR_DAMPING = 2.2;
const LETTER_BOUNCE = 0.32;
const WALL_BOUNCE = 0.38;
const FRICTION = 0.22;

/** Una letra: para chocar cuenta como un círculo. */
class Body {
  constructor(x, y, z, angle) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.spin = 0;
    this.radius = 0;
  }
  translation() {
    return { x: this.x, y: this.y, z: this.z };
  }
  setTranslation({ x, y, z }) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  rotation() {
    return { x: 0, y: 0, z: Math.sin(this.angle / 2), w: Math.cos(this.angle / 2) };
  }
  setRotation({ z, w }) {
    this.angle = 2 * Math.atan2(z, w);
  }
  linvel() {
    return { x: this.vx, y: this.vy };
  }
  setLinvel({ x, y }) {
    this.vx = x;
    this.vy = y;
  }
  angvel() {
    return { z: this.spin };
  }
  setAngvel({ z }) {
    this.spin = z;
  }
}

/** Separa dos letras que se tocan y reparte el golpe entre las dos. */
function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy) || 1e-6;
  const overlap = a.radius + b.radius - distance;
  if (overlap <= 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  a.x -= (nx * overlap) / 2;
  a.y -= (ny * overlap) / 2;
  b.x += (nx * overlap) / 2;
  b.y += (ny * overlap) / 2;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return;
  const hit = (-(1 + LETTER_BOUNCE) * closing) / 2;
  a.vx -= nx * hit;
  a.vy -= ny * hit;
  b.vx += nx * hit;
  b.vy += ny * hit;
  // El roce de costado las hace girar.
  const slide = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx;
  const reach = a.radius + b.radius;
  a.spin += (slide * FRICTION) / reach;
  b.spin += (slide * FRICTION) / reach;
}

export function createBodies() {
  const bodies = [];
  let walls = { left: -Infinity, right: Infinity, top: Infinity, bottom: -Infinity };
  return {
    add(x, y, z, angle) {
      const body = new Body(x, y, z, angle);
      bodies.push(body);
      return body;
    },
    setWalls(next) {
      walls = next;
    },
    step(dt) {
      for (const body of bodies) {
        const drag = 1 / (1 + LINEAR_DAMPING * dt);
        body.vx *= drag;
        body.vy *= drag;
        body.spin /= 1 + ANGULAR_DAMPING * dt;
        body.x += body.vx * dt;
        body.y += body.vy * dt;
        body.angle += body.spin * dt;
      }
      bodies.forEach((a, i) => bodies.slice(i + 1).forEach((b) => collide(a, b)));
      for (const body of bodies) {
        const x = Math.min(Math.max(body.x, walls.left + body.radius), walls.right - body.radius);
        const y = Math.min(Math.max(body.y, walls.bottom + body.radius), walls.top - body.radius);
        if (x !== body.x && (x - body.x) * body.vx < 0) body.vx *= -WALL_BOUNCE;
        if (y !== body.y && (y - body.y) * body.vy < 0) body.vy *= -WALL_BOUNCE;
        body.x = x;
        body.y = y;
      }
    },
  };
}
