// Writes public/assets/models/s/ and public/assets/nature/s/: the same models and tree pictures with
// textures at half size, for phones and the low graphics setting (a quarter of the texture memory).
//   node tools/models-small.mjs      (re-run after any model changes)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/assets');
let before = 0, after = 0;
for (const dir of [path.join(assets, 'models'), path.join(assets, 'nature')]) {
const out = path.join(dir, 's');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.webp'))) {
  const m = await sharp(path.join(dir, f)).metadata();
  await sharp(path.join(dir, f)).resize(Math.round(m.width / 2), Math.round(m.height / 2)).webp({ quality: 82, alphaQuality: 90 }).toFile(path.join(out, f));
  before += fs.statSync(path.join(dir, f)).size; after += fs.statSync(path.join(out, f)).size;
}
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
  const b = fs.readFileSync(path.join(dir, f));
  const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
  const views = json.bufferViews.map((v) => bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  for (const im of json.images || []) {
    const src = views[im.bufferView], m = await sharp(src).metadata();
    const size = Math.max(256, Math.round(m.width / 2));
    views[im.bufferView] = await sharp(src).resize(size, size).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    im.mimeType = 'image/jpeg';
  }
  // Lay the buffer views out again, each on a four-byte boundary.
  const parts = []; let at = 0;
  json.bufferViews.forEach((v, i) => {
    v.byteOffset = at; v.byteLength = views[i].length;
    const pad = (4 - (views[i].length % 4)) % 4;
    parts.push(views[i], Buffer.alloc(pad)); at += views[i].length + pad;
  });
  json.buffers[0].byteLength = at;
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + at, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(at, 0); bh.writeUInt32LE(0x004e4942, 4);
  const res = Buffer.concat([head, jh, js, bh, ...parts]);
  fs.writeFileSync(path.join(out, f), res);
  before += b.length; after += res.length;
}
}
console.log(`small set: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
