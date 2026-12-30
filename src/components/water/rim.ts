const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

// Una película de agua pegada al borde: su ancho ondula, el color cambia con el espesor
// (como una burbuja) y el filo de adentro lleva un brillo.
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float scale, time, stir, base;

float inside(vec2 p) {
  float r = base * 2.2;
  vec2 q = abs(p - size * 0.5) - size * 0.5 + r;
  return r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}

void main() {
  vec2 p = gl_FragCoord.xy / scale;
  float d = inside(p);
  float wave =
    sin(dot(p, vec2(0.0140, 0.0170)) + time * 0.70) * 0.50 +
    sin(dot(p, vec2(-0.0310, 0.0260)) + time * 1.10) * 0.30 +
    sin(dot(p, vec2(0.0570, -0.0490)) - time * 1.60) * 0.20;
  float h = base * (1.0 + wave * (0.42 + 0.4 * stir));
  float t = clamp(d / h, 0.0, 1.0);

  float phase = dot(p, vec2(0.0021, -0.0027)) + t * 0.55 + wave * 0.22 + time * 0.035;
  // Celeste, violeta, rosa, naranja y amarillo.
  vec3 color = vec3(0.70, 0.62, 0.68) + vec3(0.42, 0.24, 0.40) * cos(6.2832 * (phase + vec3(0.0, 0.62, 0.42)));
  color = clamp(color, 0.0, 1.0);

  float film = (1.0 - smoothstep(0.0, 1.0, t)) * 0.40;
  float rim = exp(-pow((d - h * 0.86) / 1.5, 2.0));
  float shine = exp(-pow((d - h * 0.86 + 2.2) / 1.0, 2.0)) * (0.45 + 0.4 * wave);
  float alpha = clamp(film + rim * (0.34 + 0.2 * wave), 0.0, 1.0);
  vec4 water = vec4(color * alpha, alpha);
  gl_FragColor = water * (1.0 - shine) + vec4(shine);
}`;

const FRAME = 1000 / 30;

/**
 * Dibuja el agua en el borde del canvas y avisa cuánto avanzó en cada cuadro. Devuelve cómo
 * apagarla; sin WebGL no hace nada.
 */
export function startRim(canvas: HTMLCanvasElement, onMove: (clock: number) => void) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return () => {};

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const [size, scale, time, stir, base] = ["size", "scale", "time", "stir", "base"].map(uniform);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let last = 0;
  let clock = 0;
  let energy = 0;
  let scrolled = scrollY;
  let strip = 0;

  const draw = () => {
    gl.uniform1f(time, clock);
    gl.uniform1f(stir, energy);
    const { width, height } = canvas;
    // Solo los cuatro bordes: el centro de la pantalla no se calcula.
    for (const [x, y, w, h] of [
      [0, 0, width, strip],
      [0, height - strip, width, strip],
      [0, strip, strip, height - strip * 2],
      [width - strip, strip, strip, height - strip * 2],
    ]) {
      gl.scissor(x, y, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < FRAME - 2) return;
    const step = Math.min(now - last, 100) / 1000;
    last = now;
    // El scroll agita el agua y después se calma sola.
    const push = Math.min(Math.abs(scrollY - scrolled) / 90, 1);
    scrolled = scrollY;
    energy += (push - energy) * (push > energy ? 0.25 : 0.05);
    clock += step * (1 + energy * 1.5);
    draw();
    onMove(clock);
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (still.matches) draw();
    else frame = requestAnimationFrame(tick);
  };

  const resize = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2);
    const { clientWidth, clientHeight } = canvas;
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    const thickness = clientWidth < 760 ? 8 : 12;
    strip = Math.ceil(thickness * 2.4 * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, clientWidth, clientHeight);
    gl.uniform1f(scale, ratio);
    gl.uniform1f(base, thickness);
    draw();
  });

  gl.enable(gl.SCISSOR_TEST);
  resize.observe(canvas);
  still.addEventListener("change", run);
  run();

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    still.removeEventListener("change", run);
  };
}
