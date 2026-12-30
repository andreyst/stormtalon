// Screenshot or drive the game in headless Chrome, for checking it without a GPU.
//   node tools/shot.mjs out.jpg [--q "quality=low&auto=1"] [--size 1280x720] [--wait 2]
//                               [--eval "js before the shot"] [--eval2 "js after waiting"] [--url http://...]
// Serves public/ itself on a free loopback port unless --url is given.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');
const args = process.argv.slice(2), out = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };

let server = null, base = opt('url');
if (!base) {
  server = http.createServer((req, res) => {
    const p = path.normalize(decodeURIComponent(req.url.split('?')[0]));
    const file = path.join(root, p === '/' || p === path.sep ? 'index.html' : p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
}
const url = base + (opt('q') ? '?' + opt('q') : '');
const gpu = has('gpu') ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({
  executablePath: opt('chrome', '/opt/google/chrome/chrome'), headless: true,
  args: [...gpu, '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || has('log')) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
await page.goto(url, { waitUntil: 'load' });
try { await page.waitForFunction(() => window.__ready === true || window.__failed, null, { timeout: Number(opt('timeout', 180)) * 1000 }); } catch { logs.push('[shot] page never became ready'); }
for (const k of ['eval', 'eval2', 'eval3']) {
  if (!opt(k)) continue;
  if (k !== 'eval') await page.waitForTimeout(Number(opt('wait', 1)) * 1000);
  try { const r = await page.evaluate(opt(k)); if (r !== undefined) console.log(k + ':', JSON.stringify(r)); } catch (e) { logs.push(`[${k}] ` + e.message); }
}
await page.waitForTimeout(Number(opt('wait', 1)) * 1000);
if (out && out !== '-') await page.screenshot({ path: out, timeout: 300000, type: out.endsWith('.jpg') ? 'jpeg' : 'png', ...(out.endsWith('.jpg') ? { quality: 86 } : {}) });
const stats = await page.evaluate(() => (window.__stats ? window.__stats() : null)).catch(() => null);
if (stats) console.log('stats:', JSON.stringify(stats));
for (const l of logs.slice(0, 40)) console.log(l);
await browser.close();
if (server) server.close();
