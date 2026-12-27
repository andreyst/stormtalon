// Real-GPU screenshots and frame timing of the Stormtalon page, run headless on this laptop.
//   node shot.mjs name.jpg [--q "quality=high&auto=1"] [--size 1600x900] [--wait 2]
//                          [--eval js] [--eval2 js] [--eval3 js] [--fps 3] [--log] [--send]
// Writes shots/name.jpg; with --send it is sent to the VPS as flyM_name.jpg.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const args = process.argv.slice(2), out = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const [w, h] = opt('size', '1600x900').split('x').map(Number);
const url = `${opt("base", process.env.FLY_BASE || "http://localhost:8770")}/?${opt('q', '')}&_=${Date.now()}`;
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('dpr', 1)), bypassCSP: true });
const page = await ctx.newPage();
await page.route('**/*', (r) => r.continue({ headers: { ...r.request().headers(), 'cache-control': 'no-cache' } }));
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || has('log')) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
try { await page.waitForFunction(() => window.__ready === true || window.__failed, null, { timeout: Number(opt('timeout', 90)) * 1000 }); } catch { logs.push('[shot] page never became ready'); }
console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
for (const k of ['eval', 'eval2', 'eval3']) {
  if (!opt(k)) continue;
  if (k !== 'eval') await page.waitForTimeout(Number(opt('wait', 2)) * 1000);
  try { const r = await page.evaluate(opt(k)); if (r !== undefined) console.log(k + ':', JSON.stringify(r)); } catch (e) { logs.push(`[${k}] ` + e.message); }
}
await page.waitForTimeout(Number(opt('wait', 2)) * 1000);
if (opt('fps')) {
  const fps = await page.evaluate((sec) => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t > sec * 1000) res(n / sec); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), Number(opt('fps')));
  console.log('fps:', fps.toFixed(1));
}
fs.mkdirSync('shots', { recursive: true });
const file = `shots/flyM_${out}`;
if (out && out !== '-') await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
const stats = await page.evaluate(() => (window.__stats ? window.__stats() : null)).catch(() => null);
if (stats) console.log('stats:', JSON.stringify(stats));
for (const l of logs.slice(0, 30)) console.log(l.slice(0, 600));
await browser.close();
if (has('send') && out && out !== '-') { try { execFileSync('tailscale', ['file', 'cp', file, 'vibecode-vps:']); console.log('sent', file); } catch (e) { console.log('send failed', e.message); } }
