// Downloads CC0 ground textures from Poly Haven and writes web-sized copies to public/assets/tex/.
// Usage: node fetch-textures.mjs      (cached downloads in tools/cache/ph are reused)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cache = path.join(root, 'tools/cache/ph');
const out = path.join(root, 'public/assets/tex');
const UA = 'asset-fetch-script';

// The order here is the layer order in the terrain shader's texture arrays.
const LAYERS = [
  ['grass', 'leafy_grass'],
  ['forest', 'forest_leaves_03'],
  ['rock', 'rock_face_03'],
  ['crag', 'aerial_rocks_02'],
  ['sand', 'sand_01'],
  ['concrete', 'concrete_floor_worn_001'],
  ['dirt', 'forest_ground_04'],
];
const MAPS = { c: ['Diffuse', 84], n: ['nor_gl', 90] };

async function get(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return;
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

fs.mkdirSync(out, { recursive: true });
const manifest = [];
for (const [name, id] of LAYERS) {
  const listFile = path.join(cache, id, 'files.json');
  if (!fs.existsSync(listFile)) {
    const r = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`${r.status} listing ${id}`);
    fs.mkdirSync(path.dirname(listFile), { recursive: true });
    fs.writeFileSync(listFile, await r.text());
  }
  const files = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  for (const [short, [key, quality]] of Object.entries(MAPS)) {
    const entry = files[key]?.['2k']?.jpg || files[key]?.['1k']?.jpg;
    if (!entry) throw new Error(`no ${key} for ${id}`);
    const src = path.join(cache, id, `${key}.jpg`);
    await get(entry.url, src);
    for (const size of [1024, 512]) {
      await sharp(src).resize(size, size, { kernel: 'lanczos3' }).jpeg({ quality, mozjpeg: true }).toFile(path.join(out, `${name}_${short}_${size}.jpg`));
    }
  }
  manifest.push({ name, source: id });
  console.log(name, '<-', id);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ license: 'CC0, polyhaven.com', layers: manifest }, null, 1) + '\n');
