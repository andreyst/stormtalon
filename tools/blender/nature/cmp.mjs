// node cmp.mjs <name> "i,j i,j" out.jpg : atlas frame (top) beside the independent contract render (bottom)
import sharp from 'sharp';
const [name, list, out] = process.argv.slice(2); const PX = 256; const comps = [];
for (const [k, [i, j]] of list.split(' ').map((s) => s.split(',').map(Number)).entries()) {
  comps.push({ input: await sharp(`out/raw/${name}_color.png`).extract({ left: i * PX, top: j * PX, width: PX, height: PX }).png().toBuffer(), left: k * PX, top: 0 });
  comps.push({ input: await sharp(`out/raw/verify_color_${i}_${j}.png`).png().toBuffer(), left: k * PX, top: PX });
  comps.push({ input: await sharp(`out/raw/${name}_normal.png`).extract({ left: i * PX, top: j * PX, width: PX, height: PX }).png().toBuffer(), left: k * PX, top: 2 * PX });
  comps.push({ input: await sharp(`out/raw/verify_normal_${i}_${j}.png`).png().toBuffer(), left: k * PX, top: 3 * PX });
}
await sharp({ create: { width: comps.length / 4 * PX, height: PX * 4, channels: 3, background: { r: 60, g: 60, b: 70 } } }).composite(comps).jpeg({ quality: 88 }).toFile(out);
