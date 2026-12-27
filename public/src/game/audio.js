// All sound is synthesised with WebAudio: no audio files to download.
import { clamp } from '../util.js';

export class Audio {
  constructor() {
    this.ctx = null; this.pos = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.last = {};
    this.volume = Number(localStorage.getItem('st.vol') ?? 0.8);
  }

  // Browsers only allow sound after a click or key press.
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = this.ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.master.connect(comp); comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // Engine: two detuned saws through a low-pass, plus rushing air.
    const e = this.eng = { o1: ctx.createOscillator(), o2: ctx.createOscillator(), f: ctx.createBiquadFilter(), g: ctx.createGain(), n: ctx.createBufferSource(), nf: ctx.createBiquadFilter(), ng: ctx.createGain() };
    e.o1.type = 'sawtooth'; e.o2.type = 'sawtooth'; e.f.type = 'lowpass'; e.f.frequency.value = 300; e.g.gain.value = 0;
    e.o1.connect(e.f); e.o2.connect(e.f); e.f.connect(e.g); e.g.connect(this.master);
    e.n.buffer = buf; e.n.loop = true; e.nf.type = 'bandpass'; e.nf.frequency.value = 600; e.nf.Q.value = 0.6; e.ng.gain.value = 0;
    e.n.connect(e.nf); e.nf.connect(e.ng); e.ng.connect(this.master);
    e.o1.start(); e.o2.start(); e.n.start();
  }

  setVolume(v) { this.volume = v; localStorage.setItem('st.vol', v); if (this.master) this.master.gain.value = v; }
  suspend(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  listen(p, yaw) { this.pos = p; this.yaw = yaw; }

  // Loudness and stereo position of a sound at (x, y, z); null when too quiet to bother.
  place(x, y, z, ref, own) {
    if (own) return { v: 1, pan: 0, delay: 0 };
    const dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z, d = Math.hypot(dx, dy, dz);
    const v = 1 / (1 + (d / ref) ** 2);
    if (v < 0.015) return null;
    // +X is to the listener's left when facing +Z.
    const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    return { v, pan: clamp(-side / (d + 30), -0.9, 0.9), delay: Math.min(d / 340, 2.5) };
  }

  limit(key, gap) { const t = this.ctx.currentTime; if (t - (this.last[key] || 0) < gap) return true; this.last[key] = t; return false; }

  out(pl, gain) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.value = gain * pl.v;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pl.pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    return g;
  }

  burst(pl, { dur, gain, f0, f1, type = 'lowpass', q = 0.7, attack = 0.002 }) {
    const ctx = this.ctx, t = ctx.currentTime + pl.delay;
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = this.out(pl, 1), e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gain, t + attack); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(e); e.connect(g);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  tone(pl, { dur, gain, f0, f1, type = 'sine', attack = 0.003 }) {
    const ctx = this.ctx, t = ctx.currentTime + pl.delay;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.out(pl, 1), e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gain, t + attack); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(g);
    o.start(t); o.stop(t + dur + 0.05);
  }

  shot(kind, x, y, z, own = false) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, kind === 'cannon' || kind === 'flak' ? 260 : 160, own);
    if (!pl || this.limit(kind + (own ? 'o' : ''), own ? 0.03 : 0.07)) return;
    if (!own) pl.v *= 0.6;
    switch (kind) {
      case 'gun': this.burst(pl, { dur: 0.09, gain: 0.5, f0: 2600, f1: 500 }); this.tone(pl, { dur: 0.07, gain: 0.35, f0: 190, f1: 70, type: 'square' }); break;
      case 'gun2': this.burst(pl, { dur: 0.07, gain: 0.35, f0: 1800, f1: 600 }); break;
      case 'cannon': this.burst(pl, { dur: 0.5, gain: 0.9, f0: 1400, f1: 90 }); this.tone(pl, { dur: 0.35, gain: 0.8, f0: 120, f1: 32 }); break;
      case 'flak': this.burst(pl, { dur: 0.16, gain: 0.5, f0: 1500, f1: 200 }); this.tone(pl, { dur: 0.12, gain: 0.4, f0: 150, f1: 50 }); break;
      case 'rocket': this.burst(pl, { dur: 0.6, gain: 0.4, f0: 700, f1: 2400, type: 'bandpass', attack: 0.05 }); break;
      case 'missile': this.burst(pl, { dur: 1.0, gain: 0.5, f0: 500, f1: 3000, type: 'bandpass', attack: 0.06 }); break;
      case 'drop': this.tone(pl, { dur: 0.2, gain: 0.25, f0: 500, f1: 250, type: 'triangle' }); break;
      case 'spit': this.burst(pl, { dur: 0.4, gain: 0.5, f0: 400, f1: 1500, type: 'bandpass', q: 3 }); break;
    }
  }

  boom(x, y, z, size) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 220 + size * 22, false);
    if (!pl || this.limit('boom', 0.05)) return;
    const k = clamp(size / 12, 0.4, 2.5);
    this.burst(pl, { dur: 0.7 + k * 0.9, gain: 0.9, f0: 900 + 600 / k, f1: 40 });
    this.tone(pl, { dur: 0.5 + k * 0.5, gain: 0.9, f0: 90 / Math.sqrt(k) + 20, f1: 24 });
  }

  hit(x, y, z, self) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 200, self);
    if (!pl || this.limit('hit' + self, 0.05)) return;
    if (self) { this.tone(pl, { dur: 0.12, gain: 0.5, f0: 320, f1: 90, type: 'square' }); this.burst(pl, { dur: 0.12, gain: 0.5, f0: 3000, f1: 800 }); }
    else this.tone({ v: 0.5, pan: 0, delay: 0 }, { dur: 0.05, gain: 0.25, f0: 1900, f1: 1300, type: 'triangle' });
  }

  step(x, y, z, size) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 90 * size, false);
    if (!pl || this.limit('step', 0.06)) return;
    this.tone(pl, { dur: 0.22, gain: 0.7 * Math.min(1.4, size), f0: 75, f1: 30 });
    this.burst(pl, { dur: 0.16, gain: 0.3, f0: 700, f1: 120 });
  }

  ui(name) {
    if (!this.ctx) return;
    const pl = { v: 1, pan: 0, delay: 0 };
    if (name === 'deny') this.tone(pl, { dur: 0.14, gain: 0.25, f0: 170, f1: 120, type: 'square' });
    else if (name === 'morph') { this.tone(pl, { dur: 0.7, gain: 0.3, f0: 90, f1: 420, type: 'sawtooth', attack: 0.1 }); this.burst(pl, { dur: 0.7, gain: 0.3, f0: 300, f1: 3000, type: 'bandpass', attack: 0.2 }); }
    else if (name === 'radio') { this.tone(pl, { dur: 0.07, gain: 0.16, f0: 1250, f1: 1250, type: 'sine' }); this.burst(pl, { dur: 0.18, gain: 0.08, f0: 2500, f1: 2500, type: 'bandpass', q: 2 }); }
    else if (name === 'lock') this.tone(pl, { dur: 0.06, gain: 0.14, f0: 1700, f1: 1700, type: 'square' });
    else if (name === 'warn') { if (!this.limit('warn', 0.33)) this.tone(pl, { dur: 0.14, gain: 0.22, f0: 880, f1: 660, type: 'square' }); }
    else if (name === 'good') { this.tone(pl, { dur: 0.25, gain: 0.2, f0: 520, f1: 780, type: 'triangle' }); }
    else if (name === 'click') this.tone(pl, { dur: 0.04, gain: 0.15, f0: 900, f1: 700, type: 'triangle' });
  }

  // Continuous engine note. power 0..1, speed in m/s.
  engine(jet, speed, boost, thrust, alive) {
    const e = this.eng; if (!e) return;
    const t = this.ctx.currentTime, k = 0.08;
    const base = jet ? 70 + speed * 0.55 + (boost ? 40 : 0) : 42 + speed * 0.9 + (thrust ? 60 : 0);
    e.o1.frequency.setTargetAtTime(base, t, k); e.o2.frequency.setTargetAtTime(base * 1.503, t, k);
    e.f.frequency.setTargetAtTime(jet ? 500 + speed * 5 : 260 + (thrust ? 500 : 0), t, k);
    e.g.gain.setTargetAtTime(alive ? (jet ? 0.075 : 0.05) : 0, t, k);
    e.nf.frequency.setTargetAtTime(jet ? 500 + speed * 9 : thrust ? 1400 : 300, t, k);
    e.ng.gain.setTargetAtTime(alive ? (jet ? 0.05 + speed * 0.0007 + (boost ? 0.1 : 0) : thrust ? 0.22 : 0.012) : 0, t, k);
  }
}
