// Gold on black lacquer: the tools the gold pictures are painted with (gilt.mjs, night.mjs). A picture
// is a sheet of numbers, how much gold lies where (0 = bare lacquer, 1 = solid gold); the ranges of
// the painted world (landscape.mjs) are laid on it from the farthest to the nearest, each hiding what
// lies behind it, with banks of mist between them.
import sharp from 'sharp';
import path from 'node:path';

const ART = path.resolve(import.meta.dirname, '../../public/art');
export const f = (n) => Math.round(n * 10) / 10;
export const rnd = (seed) => { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// smooth value noise, for clouds of powder
const lattice = (() => { const r = rnd(31); return Float32Array.from({ length: 65536 }, r); })();
const at = (x, y) => lattice[((y & 255) << 8) | (x & 255)];
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let k = 0; k < o; k++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.01 + 9.7; a *= 0.5; } return s; };

const LW = 2000, LH = 1250; // the painted layers

export function lacquer(W, H) {
  const G = new Float32Array(W * H); // the gold

  /** A painted layer as ink: how dark each pixel stands (0…1), shifted sideways round the edge, and
   *  lifted (its lowest rows are drawn on below it), standing on the line `foot`. */
  async function layer(name, shift = 0, lift = 0, foot = H) {
    const { data } = await sharp(path.join(ART, `${name}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const top = foot - LH;
    const ink = new Float32Array(W * H), solid = new Float32Array(W * H);
    for (let y = Math.max(0, -top); y < LH && y + top < H; y++) for (let x = 0; x < W; x++) {
      const from = y + lift < LH ? y + lift : LH - 1 - ((y + lift - (LH - 1)) % 24);
      const i = (from * LW + ((((x - shift) % LW) + LW) % LW)) * 4, a = data[i + 3] / 255;
      const l = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
      const o = (y + top) * W + x;
      ink[o] = a * (1 - l); solid[o] = a;
    }
    return { ink, solid, top: Math.max(0, top), foot: Math.min(H, foot) };
  }
  /** The skyline of a layer: for every column, where it begins. Stray columns and the tufts that hang
   *  on the flanks are passed over (the middle of eleven neighbours), then it is smoothed a little. */
  function ridge({ ink, top, foot }, min) {
    const raw = new Float32Array(W).fill(foot);
    for (let x = 0; x < W; x++) for (let y = top; y < foot; y++) if (ink[y * W + x] > min) { raw[x] = y; break; }
    const near = (list, x, n) => Array.from({ length: n * 2 + 1 }, (_, i) => list[clamp(x + i - n, 0, W - 1)]);
    const mid = raw.map((_, x) => near(raw, x, 5).sort((a, b) => a - b)[5]);
    return mid.map((_, x) => near(mid, x, 2).reduce((a, b) => a + b) / 5);
  }
  /**
   * A range of mountains in gold: it hides what lies behind it, its crest is drawn as a line, and the
   * powder is laid thickest under the crest and runs out toward the foot, into bare lacquer (mist).
   */
  async function range(painted, { min = 0.06, gain = 1, crest = 0.6, fall = 330, hide = 0.94, width = 2.6 }) {
    const { ink, foot } = painted;
    const top = ridge(painted, min);
    let peak = 0; for (const k of ink) if (k > peak) peak = k;
    for (let x = 0; x < W; x++) for (let y = Math.max(0, Math.floor(top[x])); y < H; y++) {
      const o = y * W + x, below = y - top[x];
      G[o] *= 1 - hide * smooth(0, 3, below) * (0.25 + 0.75 * smooth(0, 60, H - y));
      G[o] = Math.min(1, G[o] + (ink[o] / peak) * gain * Math.exp(-below / fall));
    }
    // the crest, drawn in one line with a brush that presses more here, less there
    let d = '', pen = false;
    for (let x = 0; x < W; x += 2) { if (top[x] > foot - 14 || (x && Math.abs(top[x] - top[x - 2]) > 55)) { pen = false; continue; } // (a painted layer ends, not the mountain)
      d += `${pen ? 'L' : 'M'}${x} ${f(top[x])}`; pen = true; }
    const drawn = await raster(`<path d="${d}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`);
    for (let i = 0; i < W * H; i++) if (drawn[i]) { const x = i % W, y = (i / W) | 0; const a = drawn[i] * crest * (0.5 + 0.85 * noise(x * 0.021, y * 0.03)); G[i] = Math.min(1, G[i] * (1 - a) + a); }
  }
  /** A drawing (svg) as coverage, 0…1. */
  async function raster(svg) {
    const data = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`)).ensureAlpha().raw().toBuffer();
    return Float32Array.from({ length: W * H }, (_, i) => data[i * 4 + 3] / 255);
  }
  /** Adds a drawing (white on nothing; its alpha is the gold), or takes gold away with it. */
  async function draw(svg, { gain = 1, cut = false } = {}) {
    const drawn = await raster(svg);
    for (let i = 0; i < W * H; i++) { const a = drawn[i]; if (cut) G[i] *= 1 - a * gain; else G[i] = Math.min(1, Math.max(G[i], G[i] * (1 - a) + a * gain)); }
  }
  /** What stands solid in a painted layer (a temple, old pines): laid on in full gold. */
  function solid({ ink }, { min = 0.04, hide = 1.6, gain = 1.35 } = {}) {
    for (let i = 0; i < W * H; i++) if (ink[i] > min) G[i] = Math.min(1, G[i] * (1 - Math.min(1, ink[i] * hide)) + ink[i] * gain);
  }
  /** One of the landmarks of the road: gold where it is gold, bare lacquer where it is cut with ink. */
  async function mark(name, x, foot, w, gain = 1, flip = false) {
    let img = sharp(path.join(ART, `${name}.png`)).resize({ width: Math.round(w) }).ensureAlpha();
    if (flip) img = img.flop();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) {
      const px = Math.round(x - info.width / 2) + i, py = Math.round(foot - info.height) + j;
      if (px < 0 || px >= W || py < 0 || py >= H) continue;
      const s = (j * info.width + i) * 4, a = data[s + 3] / 255;
      const l = Math.max(data[s], data[s + 1]) / 255;
      G[py * W + px] = G[py * W + px] * (1 - a) + a * l * gain;
    }
  }
  /** A bank of mist, as the screens draw them: a few long level tongues with round ends, run together
   *  into one shape with hollow joints (blurred, then cut at half), its gold dusted on from the upper
   *  edge down, its edge a line that thins out underneath. */
  async function bank(cx, cy, w, seed, gain = 0.5) {
    const r = rnd(seed), n = 4;
    let d = '', y = cy - 46;
    for (let i = 0; i < n; i++) {
      const h = [20, 30, 24, 14][i] * (0.85 + r() * 0.3), len = w * [0.42, 1, 0.66, 0.3][i] * (0.85 + r() * 0.3);
      const x = cx - len / 2 + (r() - 0.5) * w * [0.3, 0.12, 0.42, 0.7][i];
      d += `<rect x="${f(x)}" y="${f(y)}" width="${f(len)}" height="${f(h)}" rx="${f(h / 2)}"/>`;
      y += h * 0.78;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/><g fill="#fff">${d}</g></svg>`;
    const soft = await sharp(Buffer.from(svg)).greyscale().blur(5.5).raw().toBuffer({ resolveWithObject: true });
    const lit = (i) => soft.data[i * soft.info.channels] / 255;
    const y0 = cy - 50, y1 = y + 6;
    for (let j = Math.max(0, Math.floor(y0 - 30)); j < Math.min(H, y1 + 30); j++) for (let i = 0; i < W; i++) {
      const o = j * W + i, k = lit(o);
      if (k < 0.3) continue;
      const inside = smooth(0.42, 0.5, k), deep = clamp((j - y0) / (y1 - y0));
      const edge = (smooth(0.4, 0.47, k) - smooth(0.5, 0.6, k)) * (1 - 0.72 * deep);
      const dust = gain * (1 - deep) ** 1.4 * (0.55 + 0.9 * fbm(i * 0.012, j * 0.05, 3));
      G[o] = G[o] * (1 - 0.95 * inside) + inside * dust;
      G[o] = Math.min(1, G[o] * (1 - edge) + edge * 0.95);
    }
  }
  /** One of the figures of the old star maps: ringed stars joined by hair lines (as svg). */
  const figure = (ox, oy, k, pts, joins) => {
    const p = pts.map(([x, y]) => [ox + x * k, oy + y * k]);
    let s = '';
    for (const [a, b] of joins) { const [x0, y0] = p[a], [x1, y1] = p[b], l = Math.hypot(x1 - x0, y1 - y0), t = 11 / l; s += `<path d="M${f(x0 + (x1 - x0) * t)} ${f(y0 + (y1 - y0) * t)}L${f(x1 - (x1 - x0) * t)} ${f(y1 - (y1 - y0) * t)}" stroke="#fff" stroke-opacity="0.6" stroke-width="1.5"/>`; }
    for (const [x, y] of p) s += `<circle cx="${f(x)}" cy="${f(y)}" r="3.6" fill="#fff"/><circle cx="${f(x)}" cy="${f(y)}" r="7.6" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="1.3"/>`;
    return s;
  };
  /** The picture in the colours of gold and lacquer. */
  const coloured = (ramp) => {
    const shown = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) { const k = clamp(G[i]) * (ramp.length - 1.001), a = Math.floor(k), t = k - a; for (let c = 0; c < 3; c++) shown[i * 3 + c] = ramp[a][c] + (ramp[a + 1][c] - ramp[a][c]) * t; }
    return sharp(shown, { raw: { width: W, height: H, channels: 3 } });
  };
  return { G, layer, range, raster, draw, solid, mark, bank, figure, coloured };
}
/** The seven stars of the Dipper, for `figure`. */
export const DIPPER = [[[0, 60], [74, 22], [138, 34], [196, 62], [206, 132], [292, 146], [306, 76]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]];
