// node fetch.mjs <asset> [fmt=blend] [res=1k]  -> src/<asset>/...   (Poly Haven, CC0)
import fs from 'node:fs'; import path from 'node:path';
const [asset, fmt = 'blend', res = '1k'] = process.argv.slice(2);
const UA = { 'User-Agent': 'asset-fetch-script' };
const files = await (await fetch(`https://api.polyhaven.com/files/${asset}`, { headers: UA })).json();
const main = files[fmt][res][fmt];
const dir = path.join('src', asset);
async function get(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(r.status + ' ' + url);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}
await get(main.url, path.join(dir, path.basename(new URL(main.url).pathname)));
for (const [rel, inc] of Object.entries(main.include || {})) await get(inc.url, path.join(dir, rel));
let total = 0; const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : (total += fs.statSync(p).size); } }; walk(dir);
console.log(asset, fmt, res, (total / 1e6).toFixed(1) + 'MB');
