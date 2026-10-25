// Publishes ECHO's browser build so it can be played on the site (public/play/echo/).
// The source is the GamePix package Ahmed delivered (livrable1/5_GamePix/*.gpx), only read:
//   .gpx = a zip holding one file, a "gmpx.v4" container: [u32 len][magic], then for each file
//   [u32 len][name][u64 len][bytes] (big-endian). Its Unity build runs without the GamePix SDK:
//   every SDK call in the framework is guarded, so ads and portal hooks are simply skipped.
// Only what the loader needs is kept (no debug symbols, no GamePix link files); the three large
// files are gzipped and served with Content-Encoding: gzip (see vercel.json), so the browser
// inflates them while they stream. The host page next to them (index.html) is hand-written.
//
//   node scripts/media/build-echo-web.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.resolve(ROOT, '../livrable1/5_GamePix/Zemoo8_ECHO_1.0.0.gpx');
const OUT = path.join(ROOT, 'public/play/echo/Build');

// the zip's single entry: local header (30 bytes + name + extra), then a raw deflate stream
const zip = fs.readFileSync(SRC);
if (zip.readUInt32LE(0) !== 0x04034b50) throw new Error('not a zip');
const method = zip.readUInt16LE(8);
const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
const box = method === 8 ? zlib.inflateRawSync(zip.subarray(start)) : zip.subarray(start);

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

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const sizes = {};
for (const [name, gz] of [['html5.loader.js', false], ['html5.framework.js', true], ['html5.wasm', true], ['html5.data', true]]) {
  const data = files.get(`Build/${name}`);
  if (!data) throw new Error(`missing Build/${name}`);
  const out = gz ? zlib.gzipSync(data, { level: 9 }) : data;
  fs.writeFileSync(path.join(OUT, gz ? `${name}.gz` : name), out);
  sizes[name] = out.length;
  console.log(`${name.padEnd(20)} ${(data.length / 1048576).toFixed(1).padStart(5)} MB → ${(out.length / 1048576).toFixed(1).padStart(5)} MB`);
}
const info = JSON.parse(files.get('Build/appinfo.json').toString());
const total = Object.values(sizes).reduce((a, b) => a + b, 0);
// read by the site for the "MB to download" line and by the host page for its progress bar
fs.writeFileSync(path.join(ROOT, 'src/data/echo-web.json'), JSON.stringify({ version: info.productVersion, unity: info.unityVersion, bytes: total }, null, 2) + '\n');
const host = path.join(OUT, '../index.html');
fs.writeFileSync(host, fs.readFileSync(host, 'utf8').replace(/var total = \d+;/, `var total = ${total};`));
console.log(`total ${(total / 1048576).toFixed(1)} MB (ECHO ${info.productVersion}, Unity ${info.unityVersion})`);
