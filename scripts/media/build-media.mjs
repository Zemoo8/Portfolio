// Converts raw captures (assets-generated/<slug>/*.png) and selected source
// images from the original project folders into web-ready responsive WebP in
// public/media/projects/<slug>/. Originals are only ever read, never modified.
//
//   <name>.webp       large (desktop: 1920w, mobile: 780w)
//   <name>-sm.webp    half size, used by srcset
//
//   node scripts/media/build-media.mjs [slug ...]   (no slugs = all; with slugs, only those are
//                                                    rebuilt and the others' dimensions are kept)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('..');
const OUT = 'public/media/projects';
const only = process.argv.slice(2);
const wanted = (slug) => !only.length || only.includes(slug);

// [slug, source path, output name, large width]
const external = [
  ['radar', `${ROOT}/math.project/results/fig1_engagement_geometry.png`, 'fig-engagement', 1920],
  ['radar', `${ROOT}/math.project/results/fig2_tracking_accuracy.png`, 'fig-accuracy', 1920],
  ['radar', `${ROOT}/math.project/results/fig4_imm_modes.png`, 'fig-imm-modes', 1920],
  ['radar', `${ROOT}/math.project/results/fig6_design_sweeps.png`, 'fig-sweeps', 1920],
  ['cheezy', `${ROOT}/cheezy/ads/approved/01-ig-cheesecake-en.png`, 'ad-cheesecake', 900],
  ['cheezy', `${ROOT}/cheezy/ads/approved/04-story-matcha-fr.png`, 'ad-matcha', 900],
  ['cheezy', `${ROOT}/cheezy/ads/approved/06-poster-menu-fr.png`, 'ad-menu', 900],
  // WICKFALL — the game's own store art and in-game screenshots (livrable = its delivered files)
  ['wickfall', `${ROOT}/livrable/5_GamePix/cover_1920x1080.png`, 'cover', 1920],
  ['wickfall', `${ROOT}/livrable/5_GamePix/Screenshots/r1_shrine.png`, 'r1-shrine', 960],
  ['wickfall', `${ROOT}/livrable/5_GamePix/Screenshots/r2_vine.png`, 'r2-vine', 960],
  ['wickfall', `${ROOT}/livrable/5_GamePix/Screenshots/r3_presses.png`, 'r3-presses', 960],
  ['wickfall', `${ROOT}/livrable/5_GamePix/Screenshots/r4_rose.png`, 'r4-rose', 960],
  ['wickfall', `${ROOT}/livrable/5_GamePix/Screenshots/r5_unlit.png`, 'r5-unlit', 960],
  // ECHO — in-game captures and design boards from its delivered files (livrable1)
  ['echo', `${ROOT}/livrable1/Captures/ECHO_cover_1360x850.png`, 'cover', 1360],
  ['echo', `${ROOT}/livrable1/Captures/ui_menu.png`, 'menu', 1200],
  ['echo', `${ROOT}/livrable1/Captures/gameplay_level1.jpg`, 'level1', 1280],
  ['echo', `${ROOT}/livrable1/Captures/gameplay_level2.jpg`, 'level2', 1280],
  ['echo', `${ROOT}/livrable1/Captures/gameplay_level3.jpg`, 'level3', 1280],
  ['echo', `${ROOT}/livrable1/Captures/gameplay_boss.jpg`, 'boss', 1280],
  ['echo', `${ROOT}/livrable1/Captures/design_02.png`, 'colours', 1280],
  ['echo', `${ROOT}/livrable1/Captures/design_03.png`, 'hero-sheet', 1280],
];

const isMobile = (name) => /mobile/.test(name);

async function emit(slug, src, name, width) {
  const dir = path.join(OUT, slug);
  fs.mkdirSync(dir, { recursive: true });
  const meta = await sharp(src).metadata();
  const w = Math.min(width, meta.width);
  await sharp(src).resize({ width: w }).webp({ quality: 80, effort: 6 }).toFile(path.join(dir, `${name}.webp`));
  await sharp(src).resize({ width: Math.round(w / 2) }).webp({ quality: 78, effort: 6 }).toFile(path.join(dir, `${name}-sm.webp`));
  const h = Math.round((meta.height * w) / meta.width);
  return { slug, name, w, h };
}

const manifest = [];
for (const slug of fs.readdirSync('assets-generated')) {
  const dir = path.join('assets-generated', slug);
  if (!fs.statSync(dir).isDirectory() || ['qc', 'recon', 'film-masters'].includes(slug) || !wanted(slug)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png'))) {
    const name = f.replace(/\.png$/, '');
    manifest.push(await emit(slug, path.join(dir, f), name, isMobile(name) ? 780 : 1920));
  }
}
for (const [slug, src, name, w] of external) {
  if (!wanted(slug)) continue;
  if (fs.existsSync(src)) manifest.push(await emit(slug, src, name, w));
  else console.warn('missing source', src);
}
// Half-size film posters for small placements (orbit cards).
for (const slug of fs.readdirSync(OUT)) {
  const dir = path.join(OUT, slug);
  if (!fs.statSync(dir).isDirectory() || !wanted(slug)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('-poster.webp'))) {
    await sharp(path.join(dir, f)).resize({ width: 800, withoutEnlargement: true }).webp({ quality: 76, effort: 6 }).toFile(path.join(dir, f.replace('-poster.webp', '-poster-sm.webp')));
  }
}

// Dimensions are consumed by the site to reserve layout space (no CLS).
const dimsFile = 'src/data/media-dimensions.json';
const kept = only.length && fs.existsSync(dimsFile)
  ? Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(dimsFile, 'utf8'))).filter(([k]) => !wanted(k.split('/')[0])))
  : {};
fs.writeFileSync(dimsFile, JSON.stringify({ ...kept, ...Object.fromEntries(manifest.map((m) => [`${m.slug}/${m.name}`, [m.w, m.h]])) }, null, 1));
console.log(`${manifest.length} images written`);
