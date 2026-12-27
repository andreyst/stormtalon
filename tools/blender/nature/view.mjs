// node view.mjs <atlas_color.png> <out.jpg> "i,j i,j ..."   frames composited on sky, alpha masks below
import sharp from 'sharp';
const [src, out, list, pxArg] = process.argv.slice(2);
const PX = Number(pxArg || 256), fr = list.split(' ').map((s) => s.split(',').map(Number));
const comps = [];
for (const [k, [i, j]] of fr.entries()) {
  const f = await sharp(src).extract({ left: i * PX, top: j * PX, width: PX, height: PX }).png().toBuffer();
  comps.push({ input: f, left: k * PX, top: 0 });
  const a = await sharp(f).extractChannel(3).toColourspace('b-w').png().toBuffer();
  comps.push({ input: a, left: k * PX, top: PX });
}
await sharp({ create: { width: fr.length * PX, height: PX * 2, channels: 3, background: { r: 120, g: 165, b: 205 } } }).composite(comps).jpeg({ quality: 90 }).toFile(out);
