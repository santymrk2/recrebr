import { DISPERSION, PULL, bevelWidth } from "./bevel";

const VERTEX = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

// Para cada color: de dónde viene el punto a través del vidrio (igual que refraction.ts) y,
// de ahí, qué parte de la palabra girada cae en ese lugar.
const FRAGMENT = `
precision highp float;
uniform sampler2D word;
uniform vec2 size, tile, turn;
uniform float ratio, bevel, shift;
uniform vec3 ink, paper;

float letter(vec2 p, float side, float pull, float offset) {
  p.x += side * pull * (bevel * ${PULL.toFixed(2)} + offset);
  p -= size * 0.5;
  p = vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y);
  float v = p.y / tile.y + 0.5;
  if (v < 0.0 || v > 1.0) return 0.0;
  return texture2D(word, vec2(fract((p.x + shift) / tile.x), v)).a;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  float side = p.x < size.x * 0.5 ? 1.0 : -1.0;
  float steepness = clamp(1.0 - min(p.x, size.x - p.x) / bevel, 0.0, 1.0);
  float pull = 1.0 - sqrt(1.0 - steepness * steepness);
  vec3 cover = vec3(
    letter(p, side, pull, -${DISPERSION.toFixed(1)}),
    letter(p, side, pull, 0.0),
    letter(p, side, pull, ${DISPERSION.toFixed(1)}));
  float alpha = max(cover.r, max(cover.g, cover.b));
  gl_FragColor = vec4(mix(paper, ink, cover) - paper * (1.0 - alpha), alpha);
}`;

function rgb(color: string) {
  const [r, g, b] = color.match(/[\d.]+/g)!.map(Number);
  return [r / 255, g / 255, b / 255] as const;
}

/** La palabra y el espacio que le sigue, como una imagen que se repite. En px de pantalla. */
function drawWord(text: string, style: CSSStyleDeclaration, zoom: number) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const em = parseFloat(style.fontSize);
  const font = `${style.fontWeight} ${em}px ${style.fontFamily}`;
  const spacing = parseFloat(style.letterSpacing) || 0;
  ctx.font = font;
  const at = (i: number) => ctx.measureText(text.slice(0, i)).width + i * spacing;
  const width = at(text.length) + em * 0.42;
  const height = em * 1.6;
  canvas.width = Math.round(width * zoom);
  canvas.height = Math.round(height * zoom);
  ctx.scale(zoom, zoom);
  ctx.font = font;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText(text);
  // Letra por letra: Safari no tiene letterSpacing en el canvas.
  [...text].forEach((char, i) => ctx.fillText(char, at(i), (height + ascent - descent) / 2));
  return { canvas, width, height };
}

/**
 * La palabra que cruza la portada, dibujada a través del vidrio de los laterales. Es para los
 * navegadores donde refraction.ts no puede deformar la página (Safari, iPhone, Firefox).
 * Reemplaza a .background-marquee; sin WebGL la deja como está. Devuelve cómo sacarla.
 */
export function startHeroWord() {
  const pin = document.querySelector<HTMLElement>(".hero-pin");
  const type = document.querySelector<HTMLElement>(".background-type");
  const marquee = document.querySelector<HTMLElement>(".background-marquee");
  if (!pin || !type || !marquee) return () => {};

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;pointer-events:none";
  const gl = canvas.getContext("webgl", { depth: false, antialias: false });
  if (!gl) return () => {};
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const shift = uniform("shift");

  const text = marquee.querySelector("span")!.textContent!;
  const words = marquee.querySelectorAll("span").length / 2;
  const style = getComputedStyle(type);
  let tile = 0;
  let frame = 0;

  const draw = () => {
    // La misma vuelta que la animación de CSS: media cinta cada 90 segundos.
    gl.uniform1f(shift, ((performance.now() / 90000) % 1) * words * tile);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = () => {
    frame = requestAnimationFrame(tick);
    draw();
  };

  const layout = () => {
    const { clientWidth, clientHeight } = pin;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(clientWidth * ratio);
    canvas.height = Math.round(clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const word = drawWord(text, style, ratio);
    tile = word.width;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, word.canvas);
    // El giro y el tamaño de .background-type, al revés: de la pantalla a la palabra.
    const { a, b } = new DOMMatrix(style.transform);
    const scale = a * a + b * b;
    gl.uniform2f(uniform("turn"), a / scale, b / scale);
    gl.uniform2f(uniform("size"), clientWidth, clientHeight);
    gl.uniform2f(uniform("tile"), word.width, word.height);
    gl.uniform1f(uniform("ratio"), ratio);
    gl.uniform1f(uniform("bevel"), bevelWidth(clientWidth));
    gl.uniform3f(uniform("ink"), ...rgb(style.color));
    gl.uniform3f(uniform("paper"), ...rgb(getComputedStyle(document.body).backgroundColor));
    draw();
  };

  const resize = new ResizeObserver(layout);
  // Fuera de la portada no se dibuja.
  const visible = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) tick();
  });
  let stopped = false;
  document.fonts.ready.then(() => {
    if (stopped) return;
    type.after(canvas);
    marquee.style.visibility = "hidden";
    resize.observe(pin);
    visible.observe(pin);
  });

  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    visible.disconnect();
    canvas.remove();
    marquee.style.visibility = "";
  };
}
