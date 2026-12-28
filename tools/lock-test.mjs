// Mouse capture test: Esc must pause, and Resume (or Esc again) must take the mouse back before play continues.
//   node tools/lock-test.mjs [--chrome /path/to/chrome]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.normalize(decodeURIComponent(req.url.split('?')[0]));
  const file = path.join(root, p === '/' || p === path.sep ? 'index.html' : p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: opt('chrome', '/opt/google/chrome/chrome'), headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
const st = async (label) => {
  const s = await page.evaluate(() => ({
    locked: !!document.pointerLockElement,
    screen: [...document.querySelectorAll('.screen.show')].map((e) => e.id).join(',') || 'none',
    t: window.__game ? +window.__game.mission.time.toFixed(2) : null,
    hint: document.getElementById('pauseHint')?.textContent || '',
  }));
  console.log(label.padEnd(44), JSON.stringify(s));
  return s;
};
const sleep = (ms) => page.waitForTimeout(ms);

// Headless Chrome neither frees the mouse on Esc nor applies the rules that follow, so they are
// copied here from Chrome: after the user leaves with Esc, a request is refused for 1.25 s, and
// after that unless a click or key press (Esc does not count) came just before it.
await page.addInitScript(() => {
  // Chrome's own flag cannot be used: the test driver's script calls count as gestures.
  let esc = -1e9, userExit = true, gesture = -1e9;
  const mark = (e) => { if (e.isTrusted && e.code !== 'Escape') gesture = performance.now(); };
  for (const n of ['mousedown', 'mouseup', 'keydown']) addEventListener(n, mark, true);
  const active = () => performance.now() - gesture < 5000;
  const orig = Element.prototype.requestPointerLock;
  Element.prototype.requestPointerLock = function (o) {
    const cool = performance.now() - esc < 1250;
    window.__asked = (window.__asked || 0) + 1;
    (window.__log = window.__log || []).push([Math.round(performance.now() - esc), userExit, active(), o ? 'raw' : 'plain']);
    if (userExit && (cool || !active())) {
      window.__refused = (window.__refused || 0) + 1;
      document.dispatchEvent(new Event('pointerlockerror'));
      return Promise.reject(new DOMException('refused', cool ? 'SecurityError' : 'NotAllowedError'));
    }
    userExit = false;
    return orig.call(this, o);
  };
  window.__userEsc = () => { esc = performance.now(); userExit = true; document.exitPointerLock(); };
});

await page.goto(`http://127.0.0.1:${server.address().port}/?quality=low&lite&touch=0&m=first-light&go=1`, { waitUntil: 'load' });
await page.waitForSelector('#brief.show #launch', { timeout: 120000 });
await page.click('#launch');
await page.waitForFunction(() => window.__game, null, { timeout: 240000 });
await sleep(2500);
const a0 = await st('launched (the load may outlast the click)');
if (!a0.locked) { await page.click(a0.screen === 'pause' ? '#resume' : 'canvas'); await sleep(2500); }
const a = await st('playing');

await page.evaluate(() => window.__userEsc()); await sleep(400);
const b = await st('Esc');
await page.click('#resume'); await sleep(200);
const b2 = await st('Resume clicked 0.4 s after Esc, +0.2 s');
await sleep(2500);
const c = await st('2.7 s after that click');
await sleep(1500);
const c2 = await st('1.5 s later (clock must run)');

await page.evaluate(() => window.__userEsc()); await sleep(6500);
const d0 = await st('Esc again, waited 6.5 s');
// Sent from inside the page: as in real Chrome, this Esc does not count as a gesture.
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }))); await sleep(3000);
const d = await st('Esc key to resume, 3 s later');
await sleep(1500);
const d2 = await st('1.5 s later (clock must not run blind)');
if (!d.locked) { await page.mouse.click(120, 80); await sleep(1500); }
const e = await st('after a click on the background');
await sleep(1500);
const e2 = await st('1.5 s later (clock must run)');
console.log('requests', JSON.stringify(await page.evaluate(() => [window.__asked, window.__refused, window.__log])));

const checks = {
  'launch takes the mouse': a.locked && a.screen === 'none',
  'Esc pauses': !b.locked && b.screen === 'pause',
  'never playing without the mouse': [b2, c, d, d2].every((x) => x.locked || x.screen === 'pause'),
  'Resume straight after Esc gets the mouse back': c.locked && c.screen === 'none' && c2.t > c.t,
  'Esc alone cannot resume: stays paused, asks for a click': !d.locked && d.screen === 'pause' && /click/i.test(d.hint) && d0.t === d2.t,
  'a click on the background resumes': e.locked && e.screen === 'none' && e2.t > e.t,
};
let ok = true;
for (const [k, v] of Object.entries(checks)) { console.log((v ? 'ok   ' : 'FAIL ') + k); ok = ok && v; }
console.log(ok ? 'PASS' : 'FAIL');
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
