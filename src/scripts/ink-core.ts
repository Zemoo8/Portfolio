// Living ink: a small fluid simulation (Stam's "stable fluids", solved on the GPU) in which the
// visitor's pointer is the brush. Ink is laid where the pointer passes, is carried by the current
// the movement stirs up, curls, thins and soaks away within a few seconds. Drawn as a wash on
// paper: opacity follows the density of ink, and ink gathers into a darker line at the edge of a
// wash, as it does when a real one dries. On the night panels of the page the same brush leaves gold.
//
// The same fluid has a second look, 'gilt', for the silk the home page opens on (gilt.ts): there the
// ink already lies over everything, a gilded picture under it. What is laid is not ink but its
// absence — the hand pushes the ink aside, the gold shows, and the ink closes over it again.
// Free of the DOM: it runs inside a worker (ink.worker.ts) on a canvas handed over by the page.

const VERT = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
`;

const NIGHTS = 6; // night panels in view at once, at most
const QUIETS = 4; // boxes of words on the silk
// (a hash that does not repeat itself on whole numbers: D. Hoskins, "Hash without sine")
const HASH = `float hash(vec2 p){ vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
const NOISE = `${HASH}
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }`;

// velocity is kept in grid cells per second; uTexel is one cell of the velocity grid
const FRAG = {
  // carry a field along the current (and along with the page, when it scrolls: uShift)
  advect: `uniform sampler2D uVel; uniform sampler2D uSrc; uniform vec2 uTexel; uniform vec2 uShift; uniform vec2 uVelShift; uniform float uDt; uniform float uKeep;
void main(){
  vec2 c = vUv + uShift - uDt * texture(uVel, vUv + uVelShift).xy * uTexel;
  vec2 inside = step(vec2(0.0), c) * step(c, vec2(1.0)); // nothing flows in from beyond the paper
  o = uKeep * texture(uSrc, c) * inside.x * inside.y;
}`,
  divergence: `uniform sampler2D uVel; uniform vec2 uTexel;
void main(){
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x, R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).y, T = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`,
  curl: `uniform sampler2D uVel; uniform vec2 uTexel;
void main(){
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y, R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).x, T = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`,
  // vorticity confinement: gives back the small curls the coarse grid would smooth away
  vorticity: `uniform sampler2D uVel; uniform sampler2D uCurl; uniform vec2 uTexel; uniform float uCurlK; uniform float uDt;
void main(){
  float L = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).r, R = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).r;
  float B = texture(uCurl, vUv - vec2(0.0, uTexel.y)).r, T = texture(uCurl, vUv + vec2(0.0, uTexel.y)).r;
  float C = texture(uCurl, vUv).r;
  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + 0.0001;
  f *= uCurlK * C;
  f.y *= -1.0;
  o = vec4(clamp(texture(uVel, vUv).xy + f * uDt, -1000.0, 1000.0), 0.0, 1.0);
}`,
  fade: `uniform sampler2D uSrc; uniform float uKeep;
void main(){ o = uKeep * texture(uSrc, vUv); }`,
  pressure: `uniform sampler2D uPre; uniform sampler2D uDiv; uniform vec2 uTexel;
void main(){
  float L = texture(uPre, vUv - vec2(uTexel.x, 0.0)).r, R = texture(uPre, vUv + vec2(uTexel.x, 0.0)).r;
  float B = texture(uPre, vUv - vec2(0.0, uTexel.y)).r, T = texture(uPre, vUv + vec2(0.0, uTexel.y)).r;
  o = vec4((L + R + B + T - texture(uDiv, vUv).r) * 0.25, 0.0, 0.0, 1.0);
}`,
  project: `uniform sampler2D uPre; uniform sampler2D uVel; uniform vec2 uTexel;
void main(){
  float L = texture(uPre, vUv - vec2(uTexel.x, 0.0)).r, R = texture(uPre, vUv + vec2(uTexel.x, 0.0)).r;
  float B = texture(uPre, vUv - vec2(0.0, uTexel.y)).r, T = texture(uPre, vUv + vec2(0.0, uTexel.y)).r;
  o = vec4(texture(uVel, vUv).xy - vec2(R - L, T - B), 0.0, 1.0);
}`,
  // a soft round touch of the brush: adds uValue around uPoint (up to uMost)
  splat: `uniform sampler2D uSrc; uniform vec2 uPoint; uniform vec3 uValue; uniform float uRadius; uniform float uAspect; uniform float uMost;
void main(){
  vec2 d = vUv - uPoint; d.x *= uAspect;
  vec3 was = texture(uSrc, vUv).xyz;
  o = vec4(min(was + uValue * exp(-dot(d, d) / uRadius), max(was, vec3(uMost))), 1.0);
}`,
  // ink in the shape of a picture the page sends (lettering): added wherever the picture is opaque
  stamp: `uniform sampler2D uSrc; uniform sampler2D uStamp; uniform vec3 uValue;
void main(){ o = vec4(texture(uSrc, vUv).xyz + uValue * texture(uStamp, vec2(vUv.x, 1.0 - vUv.y)).a, 1.0); }`,
  // ink on paper, gold on the night panels (uNight: their boxes, 0…1): transparent where there is none
  show: `uniform sampler2D uDye; uniform vec2 uTexel; uniform vec4 uNight[${NIGHTS}]; uniform vec2 uSoft;
${HASH}
void main(){
  float d = max(texture(uDye, vUv).r - 0.012, 0.0);
  float gx = texture(uDye, vUv + vec2(uTexel.x, 0.0)).r - texture(uDye, vUv - vec2(uTexel.x, 0.0)).r;
  float gy = texture(uDye, vUv + vec2(0.0, uTexel.y)).r - texture(uDye, vUv - vec2(0.0, uTexel.y)).r;
  float a = 1.0 - exp(-d * 2.6);
  a += a * min(length(vec2(gx, gy)) * 3.2, 0.5);           // the tide line of a wash
  a *= 0.93 + 0.14 * hash(floor(gl_FragCoord.xy * 0.75)); // the tooth of the paper
  a = clamp(a, 0.0, 0.9);
  float night = 0.0;
  for (int i = 0; i < ${NIGHTS}; i++) {
    vec4 b = uNight[i];
    vec2 q = smoothstep(b.xy - uSoft, b.xy + uSoft, vUv) * (1.0 - smoothstep(b.zw - uSoft, b.zw + uSoft, vUv));
    night = max(night, q.x * q.y);
  }
  // light added, not a colour laid over: whatever is written on the silk stays as bright as it was
  vec4 ink = vec4(vec3(0.105, 0.098, 0.090) * a, a);
  vec4 gold = vec4(vec3(0.80, 0.62, 0.30) * a * a * 0.55, 0.0);
  o = mix(ink, gold, night);
}`,

  // ---- the second look ---------------------------------------------------------------------------
  // the ink draws back from a point as far as uReach, in tongues (while the hand presses)
  flood: `uniform sampler2D uSrc; uniform vec2 uPoint; uniform float uReach; uniform float uAspect;
${NOISE}
void main(){
  vec2 q = vUv * vec2(uAspect, 1.0);
  float n = noise(q * 3.4 + 5.0) * 0.6 + noise(q * 8.1) * 0.4;
  float far = length(q - uPoint * vec2(uAspect, 1.0)) * (0.62 + 0.76 * n);
  o = vec4(max(texture(uSrc, vUv).x, 1.12 * smoothstep(uReach, uReach - 0.2, far)), 0.0, 0.0, 1.0);
}`,
  // and comes back, from the far side first (when the hand lets go)
  drain: `uniform sampler2D uSrc; uniform vec2 uPoint; uniform float uDt; uniform float uAspect;
${NOISE}
void main(){
  vec2 q = vUv * vec2(uAspect, 1.0);
  float n = noise(q * 2.7 + 11.0) * 0.65 + noise(q * 7.3) * 0.35;
  float far = length(q - uPoint * vec2(uAspect, 1.0));
  o = texture(uSrc, vUv) * exp(-uDt * (0.15 + far * 1.5 * (0.35 + 1.3 * n)));
}`,
  // black ink over a gilded picture: uDye says how far the ink has been pushed aside
  gilt: `uniform sampler2D uDye; uniform sampler2D uPic; uniform vec2 uTexel; uniform vec2 uSize; uniform float uK;
uniform float uPicH; uniform vec2 uSpan; uniform float uFlip; uniform vec2 uLight; uniform float uLit; uniform vec3 uMoon; uniform vec4 uQuiet[${QUIETS}]; uniform float uTime;
${NOISE}
void main(){
  float d = texture(uDye, vUv).r;
  if (d < 0.06) { o = vec4(0.0); return; }
  float aspect = uSize.x / uSize.y;
  vec2 css = gl_FragCoord.xy / uK;

  // where the ink gives way: a line that wanders a little, and how steep the ink stands there
  float lip = 0.13 + 0.11 * (noise(css * 0.017) * 0.65 + noise(css * 0.052) * 0.35);
  float open = smoothstep(lip, lip + 0.08, d);
  vec2 g = vec2(texture(uDye, vUv + vec2(uTexel.x, 0.0)).r - texture(uDye, vUv - vec2(uTexel.x, 0.0)).r, texture(uDye, vUv + vec2(0.0, uTexel.y)).r - texture(uDye, vUv - vec2(0.0, uTexel.y)).r);
  float steep = length(g) / (2.0 * uTexel.x * uSize.x / uK); // per CSS pixel
  float firm = smoothstep(0.0016, 0.0062, steep);            // (an opening that is closing has no edge left)
  float heap = smoothstep(lip - 0.06, lip, d) * (1.0 - open) * firm; // pushed aside, the ink stands up along the edge
  float seam = (d - lip - 0.022) / max(steep, 0.0012);       // CSS pixels from the line itself

  // the picture stands on the lower edge of the silk and covers it: as wide as the silk, or as high
  float up = vUv.y / (aspect * uPicH * uSpan.x);
  vec2 uv = vec2((mix(vUv.x, 1.0 - vUv.x, uFlip) - 0.5) / uSpan.x + uSpan.y, 1.0 - up);
  vec2 e = vec2(1.0, 1.0 / uPicH) / 1500.0;
  float gold = texture(uPic, uv).r;
  vec2 relief = vec2(texture(uPic, uv + vec2(e.x, 0.0)).r - texture(uPic, uv - vec2(e.x, 0.0)).r, texture(uPic, uv - vec2(0.0, e.y)).r - texture(uPic, uv + vec2(0.0, e.y)).r);
  relief.x *= 1.0 - 2.0 * uFlip;

  // the gate is the moon of this night: a glow round it, and three broken rings of light beyond the
  // brushed circle that frames it
  vec2 m = (vUv - uMoon.xy) * vec2(aspect, 1.0);
  float r = length(m) / uMoon.z, turn = atan(m.y, m.x);
  float sky = smoothstep(0.30, 0.46, up) * (1.0 - smoothstep(0.2, 0.55, gold)) * step(1.0, r);
  float glow = 0.46 * exp(-(r - 1.0) * 2.7);
  float line = uMoon.z * uSize.y / uK; // the moon's radius in CSS pixels
  float rings = 0.0;
  rings += 0.80 * exp(-pow((r - 1.27) * line / 1.0, 2.0)) * smoothstep(0.30, 0.62, noise(vec2(turn * 2.2 + 3.0, 1.0)));
  rings += 0.60 * exp(-pow((r - 1.43) * line / 0.9, 2.0)) * smoothstep(0.38, 0.66, noise(vec2(turn * 2.9 + 9.0, 4.0)));
  rings += 0.45 * exp(-pow((r - 1.64) * line / 0.8, 2.0)) * smoothstep(0.42, 0.68, noise(vec2(turn * 3.7 + 1.0, 8.0)));
  gold = min(1.0, gold + (glow + rings) * sky);

  // powder: where there is little gold it lies in separate grains, and some is sprinkled everywhere,
  // in drifts (nashiji, the ground of gold flakes under clear lacquer). A grain is a pixel: any other
  // size would beat against the screen's own grid
  vec2 cell = floor(gl_FragCoord.xy);
  float seed = hash(cell);
  float grain = smoothstep(seed * 0.9, seed * 0.9 + 0.14, gold);
  float laid = gold * (0.42 + 0.74 * grain);
  float drift = noise(css * 0.011 + 40.0) * 0.6 + noise(css * 0.034) * 0.4;
  float strewn = step(0.955 - 0.075 * smoothstep(0.35, 0.8, drift), hash(cell + 7.7)) * (0.35 + 0.65 * hash(cell + 2.3));
  laid = max(laid, strewn * 0.46);

  // the light is in the visitor's hand
  vec2 to = (uLight - vUv) * vec2(aspect, 1.0);
  float near = exp(-dot(to, to) * 6.5) * uLit;
  float facing = dot(normalize(vec3(-relief * 2.6, 0.55)), normalize(vec3(to, 0.34)));
  float lum = min(laid * (0.70 + near * (0.40 + 0.60 * facing)), 0.94);
  // and a few flakes catch it as it passes
  float flake = step(0.93, hash(cell + 3.1)) * pow(0.5 + 0.5 * cos(6.2832 * (hash(cell + 19.7) + uLight.x * 2.6 + uLight.y * 1.9 + uTime * 0.06)), 14.0);
  flake *= (0.3 + 0.7 * smoothstep(0.05, 0.4, gold)) * (0.2 + 0.9 * near);

  // quieter behind whatever is written on the silk
  float hush = 0.0;
  for (int i = 0; i < ${QUIETS}; i++) {
    vec4 b = uQuiet[i];
    vec2 soft = vec2(0.055 / aspect, 0.055);
    vec2 q = smoothstep(b.xy - soft, b.xy, vUv) * (1.0 - smoothstep(b.zw, b.zw + soft, vUv));
    hush = max(hush, q.x * q.y);
  }
  lum = min(lum * (1.0 - 0.68 * hush), mix(2.0, 0.22, hush)); // (never brighter than old bronze there: small words stay legible)
  flake *= 1.0 - 0.9 * hush;

  // (the ground is the silk's own tone at the edge of an opening, and goes down into black)
  vec3 c = mix(vec3(0.078, 0.069, 0.056), vec3(0.047, 0.039, 0.028), smoothstep(0.2, 0.9, d));
  c = mix(c, vec3(0.33, 0.215, 0.080), smoothstep(0.0, 0.30, lum));
  c = mix(c, vec3(0.80, 0.590, 0.255), smoothstep(0.24, 0.66, lum));
  c = mix(c, vec3(1.00, 0.925, 0.700), smoothstep(0.66, 1.05, lum));
  c += flake * vec3(1.0, 0.90, 0.64);
  c *= 0.60 + 0.40 * smoothstep(lip, lip + 0.30, d); // it lies deeper than the ink: in its shadow at the edge

  // the edge itself is a seam of gold, as on a mended bowl; it glows where the hand is
  float rim = exp(-pow(seam / (0.75 + 0.5 * noise(css * 0.03 + 9.0)), 2.0)) * firm * (0.34 + 0.75 * near) * (1.0 - 0.6 * hush);
  vec3 molten = mix(vec3(0.62, 0.43, 0.17), vec3(1.0, 0.90, 0.63), near) * rim;
  vec3 col = c * open * (1.0 - rim) + vec3(0.030, 0.027, 0.022) * heap * 0.55 + molten;
  o = vec4(col, clamp(max(open, heap * 0.55) + rim, 0.0, 1.0));
}`,
};
type Name = keyof typeof FRAG;
const FLUID: Name[] = ['advect', 'divergence', 'curl', 'vorticity', 'fade', 'pressure', 'project', 'splat', 'stamp'];

/** How each look behaves. dye: the size of the ink's picture beside the canvas. */
export type Look = 'page' | 'gilt';
const LOOKS = {
  page: { programs: [...FLUID, 'show'] as Name[], dye: 1, curl: 16, calm: 1.7, fade: 0.62, rest: 5200, most: 1000, wide: 0.00052, thin: 0.00018, ink: 1, push: 1 },
  // (the edge of the opening is drawn sharp from a small picture: half the size is plenty)
  gilt: { programs: [...FLUID, 'flood', 'drain', 'gilt'] as Name[], dye: 0.42, curl: 7, calm: 1.5, fade: 0.46, rest: 6200, most: 1.25, wide: 0.0088, thin: 0.0064, ink: 2.4, push: 0.45 },
};

type Tick = (f: (now: number) => void) => number;
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Pair = { read: Target; write: Target; swap(): void };
type Program = { use(): void; u: Record<string, WebGLUniformLocation | null> };

/** What the page tells the ink. Positions are 0…1 across the view, y measured from the bottom. */
export type InkEvent =
  | { move: { x: number; y: number; dx: number; dy: number; dt: number } }
  | { splash: { x: number; y: number } }
  // a stroke painted by no one, along a curve through the points
  | { stroke: { path: [number, number][]; ms: number; weight?: number } }
  // lettering, as a picture the size of the view: it turns to ink and lifts off the page
  | { stamp: { picture: ImageBitmap; ink: number; lift: number; x0: number; y0: number; x1: number; y1: number } }
  | { scroll: number } // how far the page moved up, as a fraction of the view's height
  | { night: number[] } // the page's night panels in view: x0, y0, x1, y1 of each
  | { size: { w: number; h: number; k?: number } } // (k: canvas pixels to a CSS pixel)
  | { run: boolean }
  // ---- the gilded look
  | { gilt: { picture: ImageBitmap; flip: boolean } }
  // where the moon gate and the words are; the picture's width in silks, and which part of it is in the middle
  | { place: { moon: [number, number, number]; quiet: number[]; wide: number; focus: number } }
  | { hold: { x: number; y: number; ms?: number } | null }; // press: the ink draws back from everything; let go: it returns

export type Ink = { tell(e: InkEvent): void };

const SIM = 128; // cells across the shorter side of the view
const PRESSURE_STEPS = 14;
// (per second, for each look: the current settles quickly (calm), the ink lingers longer (fade) — a
// stroke on the page is gone in about four seconds)
// (rest: ms without a touch before the simulation sleeps)
const EASE = 0.6; // how much smaller a slow graphics card draws
const HOLD_MS = 1700; // how long the ink takes to draw back from the whole picture

export async function createInk(canvas: OffscreenCanvas, tick: Tick, cancel: (id: number) => void, onRest: () => void, look: Look = 'page'): Promise<Ink | null> {
  const way = LOOKS[look];
  const gilt = look === 'gilt';
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }) as WebGL2RenderingContext | null;
  // half-float targets that can be drawn to: without them there is no simulation, and no ink
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;

  const shader = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vert = shader(gl.VERTEX_SHADER, VERT);
  const programs = {} as Record<Name, Program>;
  for (const name of way.programs) {
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, HEAD + FRAG[name]));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    // one at a time, a moment apart: the graphics process is never held for long
    // (timers, not animation frames: a canvas that is not shown yet gets none)
    if (parallel) while (!gl.isContextLost() && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const u: Program['u'] = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(prog, i)!.name; u[name] = gl.getUniformLocation(prog, name); }
    programs[name] = { use: () => gl.useProgram(prog), u };
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);

  const target = (w: number, h: number, internal: number, format: number, filter: number): Target => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const pair = (w: number, h: number, internal: number, format: number, filter: number): Pair => {
    const p = { read: target(w, h, internal, format, filter), write: target(w, h, internal, format, filter), swap() { const t = p.read; p.read = p.write; p.write = t; } };
    return p;
  };
  // two-channel and one-channel half floats where the driver draws to them, four-channel otherwise
  const drawable = (internal: number, format: number) => {
    const t = target(4, 4, internal, format, gl.NEAREST);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo);
    return ok;
  };
  const two: [number, number] = drawable(gl.RG16F, gl.RG) ? [gl.RG16F, gl.RG] : [gl.RGBA16F, gl.RGBA];
  const one: [number, number] = drawable(gl.R16F, gl.RED) ? [gl.R16F, gl.RED] : [gl.RGBA16F, gl.RGBA];
  if (!drawable(gl.RGBA16F, gl.RGBA)) return null;

  let velocity!: Pair, dye!: Pair, pressure!: Pair, divergence!: Target, curl!: Target;
  let aspect = 1;
  const drop = (t?: Target) => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } };
  /** (Re)builds the fields for a canvas of this size. What ink there is stays, stretched to fit. */
  const allocate = (w: number, h: number) => {
    const old = dye;
    for (const p of [velocity, pressure]) { drop(p?.read); drop(p?.write); }
    drop(divergence); drop(curl);
    canvas.width = w; canvas.height = h;
    aspect = w / h;
    const k = SIM / Math.min(w, h);
    const sw = Math.max(16, Math.round(w * k)), sh = Math.max(16, Math.round(h * k));
    velocity = pair(sw, sh, two[0], two[1], gl.LINEAR);
    pressure = pair(sw, sh, one[0], one[1], gl.NEAREST);
    divergence = target(sw, sh, one[0], one[1], gl.NEAREST);
    curl = target(sw, sh, one[0], one[1], gl.NEAREST);
    dye = pair(Math.max(2, Math.round(w * way.dye)), Math.max(2, Math.round(h * way.dye)), one[0], one[1], gl.LINEAR); // the ink itself is as fine as the picture (or near it)
    if (!old) return;
    programs.fade.use();
    gl.uniform1f(programs.fade.u.uKeep, 1); gl.uniform1i(programs.fade.u.uSrc, bind(0, old.read)); into(dye.read);
    drop(old.read); drop(old.write);
  };

  const bind = (unit: number, t: Target) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); return unit; };
  const into = (t: Target | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const splat = (field: Pair, x: number, y: number, value: [number, number, number], radius: number) => {
    const { use, u } = programs.splat;
    use();
    gl.uniform1i(u.uSrc, bind(0, field.read));
    gl.uniform2f(u.uPoint, x, y);
    gl.uniform3f(u.uValue, value[0], value[1], value[2]);
    gl.uniform1f(u.uRadius, radius);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform1f(u.uMost, field === dye ? way.most : 1e4);
    into(field.write);
    field.swap();
  };

  let shift = 0; // scrolling still to be applied, as a fraction of the height
  const step = (dt: number) => {
    const texel: [number, number] = [1 / velocity.read.w, 1 / velocity.read.h];
    let p = programs.curl; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform1i(p.u.uVel, bind(0, velocity.read)); into(curl);

    p = programs.vorticity; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform1i(p.u.uVel, bind(0, velocity.read)); gl.uniform1i(p.u.uCurl, bind(1, curl));
    gl.uniform1f(p.u.uCurlK, way.curl); gl.uniform1f(p.u.uDt, dt); into(velocity.write); velocity.swap();

    p = programs.divergence; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform1i(p.u.uVel, bind(0, velocity.read)); into(divergence);

    p = programs.fade; p.use();
    gl.uniform1i(p.u.uSrc, bind(0, pressure.read)); gl.uniform1f(p.u.uKeep, 0.8); into(pressure.write); pressure.swap();

    p = programs.pressure; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform1i(p.u.uDiv, bind(1, divergence));
    for (let i = 0; i < PRESSURE_STEPS; i++) { gl.uniform1i(p.u.uPre, bind(0, pressure.read)); into(pressure.write); pressure.swap(); }

    p = programs.project; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform1i(p.u.uPre, bind(0, pressure.read)); gl.uniform1i(p.u.uVel, bind(1, velocity.read));
    into(velocity.write); velocity.swap();

    p = programs.advect; p.use();
    gl.uniform2f(p.u.uTexel, ...texel); gl.uniform2f(p.u.uShift, 0, -shift); gl.uniform1f(p.u.uDt, dt);
    // the current carries itself (read where it was before the page moved)…
    gl.uniform2f(p.u.uVelShift, 0, -shift);
    gl.uniform1i(p.u.uVel, bind(0, velocity.read)); gl.uniform1i(p.u.uSrc, bind(0, velocity.read));
    gl.uniform1f(p.u.uKeep, 1 / (1 + way.calm * dt)); into(velocity.write); velocity.swap();
    // …then the ink
    gl.uniform2f(p.u.uVelShift, 0, 0);
    gl.uniform1i(p.u.uVel, bind(0, velocity.read)); gl.uniform1i(p.u.uSrc, bind(1, dye.read));
    gl.uniform1f(p.u.uKeep, 1 / (1 + way.fade * dt)); into(dye.write); dye.swap();
    shift = 0;
  };
  const night = new Float32Array(NIGHTS * 4).fill(-1);
  let picture: WebGLTexture | null = null; // the gilded picture, its height over its width, mirrored or not
  let tall = 1, flip = false, scale = 1;
  let moon: [number, number, number] = [2, 2, 0.1], span: [number, number] = [1, 0.5];
  const quiet = new Float32Array(QUIETS * 4).fill(-1);
  const light = { x: 0.5, y: 0.5, on: 0, tx: 0.5, ty: 0.5, want: 0 };
  const show = () => {
    const { use, u } = programs[gilt ? 'gilt' : 'show'];
    use();
    gl.uniform1i(u.uDye, bind(0, dye.read));
    gl.uniform2f(u.uTexel, 1 / dye.read.w, 1 / dye.read.h);
    if (gilt) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(u.uPic, 1);
      gl.uniform2f(u.uSize, canvas.width, canvas.height); gl.uniform1f(u.uK, scale);
      gl.uniform1f(u.uPicH, tall); gl.uniform1f(u.uFlip, flip ? 1 : 0);
      gl.uniform2f(u.uLight, light.x, light.y); gl.uniform1f(u.uLit, light.on);
      gl.uniform3f(u.uMoon, ...moon); gl.uniform4fv(u['uQuiet[0]'], quiet); gl.uniform2f(u.uSpan, ...span);
      gl.uniform1f(u.uTime, (performance.now() / 1000) % 1000);
    } else {
      gl.uniform4fv(u['uNight[0]'], night);
      gl.uniform2f(u.uSoft, 3 / canvas.width, 3 / canvas.height);
    }
    into(null);
  };
  const wipe = () => {
    for (const t of [velocity.read, velocity.write, dye.read, dye.write, pressure.read, pressure.write]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
  };

  // --- the brush ---------------------------------------------------------------------------------
  /** One touch of the brush moving by (dx, dy) of the view in dt seconds, ending at (x, y). */
  const touch = (x: number, y: number, dx: number, dy: number, dt: number, weight = 1) => {
    const far = Math.hypot(dx * aspect, dy); // in view heights
    const speed = far / Math.max(dt, 0.004); // view heights per second
    // a slow brush is wet and wide, a fast one dry and thin
    const dry = Math.min(1, speed / 2.6);
    const radius = way.wide - (way.wide - way.thin) * dry;
    const spacing = Math.sqrt(radius) * 0.55;
    const steps = Math.min(10, Math.max(1, Math.ceil(far / spacing)));
    // ink and push in proportion to the ground covered, so a slow hand neither floods the paper
    // nor whips the current up; the current follows the hand (cells per second)
    const share = Math.min(1, far / steps / spacing);
    const push = Math.min(1, far / steps / (Math.sqrt(radius * 2.2) * 0.9)) * 0.3 * way.push;
    const vx = Math.max(-900, Math.min(900, (dx / Math.max(dt, 0.004)) * velocity.read.w * push));
    const vy = Math.max(-900, Math.min(900, (dy / Math.max(dt, 0.004)) * velocity.read.h * push));
    const ink = (0.075 + 0.07 * (1 - dry)) * share * weight * way.ink;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const px = x - dx * (1 - f), py = y - dy * (1 - f);
      splat(velocity, px, py, [vx, vy, 0], radius * 2.2);
      splat(dye, px, py, [ink, 0, 0], radius);
    }
  };
  /** A drop falling on the paper: ink, and a ring of current running outward from it. */
  const splash = (x: number, y: number) => {
    splat(dye, x, y, [0.8, 0, 0], gilt ? 0.006 : 0.0015);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r = 0.026;
      splat(velocity, x + (Math.cos(a) * r) / aspect, y + Math.sin(a) * r, [Math.cos(a) * 300, Math.sin(a) * 300, 0], 0.0008);
      if (i % 2 === 0) splat(dye, x + (Math.cos(a) * r * 1.5) / aspect, y + Math.sin(a) * r * 1.5, [0.2, 0, 0], 0.0002);
    }
  };

  /** Lettering turns to ink where it stands, rises a little, and a few stray airs pull it into wisps. */
  const stamp = (e: Extract<InkEvent, { stamp: unknown }>['stamp']) => {
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e.picture);
    e.picture.close();
    const { use, u } = programs.stamp;
    for (const [field, value] of [[dye, [e.ink, 0, 0]], [velocity, [0, e.lift, 0]]] as [Pair, [number, number, number]][]) {
      use();
      gl.uniform1i(u.uSrc, bind(0, field.read));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uStamp, 1);
      gl.uniform3f(u.uValue, value[0], value[1], value[2]);
      into(field.write);
      field.swap();
    }
    gl.deleteTexture(tex);
    const w = e.x1 - e.x0, h = e.y1 - e.y0;
    // stray airs across the words pull the cloud apart into wisps
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, force = 45 + Math.random() * 70;
      splat(velocity, e.x0 + Math.random() * w, e.y0 + Math.random() * h, [Math.cos(a) * force, Math.abs(Math.sin(a)) * force * 0.8, 0], 0.0011);
    }
  };

  /** Where a stroke is at e (0…1): on a curve through its points. */
  const along = (path: [number, number][], e: number): [number, number] => {
    const n = path.length - 1, i = Math.min(n - 1, Math.floor(e * n)), t = e * n - i;
    const p = [path[Math.max(0, i - 1)], path[i], path[i + 1], path[Math.min(n, i + 2)]];
    const on = (k: 0 | 1) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t);
    return [on(0), on(1)];
  };
  let stroke: { path: [number, number][]; ms: number; weight: number; t0: number; at: number } | null = null;
  let press: { x: number; y: number; ms: number; t0: number; let: number } | null = null; // (let: when the hand let go)
  let last = 0;
  let touched = 0;
  let running = false;
  let allowed = true;
  let raf = 0;
  // a graphics card that cannot keep up is given fewer pixels to fill, once: the current and the
  // ink are textures of their own and go on undisturbed
  let slow = 0, eased = false;
  const watch = (gap: number) => {
    slow = gap > 30 && gap < 400 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 24 || eased) return;
    eased = true;
    canvas.width = Math.round(canvas.width * EASE); canvas.height = Math.round(canvas.height * EASE); scale *= EASE;
  };
  const frame = (now: number) => {
    if (!running) return;
    raf = tick(frame);
    if (gilt) watch(now - last);
    const dt = Math.min(Math.max((now - last) / 1000, 0.001), 1 / 30);
    last = now;
    if (stroke) {
      // a stroke painted by no one: ink that lifts off the line as it is laid, like breath in cold air
      const f = Math.min(1, (now - stroke.t0) / stroke.ms);
      const e = f * f * (3 - 2 * f);
      if (e > stroke.at) {
        const [xa, ya] = along(stroke.path, stroke.at), [xb, yb] = along(stroke.path, e);
        touch(xb, yb, xb - xa, yb - ya, dt * 3, stroke.weight);
        if (gilt) { light.tx = xb; light.ty = yb; light.want = 1; }
        else splat(velocity, xb, yb, [0, 7, 0], 0.0012);
        stroke.at = e;
      }
      touched = now;
      if (f >= 1) stroke = null;
    }
    if (press) {
      const p = programs[press.let ? 'drain' : 'flood']; p.use();
      gl.uniform1i(p.u.uSrc, bind(0, dye.read)); gl.uniform2f(p.u.uPoint, press.x, press.y); gl.uniform1f(p.u.uAspect, aspect);
      if (press.let) {
        gl.uniform1f(p.u.uDt, dt);
        if (now - press.let > way.rest) press = null;
      } else {
        const f = Math.min(1, (now - press.t0) / press.ms), e = f * f * (3 - 2 * f), reach = 0.05 + e * 2.6;
        gl.uniform1f(p.u.uReach, reach);
        if (f < 1) for (let i = 0; i < 3; i++) { // the edge is stirred as it goes
          const a = Math.random() * Math.PI * 2, x = press.x + (Math.cos(a) * reach * 0.8) / aspect, y = press.y + Math.sin(a) * reach * 0.8;
          if (x > 0 && x < 1 && y > 0 && y < 1) splat(velocity, x, y, [Math.cos(a + 1.1) * 260, Math.sin(a + 1.1) * 260, 0], 0.006);
        }
        p.use(); gl.uniform1i(p.u.uSrc, bind(0, dye.read));
        touched = now;
      }
      into(dye.write); dye.swap();
    }
    if (gilt) {
      const near = Math.min(1, dt * 9);
      light.x += (light.tx - light.x) * near; light.y += (light.ty - light.y) * near;
      light.on += (light.want - light.on) * Math.min(1, dt * 4);
    }
    step(dt);
    show();
    if (now - touched > way.rest) { running = false; cancel(raf); wipe(); onRest(); }
  };
  const wake = () => {
    if (running || !allowed) return;
    running = true;
    last = performance.now();
    touched = last;
    raf = tick(frame);
  };

  allocate(canvas.width || 2, canvas.height || 2);
  // a program is only really compiled when it first draws: let that happen now, on empty paper,
  // rather than under the visitor's first stroke
  splat(velocity, 0.5, 0.5, [0, 0, 0], 0.001);
  if (gilt) for (const name of ['flood', 'drain'] as const) { programs[name].use(); gl.uniform1i(programs[name].u.uSrc, bind(0, dye.read)); into(dye.write); }
  step(1 / 60);
  show();
  wipe();
  return {
    tell(e) {
      if ('size' in e) {
        const k = eased ? EASE : 1, w = Math.round(e.size.w * k), h = Math.round(e.size.h * k);
        scale = (e.size.k ?? 1) * k;
        if (w !== canvas.width || h !== canvas.height) allocate(w, h);
        return;
      }
      if ('run' in e) { allowed = e.run; if (!allowed) { running = false; cancel(raf); stroke = null; press = null; wipe(); } return; }
      if ('night' in e) { night.fill(-1); night.set(e.night.slice(0, NIGHTS * 4)); return; }
      if ('place' in e) { moon = e.place.moon; quiet.fill(-1); quiet.set(e.place.quiet.slice(0, QUIETS * 4)); span = [e.place.wide, e.place.focus]; return; }
      if ('gilt' in e) {
        if (!picture) picture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); // (a very tall silk: more of the same sky)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, e.gilt.picture);
        gl.generateMipmap(gl.TEXTURE_2D);
        tall = e.gilt.picture.height / e.gilt.picture.width;
        flip = e.gilt.flip;
        e.gilt.picture.close();
        return;
      }
      if (!allowed) { if ('stamp' in e) e.stamp.picture.close(); return; }
      if ('scroll' in e) { if (running) shift += e.scroll; return; }
      if ('move' in e) {
        touch(e.move.x, e.move.y, e.move.dx, e.move.dy, e.move.dt);
        light.tx = e.move.x; light.ty = e.move.y; light.want = 1;
        if (!running) { light.x = light.tx; light.y = light.ty; }
      } else if ('hold' in e) {
        if (e.hold) { press = { ms: HOLD_MS, ...e.hold, t0: performance.now(), let: 0 }; stroke = null; light.tx = e.hold.x; light.ty = e.hold.y; light.want = 1; }
        else if (press && !press.let) press.let = performance.now();
      } else if ('splash' in e) splash(e.splash.x, e.splash.y);
      else if ('stroke' in e) stroke = { path: e.stroke.path, ms: e.stroke.ms, weight: e.stroke.weight ?? 0.6, t0: performance.now(), at: 0 };
      else if ('stamp' in e) stamp(e.stamp);
      touched = performance.now();
      wake();
    },
  };
}
