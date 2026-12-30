// Sound check without ears: renders every sound the game makes through the real audio code into an
// offline buffer, prints how loud and how bright each is, and writes a spectrogram and a WAV.
//   node tools/sound-test.mjs [out-dir] [--synth] [--chrome /path/to/chrome]
// --synth: leave the recordings out, to hear (and measure) what the game falls back on without them.
// Columns: peak (1.0 = full scale; the game's own limiter sits after this), rms, where the energy sits
// (centroid, Hz), how much of it is below 150 Hz, and how long until it has died away.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');
const args = process.argv.slice(2), outDir = args[0] && !args[0].startsWith('--') ? args[0] : '.';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const p = path.normalize(decodeURIComponent(req.url.split('?')[0]));
  if (p === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><canvas id="c"></canvas>'); return; }
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: opt('chrome', '/opt/google/chrome/chrome'), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 700 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/blank`);

const res = await page.evaluate(async (synth) => {
  const { Audio } = await import('/src/game/audio.js');
  const SR = 44100, SLOT = 2.6;
  const far = (d) => [0, 0, d];
  // name, what to play (a: the audio object, positioned at the origin facing +Z)
  const sounds = [
    ['autocannon x6', (a) => { a.jet = false; for (let i = 0; i < 6; i++) { a.t0 += 0.07; a.shot('gun', 0, 0, 0, true); } }],
    ['pulse guns x6', (a) => { a.jet = true; for (let i = 0; i < 6; i++) { a.t0 += 0.06; a.shot('gun', 0, 0, 0, true); } a.jet = false; }],
    ['mortar', (a) => a.shot('cannon', 0, 0, 0, true)],
    ['seeker launch', (a) => a.shot('missile', 0, 0, 0, true)],
    ['bomb release', (a) => a.shot('drop', 0, 0, 0, true)],
    ['tank gun 60 m', (a) => a.shot('cannon', ...far(60))],
    ['tank gun 700 m', (a) => a.shot('cannon', ...far(700))],
    ['flak x4 150 m', (a) => { for (let i = 0; i < 4; i++) { a.t0 += 0.2; a.shot('flak', ...far(150)); } }],
    ['enemy mg x5 120 m', (a) => { for (let i = 0; i < 5; i++) { a.t0 += 0.1; a.shot('gun2', ...far(120)); } }],
    ['explosion small 40 m', (a) => a.boom(...far(40), 5)],
    ['explosion big 60 m', (a) => a.boom(...far(60), 22)],
    ['explosion big 900 m', (a) => a.boom(...far(900), 22)],
    ['hit on shield', (a) => { a.shield = true; a.hit(0, 0, 0, true); }],
    ['hit on armour', (a) => { a.shield = false; a.hit(0, 0, 0, true); a.shield = true; }],
    ['own shot lands', (a) => a.hit(0, 0, 80, false)],
    ['footsteps x3', (a) => { for (let i = 0; i < 3; i++) { a.t0 += 0.35; a.step(0, 0, 3, 1); } }],
    ['hard landing', (a) => a.step(0, 0, 0, 3)],
    ['leap', (a) => a.leap()],
    ['transform', (a) => a.ui('morph')],
    ['radio', (a) => a.ui('radio')],
    ['objective', (a) => a.ui('good')],
    ['missile warning', (a) => a.ui('warn')],
  ];
  const ENG = 3, engines = [['walker standing', [false, 0, false, false]], ['walker sprinting', [false, 22, false, false]], ['jump jets', [false, 10, false, true]], ['jet cruise 120 m/s', [true, 120, false, false]], ['jet afterburner 225 m/s', [true, 225, true, false]]];
  const MUS = 24, total = sounds.length * SLOT + engines.length * ENG + MUS * 2 + 1;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * SR), SR);
  const a = new Audio(); a.volume = 0.8; a.musicOn = true; a.start(ctx);
  if (!synth) await a.load('/assets/sounds/');
  a.mus.gain.value = 0; a.trk.gain.value = 0;                                   // music only in its own section
  const marks = [];
  let t = 0.1;
  for (const [name, fn] of sounds) { a.t0 = t; fn(a); marks.push([name, t, SLOT]); t += SLOT; }
  for (const [name, e] of engines) { a.t0 = t; a.engine(...e, true); marks.push([name, t, ENG]); t += ENG; }
  a.t0 = t; a.engine(false, 0, false, false, false);
  a.mus.gain.setValueAtTime(0.5, t + 0.3); a.trk.gain.setValueAtTime(1, t + 0.3);
  for (const [name, heat] of [['music, quiet', 0], ['music, under fire', 0.9]]) { a.t0 = t + 0.3; a.heat = heat; a.nextT = 0; a.score(MUS - 0.6); marks.push([name, t, MUS]); t += MUS; }
  const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1);

  // Loudness and brightness of each stretch.
  const fft = (re, im) => {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(ang * k), s = Math.sin(ang * k), a0 = i + k, b0 = a0 + len / 2, xr = re[b0] * c - im[b0] * s, xi = re[b0] * s + im[b0] * c; re[b0] = re[a0] - xr; im[b0] = im[a0] - xi; re[a0] += xr; im[a0] += xi; } }
  };
  const N = 2048, rows = [];
  for (const [name, t0, len] of marks) {
    const i0 = Math.floor(t0 * SR), i1 = Math.floor((t0 + len) * SR);
    let peak = 0, sum = 0, last = i0;
    for (let i = i0; i < i1; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (v > peak) peak = v; sum += L[i] * L[i]; if (v > 0.004) last = i; }
    let num = 0, den = 0, low = 0;
    for (let f = i0; f + N < i1; f += N) {
      const re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = (L[f + i] + R[f + i]) * 0.5 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
      fft(re, im);
      for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], hz = k * SR / N; num += p * hz; den += p; if (hz < 150) low += p; }
    }
    rows.push({ name, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / (i1 - i0)).toFixed(4), centroid: Math.round(num / (den || 1)), low: +(low / (den || 1)).toFixed(2), tail: +((last - i0) / SR).toFixed(2) });
  }

  // Spectrogram: time across, frequency up (log scale, 30 Hz to 16 kHz), brightness = level.
  const c = document.getElementById('c'), W = 1400, H = 520; c.width = W; c.height = H + 20;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H + 20);
  const img = g.createImageData(W, H), hop = Math.floor(L.length / W);
  for (let x = 0; x < W; x++) {
    const re = new Float64Array(N), im = new Float64Array(N), f = x * hop;
    for (let i = 0; i < N; i++) re[i] = ((L[f + i] || 0) + (R[f + i] || 0)) * 0.5 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    for (let y = 0; y < H; y++) {
      const hz = 30 * Math.pow(16000 / 30, 1 - y / H), k = Math.min(N / 2 - 1, Math.max(1, Math.round(hz * N / SR)));
      const db = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12), v = Math.max(0, Math.min(1, (db + 50) / 75)), i = (y * W + x) * 4;
      img.data[i] = 255 * Math.min(1, v * 2); img.data[i + 1] = 255 * Math.max(0, v * 2 - 0.7); img.data[i + 2] = 255 * Math.max(0, 0.6 - v); img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = '#fff'; g.font = '9px sans-serif';
  marks.forEach(([name, t0], i) => { const x = t0 * SR / hop; g.fillRect(x, 0, 1, H); g.save(); g.translate(x + 3, H + 4 + (i % 2) * 8); g.fillText(name.slice(0, 16), 0, 6); g.restore(); });
  // 16-bit stereo WAV, base64.
  const n = L.length, bytes = new Uint8Array(44 + n * 4), dv = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { rows, png: c.toDataURL('image/png'), wav: btoa(bin), seconds: +(n / SR).toFixed(1), recorded: Object.keys(a.smp).sort(), loops: !!a.rec, tracks: !!a.tracks };
}, args.includes('--synth'));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'sounds.png'), Buffer.from(res.png.split(',')[1], 'base64'));
fs.writeFileSync(path.join(outDir, 'sounds.wav'), Buffer.from(res.wav, 'base64'));
console.log('sound'.padEnd(26), 'peak'.padStart(6), 'rms'.padStart(7), 'centroid'.padStart(9), 'low'.padStart(5), 'tail'.padStart(6));
for (const r of res.rows) console.log(r.name.padEnd(26), String(r.peak).padStart(6), String(r.rms).padStart(7), String(r.centroid).padStart(9), String(r.low).padStart(5), String(r.tail).padStart(6));
console.log(`recorded: ${res.recorded.join(' ') || 'none'}; engine loops ${res.loops ? 'on' : 'off'}; recorded score ${res.tracks ? 'on' : 'off'}`);
console.log(`${res.seconds} s rendered: ${path.join(outDir, 'sounds.wav')}, ${path.join(outDir, 'sounds.png')}`);
await browser.close(); server.close();
