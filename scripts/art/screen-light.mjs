// How the gold leaf of the folding screen takes the light: every square of leaf (125 px of the
// painting, screen.mjs) was laid at its own slight slant, so each catches the light a little sooner
// or later than its neighbours, and more or less of it. Two masks share the squares between them;
// the page moves a light behind each (Gleam.astro). The pine, the rocks and the ink take none.
//   public/art/leaf-a.webp, leaf-b.webp   half the size of screen.webp, laid exactly over it
// Deterministic (seeded).   node scripts/art/screen-light.mjs   (after screen.mjs)
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { rnd, smooth } from './lacquer.mjs';

const ART = path.resolve(import.meta.dirname, '../../public/art');
const W = 1200, H = 500, LEAF = 62.5;
const { data } = await sharp(path.join(ART, 'screen.webp')).resize(W, H).blur(0.8).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const r = rnd(21), across = Math.ceil(W / LEAF);
const slant = Array.from({ length: across * Math.ceil(H / LEAF) }, () => [r(), 0.62 + r() * 0.38]);
for (const [name, first] of [['leaf-a', true], ['leaf-b', false]]) {
  const out = Buffer.alloc(W * H * 4, 255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, gold = smooth(120, 185, data[i]) * smooth(20, 60, data[i] - data[i + 2]);
    const [way, much] = slant[Math.floor(y / LEAF) * across + Math.floor(x / LEAF)];
    const mine = first ? way : 1 - way;
    const seam = Math.min(x % LEAF, y % LEAF) < 1 ? 0.45 : 1;
    out[(y * W + x) * 4 + 3] = Math.round(255 * gold * much * seam * (0.16 + 0.84 * smooth(0.15, 0.6, mine)));
  }
  const file = path.join(ART, `${name}.webp`);
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 40, alphaQuality: 55, effort: 6 }).toFile(file);
  console.log(`${name}.webp`, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}
