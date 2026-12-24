// The picture under the ink: the site's own landscape again (landscape.mjs), as a lacquer master
// would lay it on black — ridges drawn in gold and powdered from the crest down, bands of gold mist,
// a river of stars, the road of the Path chapter with its riders, the pavilion it leads to. On the
// home page it lies beneath the black silk, and the visitor's pointer parts the ink over it
// (src/scripts/gilt.ts, ink-core.ts).
//
// What is written is not a coloured picture but how much gold lies where; the colour, the grain of
// the powder and the light on it are the shader's business.
//   public/art/gilt.webp         2000 px, grey: 0 = bare lacquer, 255 = solid gold
//                                (also the mask of the trace along the foot of a silk: .trace, global.css)
//   assets-generated/qc/gilt.jpg a preview
// Deterministic (seeded).   node scripts/art/gilt.mjs   (after landscape.mjs and road-marks.mjs)
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { lacquer, rnd, clamp, smooth, fbm, f, DIPPER } from './lacquer.mjs';

const ART = path.resolve(import.meta.dirname, '../../public/art');
const QC = path.resolve(import.meta.dirname, '../../assets-generated/qc');
const W = 2000, H = 1540; // the silk is wider than this is tall: more sky than most screens show
const { G, layer, range, draw, solid, mark, bank, figure, coloured } = lacquer(W, H);

// ---- the sky: stars, and a river of gold dust running down across it --------------------------------
{
  const r = rnd(12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // distance from the river's course, which wanders
    const u = x / W, course = 0.2 + 0.5 * u + 0.05 * Math.sin(u * 7.3 + 0.6);
    const v = (y / H - course * 0.72) / 0.12;
    const drift = fbm(x * 0.0042 + 3, y * 0.0078, 5);
    const stream = Math.exp(-v * v * (0.7 + drift)) * smooth(0.3, 0.72, drift);
    const rift = 1 - 0.75 * Math.exp(-((v - 0.12 + (drift - 0.5) * 0.9) ** 2) / 0.05); // the dark lane along its middle
    G[y * W + x] = 0.5 * stream * rift + 0.035 * smooth(0.35, 0.7, fbm(x * 0.003 + 40, y * 0.004, 3));
  }
  let stars = '';
  for (let i = 0; i < 1500; i++) {
    const x = r() * W, y = r() ** 1.15 * H * 0.8;
    // most of them stand in the river
    if (r() > 0.3 + 3 * G[Math.floor(y) * W + Math.floor(x)]) continue;
    const s = 0.7 + r() ** 5 * 3.1;
    stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="#fff" fill-opacity="${f(0.45 + r() * 0.55)}"/>`;
  }
  // the seven stars of the Dipper, a crown, a long boat
  stars += figure(800, 372, 0.94, ...DIPPER);
  stars += figure(1716, 404, 0.9, [[0, 0], [38, 46], [98, 62], [156, 40], [186, -12]], [[0, 1], [1, 2], [2, 3], [3, 4]]);
  stars += figure(1290, 130, 1, [[0, 0], [92, 36], [180, 20], [232, 84], [120, 112], [30, 78]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]);
  await draw(stars);
  // wild geese, going home
  let geese = '';
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, n = Math.ceil(i / 2);
    const x = 968 + side * n * 31 + n * 9, y = 672 + n * 19 + (side > 0 ? 6 : 0), s = 0.92 - n * 0.05;
    geese += `<path d="M${f(x - 17 * s)} ${f(y - 6 * s)}Q${f(x - 7 * s)} ${f(y - 11 * s)} ${f(x)} ${f(y)}Q${f(x + 7 * s)} ${f(y - 11 * s)} ${f(x + 17 * s)} ${f(y - 6 * s)}" fill="none" stroke="#fff" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
  }
  await draw(geese, { gain: 0.95 });
}

