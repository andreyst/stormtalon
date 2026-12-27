// Copies the parts of three.js the page imports from tools/node_modules into public/vendor/three/.
// Usage: node tools/vendor.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'tools/node_modules/three');
const dst = path.join(root, 'public/vendor/three');
const ADDON_DIRS = ['controls', 'objects', 'postprocessing', 'shaders', 'math', 'utils', 'geometries', 'lights', 'lines', 'loaders'];
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(path.join(dst, 'build'), { recursive: true });
for (const f of ['three.module.js', 'three.core.js']) fs.copyFileSync(path.join(src, 'build', f), path.join(dst, 'build', f));
for (const d of ADDON_DIRS) fs.cpSync(path.join(src, 'examples/jsm', d), path.join(dst, 'examples/jsm', d), { recursive: true });
fs.copyFileSync(path.join(src, 'LICENSE'), path.join(dst, 'LICENSE'));
const v = JSON.parse(fs.readFileSync(path.join(src, 'package.json'), 'utf8')).version;
fs.writeFileSync(path.join(dst, 'VERSION'), v + '\n');
console.log('vendored three', v);
