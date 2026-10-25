// Publishes ECHO's browser build so it can be played on the site (public/play/echo/), framed by
// components/ArcadeStage.astro. Sources are only read:
//
//   node scripts/media/build-echo-web.mjs <WebGL build folder>   a plain Unity WebGL build
//                                                               (uncompressed; its Build/ holds
//                                                               *.loader.js, *.framework.js,
//                                                               *.wasm, *.data)
//   node scripts/media/build-echo-web.mjs                        the GamePix package Ahmed
//                                                               delivered (livrable1/5_GamePix)
//
// A build made with the GamePix plugin is refused: the plugin compiles in a list of allowed
// domains (.gamepix.com, .gamedistribution.com, .facebook.com, localhost…) and on any other
// domain the game spins forever before its first scene (found 2026-10-25: it ran on localhost and
// hung on the Vercel preview, stuck in the plugin's gpxReady). It is GamePix's site lock and is
// not worked around here; such a build only plays on GamePix. --allow-locked publishes it anyway,
// for trying the stage on localhost.
//
// The .gpx package: a zip holding one "gmpx.v4" container — [u32 len][magic], then per file
// [u32 len][name][u64 len][bytes], big-endian.
// The three large files are gzipped and served with Content-Encoding: gzip (vercel.json), so the
// browser inflates them as they stream. The host page next to them is echo-web/index.html.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '../..');
const GPX = path.resolve(ROOT, '../livrable1/5_GamePix/Zemoo8_ECHO_1.0.0.gpx');
const OUT = path.join(ROOT, 'public/play/echo');
const args = process.argv.slice(2);
const allowLocked = args.includes('--allow-locked');
const src = args.find((a) => !a.startsWith('--'));

/** The build's four files, by role. */
function fromGpx(file) {
  const zip = fs.readFileSync(file);
  if (zip.readUInt32LE(0) !== 0x04034b50) throw new Error('not a zip');
  // the zip's single entry: local header (30 bytes + name + extra), then a raw deflate stream
  const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
  const box = zip.readUInt16LE(8) === 8 ? zlib.inflateRawSync(zip.subarray(start)) : zip.subarray(start);
  const files = new Map();
  let p = 0;
  const u32 = () => { const v = box.readUInt32BE(p); p += 4; return v; };
  const magic = box.subarray(p + 4, p + 4 + u32()).toString(); p += magic.length;
  if (magic !== 'gmpx.v4') throw new Error(`unknown container ${magic}`);
  while (p < box.length) {
    const name = box.subarray(p + 4, p + 4 + u32()).toString().replaceAll('\\', '/'); p += Buffer.byteLength(name);
    const size = Number(box.readBigUInt64BE(p)); p += 8;
    files.set(name, box.subarray(p, p + size)); p += size;
  }
  const get = (n) => { const d = files.get(`Build/${n}`); if (!d) throw new Error(`missing Build/${n}`); return d; };
  return { loader: get('html5.loader.js'), framework: get('html5.framework.js'), wasm: get('html5.wasm'), data: get('html5.data') };
}
function fromFolder(dir) {
  const build = path.join(dir, 'Build');
  const names = fs.readdirSync(build);
  const pick = (suffix) => {
    const n = names.find((f) => f.endsWith(suffix));
    if (!n) throw new Error(`no *${suffix} in ${build}${names.some((f) => /\.(gz|br|unityweb)$/.test(f)) ? ' (make the build with compression disabled)' : ''}`);
    return fs.readFileSync(path.join(build, n));
  };
  return { loader: pick('.loader.js'), framework: pick('.framework.js'), wasm: pick('.wasm'), data: pick('.data') };
}

const build = src ? fromFolder(path.resolve(src)) : fromGpx(GPX);
if (build.wasm.includes('.gamepix.com') && !allowLocked) {
  console.error('This build carries the GamePix site lock: it runs only on GamePix domains and localhost, and hangs on the portfolio. Nothing was published.\nMake a WebGL build without the GamePix plugin and pass its folder.');
  process.exit(1);
}

fs.rmSync(path.join(OUT, 'Build'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'Build'), { recursive: true });
let total = 0;
for (const [role, name, gz] of [['loader', 'echo.loader.js', false], ['framework', 'echo.framework.js', true], ['wasm', 'echo.wasm', true], ['data', 'echo.data', true]]) {
  const data = build[role];
  const out = gz ? zlib.gzipSync(data, { level: 9 }) : data;
  fs.writeFileSync(path.join(OUT, 'Build', gz ? `${name}.gz` : name), out);
  total += out.length;
  console.log(`${name.padEnd(18)} ${(data.length / 1048576).toFixed(1).padStart(5)} MB → ${(out.length / 1048576).toFixed(1).padStart(5)} MB`);
}
// the host page, with the size its loading line counts up to
const host = fs.readFileSync(path.join(import.meta.dirname, 'echo-web/index.html'), 'utf8');
fs.writeFileSync(path.join(OUT, 'index.html'), host.replace(/var total = \d+;/, `var total = ${total};`));
// read by the site for the "MB to download" line
fs.writeFileSync(path.join(ROOT, 'src/data/echo-web.json'), JSON.stringify({ bytes: total }, null, 2) + '\n');
console.log(`total ${(total / 1048576).toFixed(1)} MB → public/play/echo/. Set game.web = 'play/echo/' on ECHO in src/content/projects.ts to show it.`);