// ---- the country, from the far range to the near rocks -----------------------------------------------
// (the great spire with its temple is brought to the middle, between the words and the moon gate)
const S = -205;
await range(await layer('build-back', 90), { min: 0.1, gain: 0.36, crest: 0.5, fall: 230, width: 2 });
await bank(806, 912, 380, 5, 0.6);
await bank(1392, 872, 420, 8, 0.6);
await range(await layer('build-main', S), { min: 0.09, gain: 0.95, crest: 0.95, fall: 340, width: 3.2 });
solid(await layer('build-temple', S), { min: 0.05, hide: 2, gain: 1.7 }); // the temple on its summit
await bank(1010, 1132, 520, 21, 0.7);
await bank(1500, 1186, 560, 34, 0.7);
await bank(330, 1172, 520, 17, 0.6);

// ---- the road: out of the foreground, up to the pavilion, and away behind the hills --------------------
{
  const knots = [[1110, 1590, 104], [1180, 1480, 78], [1080, 1404, 50], [962, 1354, 33], [1010, 1308, 22], [1112, 1278, 15], [1090, 1246, 10], [1040, 1226, 6]];
  const pts = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const p = [knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)]];
    for (let k = 0; k < 14; k++) { const t = k / 14, a = (n) => 0.5 * (2 * p[1][n] + (p[2][n] - p[0][n]) * t + (2 * p[0][n] - 5 * p[1][n] + 4 * p[2][n] - p[3][n]) * t * t + (3 * p[1][n] - p[0][n] - 3 * p[2][n] + p[3][n]) * t ** 3); pts.push([a(0), a(1), a(2)]); }
  }
  // (a road on level ground is as wide as it looks across the page, whichever way it runs)
  const left = pts.map(([x, y, w]) => `${f(x - w)} ${f(y)}`), right = pts.map(([x, y, w]) => `${f(x + w)} ${f(y)}`).reverse();
  const d = `M${left.join('L')}L${right.join('L')}Z`;
  await draw(`<path d="${d}" fill="#000" stroke="#000" stroke-width="16" stroke-linejoin="round"/>`, { cut: true, gain: 0.8 });
  await draw(`<defs><linearGradient id="r" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0.62"/></linearGradient></defs><path d="${d}" fill="url(#r)"/>`, { gain: 0.86 });
}
await mark('road-pine', 700, 1392, 170, 0.86, true);
await mark('road-pavilion', 838, 1416, 226, 0.96);
await mark('road-pine', 1312, 1424, 158, 0.86);
{ // riders and a walker, in ink on the gold of the road
  const people = async (name, x, foot, w, flip = false) => {
    let img = sharp(path.join(ART, `${name}.png`)).resize({ width: w }).ensureAlpha(); if (flip) img = img.flop();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) G[(Math.round(foot - info.height) + j) * W + Math.round(x - w / 2) + i] *= 1 - 0.95 * (data[(j * info.width + i) * 4 + 3] / 255);
  };
  await people('road-riders', 1160, 1490, 92);
  await people('road-walker', 1016, 1374, 17);
}
await range(await layer('build-frame'), { min: 0.2, gain: 0.85, crest: 0.95, fall: 280, width: 3.4 });
solid(await layer('build-pines')); // the old pines at either side
await range(await layer('build-ridges', 0, 46), { min: 0.3, gain: 0.6, crest: 0.95, fall: 90, width: 3.4 });

// ---- written out ----------------------------------------------------------------------------------------
const grey = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) grey[i] = Math.round(255 * clamp(G[i]));
await sharp(grey, { raw: { width: W, height: H, channels: 1 } }).webp({ quality: 80, effort: 6 }).toFile(path.join(ART, 'gilt.webp'));

fs.mkdirSync(QC, { recursive: true });
await coloured([[13, 11, 8], [74, 50, 18], [172, 126, 52], [236, 200, 124], [255, 240, 200]]).jpeg({ quality: 88 }).toFile(path.join(QC, 'gilt.jpg'));
console.log('gilt.webp', `${Math.round(fs.statSync(path.join(ART, 'gilt.webp')).size / 1024)} KB`);
