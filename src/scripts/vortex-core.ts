// The smoke vortex itself: shader, program and the 30 fps loop — free of the DOM, so the very
// same code draws on the page's own thread or, where the browser allows, inside a worker
// (vortex.worker.ts) on a canvas handed over to it. See vortex.ts for what it looks like and why.

const vert = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const frag = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uCenter;
uniform float uGold; // how far the gold has been drawn in: 0 none, 1 down to the eye
uniform float uWave; // how far out the last wave of it has run (0…1)

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

// what gold looks like, from a trace of powder to a solid flake
vec3 gilt(float k){
  return k < 0.5 ? mix(vec3(0.30, 0.19, 0.07), vec3(0.80, 0.57, 0.24), k * 2.0) : mix(vec3(0.80, 0.57, 0.24), vec3(1.0, 0.94, 0.76), k * 2.0 - 1.0);
}
// a thread wherever f comes round to a quarter turn, w pixels to either side of it: as fine where
// the threads lie far apart as where they crowd (and gone where they would crowd into one another)
float thread(float f, float w){
#ifdef GL_OES_standard_derivatives
  vec2 c = vec2(cos(f), sin(f)); // (f itself jumps where the angle closes; these do not)
  float g = length(vec2(length(dFdx(c)), length(dFdy(c))));
  float d = abs(mod(f + 1.570796, 6.283185) - 3.141593) / max(g, 0.0001);
  return (smoothstep(w + 0.8, max(0.0, w - 0.5), d) + 0.22 * exp(-d * 0.42)) * smoothstep(1.5, 0.5, g);
#else
  return pow(0.5 + 0.5 * sin(f), 60.0);
#endif
}
// grains carried round and in toward the eye: one to a cell of a net that is finer the nearer it
// lies to the eye, each drawn out along its way, each with a glint of its own
float grains(float a, float lr, float n, float seed, float t, float r){
  vec2 g = vec2(a, lr) * n / 6.283185;
  vec2 c = vec2(mod(floor(g.x), n), floor(g.y));
  float h = hash(c + seed);
  if (h < 0.5) return 0.0;
  vec2 o = 0.25 + 0.5 * vec2(hash(c + seed + 7.3), hash(c + seed + 3.1));
  vec2 d = fract(g) - o;
  float size = 0.035 + 0.11 * pow(fract(h * 17.0), 4.0);
  float least = 1.1 * n * 2.1 / (6.283185 * r * min(uRes.x, uRes.y)); // (never finer than a pixel: it would flicker)
  float broad = max(size, least);
  return size / broad * smoothstep(broad, broad * 0.15, length(d * vec2(0.42, 1.0))) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (0.8 + 2.4 * fract(h * 29.0)) + h * 40.0), 2.0));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter) / min(uRes.x, uRes.y) * 2.1;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float t = uTime;

  // differential rotation: the core turns faster; gusts add spin
  float spin = t * 0.10 + 1.9 / (r + 0.38);
  float aa = a + spin;

  vec2 p = vec2(cos(aa), sin(aa)) * r;
  vec2 q = vec2(fbm(p * 2.1 + t * 0.05), fbm(p * 2.1 - t * 0.04 + 5.2));
  float n = fbm(p * 3.2 + q * 1.9 + vec2(0.0, t * 0.03));

  // three arms, echoing the triple air spiral
  float ph = 3.0 * aa + r * 5.5 - t * 0.55 + n * 4.2;
  float arms = pow(0.5 + 0.5 * sin(ph), 2.3);
  float body = smoothstep(1.2, 0.25, r) * smoothstep(0.03, 0.3, r);
  float smoke = arms * body * (0.3 + 0.95 * n);
  float wisps = pow(fbm(p * 7.0 + q * 3.0 - t * 0.08), 3.0) * 1.6 * smoothstep(1.35, 0.3, r);
  smoke += wisps * (0.4 + arms);
  smoke += 0.14 * n * smoothstep(1.4, 0.0, r);

  vec3 ink = vec3(0.071, 0.067, 0.063);
  vec3 teal = vec3(0.17, 0.145, 0.105);
  vec3 bg = mix(ink, teal, smoothstep(1.6, 0.1, r));
  // canvas-like texture on the dark ground
  float weave = noise(gl_FragCoord.xy * 0.9) * 0.5 + noise(gl_FragCoord.xy * 0.35) * 0.5;
  bg += (weave - 0.5) * 0.035;

  vec3 cloud = vec3(0.95, 0.915, 0.83);
  vec3 col = mix(bg, cloud, clamp(smoke * 0.9, 0.0, 1.0) * 0.88);

  // the gold in the wind: threads that run with the smoke, and dust between them
  float reach = smoothstep(1.6, 0.4, r) * smoothstep(0.02, 0.16, r);
  float m = noise(p * 1.6 + vec2(t * 0.03, 4.0)), m2 = noise(p * 2.7 - vec2(9.0, t * 0.04)), m3 = noise(p * 2.2 + 21.0);
  float run = 3.0 * aa + r * 3.4 - t * 0.5 + m * 2.1;
  float vein = thread(run * 2.0 + m2 * 1.5, 1.5 * m3) * smoothstep(0.3, 0.6, m2);
  vein += 0.8 * thread(run * 5.0 - m2 * 2.6 + 1.7, 0.9 * m2) * smoothstep(0.34, 0.68, m);
  vein += 0.55 * thread(run * 11.0 + m * 3.0 + 0.6, 0.3) * smoothstep(0.45, 0.75, m3);
  float lr = log(r + 0.03), way = a + 1.9 / (r + 0.38);
  float dust = grains(way + t * 0.17, lr + t * 0.045, 78.0, 1.0, t, r) + 0.9 * grains(way + t * 0.12 + 1.0, lr + t * 0.03, 151.0, 9.0, t, r);
  // it comes in from the edge of the storm, brightest where it comes
  float front = mix(1.9, -0.5, uGold);
  float come = smoothstep(front, front + 0.3, r);
  float lit = 1.0 + 1.6 * come * smoothstep(front + 0.75, front + 0.2, r) * (1.0 - uGold);
  // and each time the ring turns a wave of light runs through it, from the eye outward
  float wave = exp(-pow((r - uWave * 1.7) / 0.17, 2.0)) * (1.0 - uWave) * step(0.001, uWave);
  // …and lightning with it, which breaks along the edges of the smoke
  float bolt = thread(ph * 3.0 + q.x * 7.0, 1.3) * smoothstep(0.36, 0.56, q.y) * (2.6 * wave + 0.9 * (lit - 1.0));
  float gold = come * reach * ((vein * (0.45 + 0.6 * n) + dust * (0.4 + 0.9 * arms)) * (lit + 1.8 * wave) + bolt);
  // the smoke itself takes a little of its colour
  float tint = come * reach * clamp(smoke, 0.0, 1.0) * (0.34 + 0.5 * wave) * smoothstep(0.3, 0.7, q.x + 0.25 * arms);
  col = mix(col, gilt(0.35 + 0.5 * smoke) * (0.25 + 0.95 * smoke), clamp(tint, 0.0, 0.85));
  col = mix(col, gilt(0.42 + 0.58 * clamp(gold, 0.0, 1.0)), clamp(gold * 1.15, 0.0, 1.0));

  col *= 1.0 - 0.4 * smoothstep(0.9, 1.9, r);
  gl_FragColor = vec4(col, 1.0);
}`;

type Tick = (f: (now: number) => void) => number;

/** Compiles and links without blocking the thread where the browser allows it. */
async function buildProgram(gl: WebGLRenderingContext, tick: Tick): Promise<WebGLProgram | null> {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  // KHR_parallel_shader_compile: poll instead of forcing a synchronous compile
  const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  if (ext) {
    while (!gl.isContextLost() && !gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) {
      await new Promise((r) => tick(r));
    }
  }
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

const GILDING = 4.2; // s for the gold to be drawn in from the edge to the eye
const WAVE = 2.1; // s for a wave of light to run out

/** Where the picture is drawn: its size in pixels and the eye of the vortex (GL pixels, y up). */
export type Frame = { w: number; h: number; cx: number; cy: number };
export type Vortex = {
  size(f: Frame): void; start(): void; stop(): void; still(): void;
  /** The storm has been reached: gold is drawn into it. (Once; it stays.) */
  gild(): void;
  /** The ring turns: a wave of light runs out through the gold. */
  wave(): void;
};

/** The vortex on any WebGL canvas. `tick`/`cancel` are the thread's animation-frame functions. */
export async function createVortex(canvas: HTMLCanvasElement | OffscreenCanvas, tick: Tick, cancel: (id: number) => void): Promise<Vortex | null> {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' }) as WebGLRenderingContext | null;
  if (!gl) return null;
  gl.getExtension('OES_standard_derivatives');
  const prog = await buildProgram(gl, tick);
  if (!prog) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uCenter = gl.getUniformLocation(prog, 'uCenter');
  const uGold = gl.getUniformLocation(prog, 'uGold');
  const uWave = gl.getUniformLocation(prog, 'uWave');

  let t = 12;
  let last = 0;
  let running = false;
  let raf = 0;
  let gilded = false, gold = 0, wave = 0;
  // a graphics card that cannot keep up gets a smaller picture, once: smoke does not mind
  let asked: Frame = { w: 2, h: 2, cx: 1, cy: 1 }, thrift = 1, ticks = 0, late = 0, before = 0;
  const fit = () => {
    const w = Math.max(2, Math.round(asked.w * thrift)), h = Math.max(2, Math.round(asked.h * thrift));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
    gl.uniform2f(uCenter, asked.cx * thrift, asked.cy * thrift);
  };
  const draw = () => {
    gl.uniform1f(uTime, t);
    gl.uniform1f(uGold, gold * gold * (3 - 2 * gold));
    gl.uniform1f(uWave, 1 - (1 - wave) * (1 - wave));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    if (running) raf = tick(frame);
    if (before && thrift === 1 && now - before < 400) {
      ticks++; if (now - before > 55) late++;
      if (ticks === 60) { if (late > 24) { thrift = 0.6; fit(); } ticks = late = 0; }
    }
    before = now;
    if (now - last < 32) return; // ~30 fps
    const dt = Math.min(0.1, (now - last) / 1000);
    t += dt;
    if (gilded) gold = Math.min(1, gold + dt / GILDING);
    if (wave) { wave += dt / WAVE; if (wave >= 1) wave = 0; }
    last = now;
    draw();
  };
  const stop = () => { running = false; cancel(raf); };
  return {
    size(f) {
      asked = f;
      fit();
      if (!running) draw();
    },
    start() {
      if (running) return;
      running = true;
      before = 0;
      last = performance.now();
      raf = tick(frame);
    },
    stop,
    // (with nothing moving the gold is simply there)
    still() { stop(); gold = 1; wave = 0; draw(); },
    gild() { gilded = true; },
    wave() { if (gold >= 1) wave = 0.001; },
  };
}
