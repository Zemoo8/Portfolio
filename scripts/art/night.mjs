// The country the road of the Path chapter runs through, in gold on the night-dark silk: as in the
// tall landscape scrolls, one range above another with mist between them, from the stars over the
// far mountains, where the way leads next, down to the near rocks where it began. The road itself,
// its landmarks and the lanterns are drawn over it by the page (Path.astro); here it is kept low,
// and lower still where the page writes.
//   public/art/night.webp      1200 × 3560, for a scroll about three times as tall as it is wide
//   public/art/night-sm.webp   a strip of it, for the narrow scroll of a phone
//   assets-generated/qc/night.jpg  a preview
// Deterministic (seeded).   node scripts/art/night.mjs   (after landscape.mjs)
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { lacquer, rnd, smooth, clamp, fbm, f, DIPPER } from './lacquer.mjs';

const ART = path.resolve(import.meta.dirname, '../../public/art');
const QC = path.resolve(import.meta.dirname, '../../assets-generated/qc');
const W = 1200, H = 3560;
const { G, layer, range, draw, solid, bank, figure, coloured } = lacquer(W, H);

// ---- the sky over the road's far end: stars, a river of gold dust, the Dipper, geese -----------------
{
  const r = rnd(77), deep = 1050;
  for (let y = 0; y < deep; y++) for (let x = 0; x < W; x++) {
    const v = (y - 210 - x * 0.24 - 40 * Math.sin(x * 0.006)) / 120;
    const drift = fbm(x * 0.0052 + 9, y * 0.0096, 5);
    G[y * W + x] = 0.62 * Math.exp(-v * v * (0.6 + drift)) * smooth(0.3, 0.7, drift) * (1 - 0.7 * Math.exp(-((v - 0.1 + (drift - 0.5) * 0.9) ** 2) / 0.05));
  }
  let sky = '';
  for (let i = 0; i < 1100; i++) {
    const x = r() * W, y = r() ** 1.2 * deep;
    if (r() > 0.3 + 2.6 * G[Math.floor(y) * W + Math.floor(x)]) continue;
    sky += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.7 + r() ** 5 * 2.6)}" fill="#fff" fill-opacity="${f(0.45 + r() * 0.55)}"/>`;
  }
  sky += figure(716, 62, 0.86, ...DIPPER);
  sky += figure(96, 250, 0.8, [[0, 0], [38, 46], [98, 62], [156, 40], [186, -12]], [[0, 1], [1, 2], [2, 3], [3, 4]]);
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, n = Math.ceil(i / 2), x = 250 + side * n * 25 + n * 7, y = 420 + n * 15 + (side > 0 ? 5 : 0), s = 0.76 - n * 0.04;
    sky += `<path d="M${f(x - 17 * s)} ${f(y - 6 * s)}Q${f(x - 7 * s)} ${f(y - 11 * s)} ${f(x)} ${f(y)}Q${f(x + 7 * s)} ${f(y - 11 * s)} ${f(x + 17 * s)} ${f(y - 6 * s)}" fill="none" stroke="#fff" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
  }
  await draw(sky);
}

// ---- the country, range below range, each nearer than the last ----------------------------------------
await range(await layer('build-back', 120, 0, 1040), { min: 0.1, gain: 0.3, crest: 0.45, fall: 210, width: 1.8 });
await bank(210, 742, 420, 5, 0.42);
await bank(1010, 690, 380, 8, 0.42);
await range(await layer('build-main', -340, 0, 1560), { min: 0.09, gain: 0.62, crest: 0.7, fall: 300, width: 2.4 });
solid(await layer('build-temple', -340, 0, 1560), { min: 0.05, hide: 2, gain: 1.4 });
await bank(960, 1262, 520, 21, 0.5);
await bank(170, 1330, 460, 13, 0.46);
await range(await layer('build-back', -900, 0, 2060), { min: 0.1, gain: 0.5, crest: 0.6, fall: 260, width: 2.2 });
await bank(330, 1790, 540, 34, 0.5);
await bank(1050, 1850, 420, 41, 0.46);
await range(await layer('build-main', -1240, 0, 2640), { min: 0.09, gain: 0.68, crest: 0.75, fall: 310, width: 2.6 });
await bank(900, 2350, 560, 17, 0.5);
await bank(200, 2420, 440, 52, 0.5);
await range(await layer('build-back', 640, 0, 3080), { min: 0.1, gain: 0.55, crest: 0.62, fall: 250, width: 2.4 });
await bank(260, 2800, 520, 63, 0.5);
await bank(1020, 2870, 440, 71, 0.46);
await range(await layer('build-main', 420, 0, 3560), { min: 0.09, gain: 0.8, crest: 0.85, fall: 330, width: 3 });
solid(await layer('build-pines', -400, 0, 3560));
await range(await layer('build-ridges', -300, 46), { min: 0.3, gain: 0.6, crest: 0.9, fall: 90, width: 3.2 });

// ---- quieter where the page writes: the steps stand to the right and to the left of the road by turns --
const steps = [[0.56, 0.06, 0.93, 0.15], [0.04, 0.165, 0.44, 0.31], [0.56, 0.3, 0.93, 0.44], [0.04, 0.45, 0.44, 0.54], [0.56, 0.575, 0.93, 0.685], [0.04, 0.69, 0.44, 0.825], [0.56, 0.85, 0.93, 0.925]];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let hush = 0;
  for (const [x0, y0, x1, y1] of steps) {
    const dx = Math.max(x0 * W - x, x - x1 * W, 0), dy = Math.max(y0 * H - y, y - y1 * H, 0);
    hush = Math.max(hush, 1 - smooth(0, 150, Math.hypot(dx, dy)));
  }
  // …and it runs out into bare silk at either edge and toward the roller
  const rim = smooth(0, 70, Math.min(x, W - 1 - x)) * smooth(0, 60, y);
  G[y * W + x] = clamp(G[y * W + x] * 1.05 * (1 - 0.8 * hush) * (0.25 + 0.75 * rim));
}

fs.mkdirSync(QC, { recursive: true });
const picture = await coloured([[18, 17, 15], [62, 45, 21], [142, 103, 46], [210, 166, 92], [246, 220, 158]]).png().toBuffer();
await sharp(picture).webp({ quality: 74, effort: 6 }).toFile(path.join(ART, 'night.webp'));
await sharp(picture).extract({ left: 620, top: 0, width: 560, height: H }).resize({ width: 420 }).webp({ quality: 70, effort: 6 }).toFile(path.join(ART, 'night-sm.webp'));
await sharp(picture).jpeg({ quality: 86 }).toFile(path.join(QC, 'night.jpg'));
for (const n of ['night', 'night-sm']) console.log(`${n}.webp`, `${Math.round(fs.statSync(path.join(ART, `${n}.webp`)).size / 1024)} KB`);
