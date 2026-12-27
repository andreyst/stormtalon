// node zoom.mjs out.jpg scale name:i,j ...   big views of single frames over sky
import sharp from 'sharp';
const [out, sc, ...items] = process.argv.slice(2); const S = 256 * Number(sc); const comps = [];
for (const [k, it] of items.entries()) { const [n, ij] = it.split(':'); const [i, j] = ij.split(',').map(Number);
  comps.push({ input: await sharp(`out/${n}_color.png`).extract({ left: i * 256, top: j * 256, width: 256, height: 256 }).resize(S, S, { kernel: 'cubic' }).png().toBuffer(), left: k * S, top: 0 }); }
await sharp({ create: { width: items.length * S, height: S, channels: 3, background: { r: 120, g: 165, b: 205 } } }).composite(comps).jpeg({ quality: 90 }).toFile(out);
