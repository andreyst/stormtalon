// node sheet.mjs out.jpg cols cell file... : simple contact sheet
import sharp from 'sharp';
const [out, cols, cell, ...files] = process.argv.slice(2); const C = Number(cols), S = Number(cell); const comps = [];
for (const [k, f] of files.entries()) comps.push({ input: await sharp(f).resize(S, S, { fit: 'contain', background: '#223' }).png().toBuffer(), left: (k % C) * S, top: Math.floor(k / C) * S });
await sharp({ create: { width: C * S, height: Math.ceil(files.length / C) * S, channels: 3, background: '#223' } }).composite(comps).jpeg({ quality: 85 }).toFile(out);
