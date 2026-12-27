// Lists the models present in public/assets/models so the game knows which to load.
//   node tools/models-index.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public/assets/models');
const names = fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).sort();
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(names));
console.log(names.length, 'models:', names.join(' '));
