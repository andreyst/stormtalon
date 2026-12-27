// Safari-engine (Playwright WebKit) run of the Stormtalon page as an iPhone 15 Pro in landscape.
//   node wk.mjs name.jpg [--q "auto=1"] [--wait 5] [--eval js] [--send] [--desktop] [--headed]
// Prints console errors and the memory footprint of the WebKit processes.
import { webkit } from 'playwright-core';
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
const args = process.argv.slice(2), out = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const url = `${opt("base", process.env.FLY_BASE || "http://localhost:8770")}/?${opt('q', '')}&_=${Date.now()}`;
const browser = await webkit.launch({ headless: !has('headed') });
const phone = { viewport: { width: 852, height: 393 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1' };
const ctx = await browser.newContext(has('desktop') ? { viewport: { width: 1440, height: 800 }, deviceScaleFactor: 2 } : phone);
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || has('log')) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
page.on('crash', () => logs.push('[crash] page crashed'));
const mem = () => { try { return execSync(`ps -axo rss,comm | grep -i "pw-browsers" | grep -v grep`).toString().trim().split('\n').map((l) => { const m = l.trim().match(/^(\d+)\s+(.*)$/); return `${(m[1] / 1024).toFixed(0)}MB ${m[2].split('/').pop()}`; }).join(' | '); } catch { return '?'; } };
const foot = () => { try { const pids = execSync(`pgrep -f "pw-browsers"`).toString().trim().split('\n'); return pids.map((p) => { try { const o = execSync(`footprint ${p} 2>/dev/null | grep -E "^(Footprint|.*phys_footprint)|\\[${p}\\]" | head -2`).toString().replace(/\s+/g, ' ').trim(); return o; } catch { return ''; } }).filter(Boolean).join(' || '); } catch { return '?'; } };
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
const want = opt('until', 'window.__ready === true || window.__failed');
try { await page.waitForFunction(want, null, { timeout: Number(opt('timeout', 120)) * 1000 }); } catch { logs.push('[wk] page never became ready'); }
console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
console.log('rss after load:', mem());
for (const k of ['eval', 'eval2', 'eval3']) {
  if (!opt(k)) continue;
  if (k !== 'eval') await page.waitForTimeout(Number(opt('wait', 3)) * 1000);
  try { const r = await page.evaluate(opt(k)); if (r !== undefined) console.log(k + ':', JSON.stringify(r)); } catch (e) { logs.push(`[${k}] ` + e.message); }
}
await page.waitForTimeout(Number(opt('wait', 3)) * 1000);
if (opt('fps')) {
  const fps = await page.evaluate((sec) => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t > sec * 1000) res(n / sec); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), Number(opt('fps')));
  console.log('fps:', fps.toFixed(1));
}
console.log('rss:', mem());
console.log('footprint:', foot());
fs.mkdirSync('shots', { recursive: true });
const file = `shots/flyM_${out}`;
if (out && out !== '-') await page.screenshot({ path: file, type: 'jpeg', quality: 85 }).catch((e) => logs.push('[shot] ' + e.message));
const stats = await page.evaluate(() => (window.__stats ? window.__stats() : null)).catch(() => null);
if (stats) console.log('stats:', JSON.stringify(stats));
for (const l of logs.slice(0, 30)) console.log(l.slice(0, 700));
await browser.close();
if (has('send') && out && out !== '-') { try { execFileSync('tailscale', ['file', 'cp', file, 'vibecode-vps:']); console.log('sent', file); } catch (e) { console.log('send failed', e.message); } }
