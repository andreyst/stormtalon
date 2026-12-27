// Packs the baked results for the game: WebP atlases, nature.json and the contact sheet.
//   node finish.mjs            (reads out/ and out_rocks/, writes dist/ and nature.jpg)
import sharp from 'sharp';
import fs from 'node:fs';
const TREES = [
  ['jacaranda_tree', 'tree', [0.7, 1.1], 'Poly Haven jacaranda_tree'], ['island_tree_01', 'tree', [1.6, 2.6], 'Poly Haven island_tree_01'],
  ['island_tree_02', 'tree', [1.6, 2.6], 'Poly Haven island_tree_02'], ['tree_small_02', 'tree', [1.5, 2.5], 'Poly Haven tree_small_02'],
  ['fir_tree_01', 'conifer', [0.8, 1.3], 'Poly Haven fir_tree_01'], ['searsia_lucida', 'bush', [1.0, 2.0], 'Poly Haven searsia_lucida'],
  ['palm', 'palm', [0.8, 1.2], 'made here (tools/blender/nature/make_palm.py)'],
];
const ROCKS = [['rock_a', 'boulder', 'Poly Haven boulder_01'], ['rock_b', 'boulder', 'Poly Haven namaqualand_boulder_03'], ['rock_c', 'boulder', 'Poly Haven namaqualand_boulder_05'],
  ['rock_cluster', 'cluster', 'Poly Haven rock_moss_set_01'], ['stack_a', 'stack', 'Poly Haven boulder_01, piled'], ['stack_b', 'stack', 'Poly Haven rock_face_02, assembled']];
fs.mkdirSync('dist', { recursive: true });
const out = { trees: [], rocks: [] };
for (const [name, kind, scale, source] of TREES) {
  const m = JSON.parse(fs.readFileSync(`out/${name}.json`, 'utf8'));
  await sharp(`out/${name}_color.png`).webp({ quality: 84, alphaQuality: 92, effort: 5, smartSubsample: true }).toFile(`dist/${name}_color.webp`);
  await sharp(`out/${name}_normal.png`).removeAlpha().webp({ quality: 90, effort: 5, smartSubsample: true }).toFile(`dist/${name}_normal.webp`);
  out.trees.push({ name, frames: m.frames, size: m.size, centerY: m.centerY, height: m.height, color: `${name}_color.webp`, normal: `${name}_normal.webp`,
    kind, scale, trunk: m.trunk, coverage: m.coverage, source });
  console.log(name, (fs.statSync(`dist/${name}_color.webp`).size / 1e6).toFixed(2) + 'MB', (fs.statSync(`dist/${name}_normal.webp`).size / 1e6).toFixed(2) + 'MB');
}
for (const [name, kind, source] of ROCKS) {
  const m = JSON.parse(fs.readFileSync(`out_rocks/${name}.json`, 'utf8'));
  fs.copyFileSync(`out_rocks/${name}.glb`, `dist/${name}.glb`);
  out.rocks.push({ name, file: m.file, size: m.size, kind, tris: m.tris, source });
  console.log(name, (fs.statSync(`dist/${name}.glb`).size / 1e3).toFixed(0) + 'kB', m.size.join(' x '));
}
fs.writeFileSync('dist/nature.json', JSON.stringify(out, null, 1) + '\n');

// Does colour survive under fully transparent pixels? (it should not be black)
{ const { data, info } = await sharp('dist/jacaranda_tree_color.webp').raw().toBuffer({ resolveWithObject: true });
  let n = 0, s = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 0) { n++; s += data[i] + data[i + 1] + data[i + 2]; }
  console.log('transparent pixels', (n / (info.width * info.height)).toFixed(2), 'mean rgb under them', (s / n / 3).toFixed(1)); }

// Contact sheet: five frames of every tree over a meadow-and-sky backdrop, two views of every rock.
const F = 200, RS = 233, W = 5 * F + 2 * RS, H = TREES.length * F, comps = [];
const frames = [[7, 7], [6, 5], [4, 4], [2, 6], [0, 3]];
for (const [r, [name]] of TREES.entries()) for (const [k, [i, j]] of frames.entries())
  comps.push({ input: await sharp(`dist/${name}_color.webp`).extract({ left: i * 256, top: j * 256, width: 256, height: 256 }).resize(F, F).png().toBuffer(), left: k * F, top: r * F });
for (const [r, [name]] of ROCKS.entries()) for (const k of [0, 1])
  comps.push({ input: await sharp(`out_rocks/prev_${name}_${k}.jpg`).resize(RS, RS).png().toBuffer(), left: 5 * F + k * RS, top: r * RS });
const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#7fa9cf"/>` +
  TREES.map((_, r) => `<rect x="0" y="${r * F + F * 0.78}" width="${5 * F}" height="${F * 0.22}" fill="#4f6a33"/>`).join('') + '</svg>');
await sharp(bg).composite(comps).jpeg({ quality: 86 }).toFile('nature.jpg');
