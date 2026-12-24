// The gold the road is made of: powder and flakes sprinkled on wet lacquer (maki-e), and the loose
// dust that lies along its edges. Two tiles that repeat without a seam; the page fills the road's
// shapes with them (GoldDefs.astro).
//   public/ink/gold.webp   512 × 512, solid
//   public/ink/dust.webp   512 × 512, specks on nothing
// Deterministic (seeded).   node scripts/art/gold-ground.mjs
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { rnd, clamp, f } from './lacquer.mjs';

const INK = path.resolve(import.meta.dirname, '../../public/ink');
const N = 512;
// noise on a lattice that closes on itself after `p` cells
const cells = (() => { const r = rnd(5); return Float32Array.from({ length: 4096 }, r); })();
const at = (i, j, p, s) => cells[((((j % p) + p) % p) * 64 + (((i % p) + p) % p) + s * 997) & 4095];
const noise = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (at(i, j, p, s) * (1 - u) + at(i + 1, j, p, s) * u) * (1 - v) + (at(i, j + 1, p, s) * (1 - u) + at(i + 1, j + 1, p, s) * u) * v; };
const fbm = (x, y, s) => 0.5 * noise(x * 4 / N, y * 4 / N, 4, s) + 0.28 * noise(x * 11 / N, y * 11 / N, 11, s + 1) + 0.22 * noise(x * 27 / N, y * 27 / N, 27, s + 2);
const ramp = [[92, 64, 27], [168, 124, 58], [214, 171, 97], [240, 213, 154], [255, 244, 212]];
const tone = (k) => { const q = clamp(k) * 3.999, a = Math.floor(q), t = q - a; return ramp[a].map((c, i) => c + (ramp[a + 1][i] - c) * t); };

/** Flakes of cut gold leaf: small uneven squares, each catching the light in its own way. */
const flakes = (count, seed, min, max, paint) => {
  const r = rnd(seed); let s = '';
  for (let i = 0; i < count; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, w = min + r() ** 3 * (max - min), fill = paint(r);
    const pts = [0, 1, 2, 3].map((k) => { const t = a + k * Math.PI / 2, q = w * (0.75 + r() * 0.5); return [Math.cos(t) * q, Math.sin(t) * q]; });
    // (drawn again on the far side where it crosses an edge, so the tile closes)
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx < -max || x + dx > N + max || y + dy < -max || y + dy > N + max) continue; s += `<path d="M${pts.map(([p, q]) => `${f(x + dx + p)} ${f(y + dy + q)}`).join('L')}Z" fill="${fill}"/>`; }
  }
  return s;
};
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${body}</svg>`);

{ // powder, thick and thin, with a little bare lacquer showing between the grains
  const r = rnd(9), out = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const cloud = fbm(x, y, 1), grain = r();
    let k = 0.4 + 0.62 * cloud + (grain - 0.5) * 0.3;
    if (grain < 0.09 * (1.7 - 1.6 * cloud)) k *= 0.35;
    tone(k).forEach((c, i) => { out[(y * N + x) * 3 + i] = c; });
  }
  const bright = flakes(210, 3, 1.4, 6.5, (q) => { const [a, b, c] = tone(0.72 + q() * 0.28).map(Math.round); return `rgb(${a},${b},${c})`; });
  const dull = flakes(120, 4, 1.4, 5.5, (q) => { const [a, b, c] = tone(0.2 + q() * 0.2).map(Math.round); return `rgb(${a},${b},${c})`; });
  await sharp(out, { raw: { width: N, height: N, channels: 3 } }).composite([{ input: svg(dull + bright) }]).webp({ quality: 58, effort: 6 }).toFile(path.join(INK, 'gold.webp'));
}
{ // loose dust
  const speck = (q) => { const [a, b, c] = tone(0.45 + q() * 0.5).map(Math.round); return `rgba(${a},${b},${c},${f(0.55 + q() * 0.45)})`; };
  await sharp(svg(flakes(1500, 6, 0.6, 2.5, speck))).webp({ quality: 60, alphaQuality: 60, effort: 6 }).toFile(path.join(INK, 'dust.webp'));
}
for (const n of ['gold', 'dust']) console.log(`${n}.webp`, `${Math.round(fs.statSync(path.join(INK, `${n}.webp`)).size / 1024)} KB`);
