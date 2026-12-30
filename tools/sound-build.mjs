// Turns the generated clips in tools/cache/sounds/raw into the files the game loads:
// public/assets/sounds/<name>.mp3 and index.json.
//   node tools/sound-build.mjs
// A clip holding several events (four gun shots, say) is cut into one file per event, found by
// listening for where the sound starts and where it has died away, not by the clock.
// One-off sounds and loops are mono (the game places them left or right itself); music is stereo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Mp3Encoder } from '@breezystack/lamejs';
import { SOUNDS } from './sounds.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), raw = path.join(here, 'cache', 'sounds', 'raw'), out = path.join(path.dirname(here), 'public', 'assets', 'sounds');
fs.mkdirSync(out, { recursive: true });

function readWav(file) {
  const b = fs.readFileSync(file); let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) { const id = b.toString('latin1', p, p + 4), len = b.readUInt32LE(p + 4); if (id === 'fmt ') fmt = p + 8; if (id === 'data') { data = [p + 8, Math.min(len, b.length - p - 8)]; break; } p += 8 + len + (len & 1); }
  const ch = b.readUInt16LE(fmt + 2), sr = b.readUInt32LE(fmt + 4), bits = b.readUInt16LE(fmt + 14);
  if (b.readUInt16LE(fmt) !== 1 || bits !== 16) throw new Error(`${file}: not 16-bit PCM`);
  const n = Math.floor(data[1] / 2 / ch), chans = Array.from({ length: ch }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) chans[c][i] = b.readInt16LE(data[0] + (i * ch + c) * 2) / 32768;
  return { sr, chans };
}
const mono = (w) => { if (w.chans.length === 1) return w.chans[0]; const [l, r] = w.chans, m = new Float32Array(l.length); for (let i = 0; i < m.length; i++) m[i] = (l[i] + r[i]) * 0.5; return m; };
const peak = (d) => { let p = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > p) p = v; } return p; };
const rms = (d) => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, d.length)); };
const scale = (d, k) => { for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k)); return d; };

function mp3(file, chans, sr, kbps) {
  const enc = new Mp3Encoder(chans.length, sr, kbps), parts = [];
  const pcm = chans.map((d) => { const o = new Int16Array(d.length); for (let i = 0; i < d.length; i++) o[i] = Math.round(d[i] * 32767); return o; });
  for (let i = 0; i < pcm[0].length; i += 1152) { const b = enc.encodeBuffer(pcm[0].subarray(i, i + 1152), pcm[1] && pcm[1].subarray(i, i + 1152)); if (b.length) parts.push(Buffer.from(b)); }
  const e = enc.flush(); if (e.length) parts.push(Buffer.from(e));
  fs.writeFileSync(file, Buffer.concat(parts)); return fs.statSync(file).size;
}

// Where each event in a clip starts and ends, in samples.
function events(d, sr, keep) {
  const W = Math.floor(sr * 0.005), n = Math.floor(d.length / W), env = new Float32Array(n);
  for (let i = 0; i < n; i++) env[i] = rms(d.subarray(i * W, (i + 1) * W));
  const top = Math.max(...env), on = top * 0.08, off = top * 0.006, quiet = 24, found = [];        // 24 windows = 120 ms of quiet ends an event
  let i = 0;
  while (i < n) {
    if (env[i] < on) { i++; continue; }
    let a = i; while (a > 0 && i - a < 6 && env[a - 1] > off) a--;                                  // back up over the first few milliseconds of the attack
    let b = i, still = 0, hi = 0;
    while (b < n && still < quiet && (b - a) * W < keep * sr) { if (env[b] > hi) hi = env[b]; still = env[b] < off ? still + 1 : 0; b++; }
    found.push({ a: a * W, b: (b - (still >= quiet ? still - 4 : 0)) * W, hi });
    i = b; while (i < n && env[i] > off) i++;                                                       // anything left of a take that was cut short
  }
  const loud = Math.max(...found.map((f) => f.hi));
  return found.filter((f) => f.hi > loud * 0.3 && f.b - f.a > sr * 0.08);
}
const fades = (d, sr, inMs, outMs) => { const a = Math.floor(sr * inMs / 1000), b = Math.min(d.length, Math.floor(sr * outMs / 1000)); for (let i = 0; i < a; i++) d[i] *= i / a; for (let i = 0; i < b; i++) d[d.length - 1 - i] *= (i / b) ** 1.5; return d; };

const index = {}; let total = 0;
for (const s of SOUNDS) {
  const file = path.join(raw, s.id + '.wav');
  if (!fs.existsSync(file)) { console.log(`${s.id.padEnd(8)} missing: the game will synthesise it`); continue; }
  const w = readWav(file), sr = w.sr;
  for (const f of fs.readdirSync(out)) if (f === s.id + '.mp3' || new RegExp(`^${s.id}_\\d+\\.mp3$`).test(f)) fs.unlinkSync(path.join(out, f));
  if (s.kind === 'shot') {
    const d = mono(w), ev = events(d, sr, s.keep), info = [];
    ev.forEach((e, k) => {
      const t = fades(d.slice(e.a, e.b), sr, 1, e.b - e.a >= s.keep * sr - 1 ? 120 : 30); scale(t, 0.9 / peak(t));
      total += mp3(path.join(out, `${s.id}_${k + 1}.mp3`), [t], sr, 112); info.push(`${(e.a / sr).toFixed(2)}+${((e.b - e.a) / sr).toFixed(2)}`);
    });
    if (ev.length) index[s.id] = { n: ev.length };
    console.log(`${s.id.padEnd(8)} ${ev.length} take${ev.length === 1 ? '' : 's'}${s.takes && ev.length !== s.takes ? ` (asked for ${s.takes})` : ''}: ${info.join('  ')}`);
  } else if (s.kind === 'loop') {
    // Drop the ends, where a generated clip may swell or fade; the game joins what is left into a circle.
    const d = mono(w).slice(Math.floor(sr * 0.7), w.chans[0].length - Math.floor(sr * 0.6)), h = Math.floor(d.length / 2);
    const drift = rms(d.subarray(h)) / (rms(d.subarray(0, h)) || 1e-6);
    scale(d, Math.min(0.1 / rms(d), 0.9 / peak(d)));
    total += mp3(path.join(out, s.id + '.mp3'), [d], sr, 96); index[s.id] = { loop: true };
    console.log(`${s.id.padEnd(8)} loop ${(d.length / sr).toFixed(1)} s, second half ${(20 * Math.log10(drift)).toFixed(1)} dB against the first`);
  } else {
    const chans = w.chans.map((c) => c.slice()), k = 0.9 / Math.max(...chans.map(peak)); chans.forEach((c) => scale(c, k));
    total += mp3(path.join(out, s.id + '.mp3'), chans, sr, 112); index[s.id] = { music: true };
    const m = mono({ chans }), q = Math.floor(m.length / 4);
    console.log(`${s.id.padEnd(8)} music ${(m.length / sr).toFixed(1)} s, level by quarter: ${[0, 1, 2, 3].map((i) => rms(m.subarray(i * q, (i + 1) * q)).toFixed(3)).join(' ')}`);
  }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
console.log(`${Object.keys(index).length} sounds, ${(total / 1024).toFixed(0)} KB`);
