// Sound. Guns, explosions, footfalls, engines and the score are recordings (assets/sounds, made by
// tools/sound-gen.mjs and sound-build.mjs) loaded after the game has started; until one has arrived,
// or if it never does, the same sound is synthesised here from a few layers (a thump, a body of
// filtered noise, a crack, a tail), so the game is never silent and never waits for a download.
//
// Either way a sound is sent through a filter that dulls it with distance, placed left or right, and
// fed to a reverb that stands in for the open air and the hills: far away is quieter, duller, later
// and wetter.
import { clamp, store } from '../util.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const HERE = { v: 1, pan: 0, delay: 0, lp: 18000, wet: 0.1 };

// The score: D minor, four bars to a chord. Each row is the notes of one chord, low to high.
const CHORDS = [[73.42, 110, 146.83, 174.61], [58.27, 87.31, 116.54, 174.61], [87.31, 130.81, 174.61, 220], [65.41, 98, 130.81, 196]];
const BELLS = [293.66, 349.23, 392, 440, 523.25, 587.33];
const STEP = 60 / 92 / 4;                       // one sixteenth note, seconds
const DRUM = [1, 0, 0, 0.6, 0, 0, 0.8, 0, 1, 0, 0.6, 0, 0, 0.8, 0, 0.5];

// How loud each recording plays (they are all stored at full level). `under`: how much of the
// synthesised engine stays beneath the recorded one.
const G = { gun: 0.8, mortar: 0.9, tank: 1.3, boom: 1, impact: 0.6, shield: 0.6, armour: 1, step: 0.9, slam: 0.7, leap: 0.9, morph: 0.2, jet: 0.5, burner: 0.45, wind: 0.5, hum: 0.3, jets: 0.7, under: 0.35, music: 0.3 };
// The recording that stands for each kind of shot: name, level, pitch.
const RECORDED = { gun: ['mg', 0.9, 1], gun2: ['mg', 0.9, 1.18], flak: ['flak', 1, 1], missile: ['missile', 0.55, 1], rocket: ['missile', 0.45, 1.25], drop: ['drop', 0.35, 1] };

export class Audio {
  constructor() {
    this.ctx = null; this.pos = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.last = {};
    this.volume = Number(store.get('st.vol') ?? 0.8);
    this.musicOn = store.get('st.music') !== '0';
    this.t0 = 0;                                 // added to every start time (used when rendering offline)
    this.jet = false; this.shield = true; this.heat = 0; this.voices = 0;
    this.smp = {}; this.lastTake = {}; this.rec = null; this.tracks = null;      // recordings: one-off takes, engine loops, music
  }

  // Browsers only allow sound after a click or key press. `given`: a context to use (an offline one, for tests).
  start(given = null) {
    if (this.ctx) { this.ctx.resume && this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!given && !C) return;
    const ctx = this.ctx = given || new C(), sr = ctx.sampleRate;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    this.master.connect(comp); comp.connect(ctx.destination);
    // Noise: white for cracks and hiss, brown (white with the top rolled off) for rumble and roar.
    const mk = (sec, brown) => {
      const len = Math.floor(sr * sec), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0); let b = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; } else d[i] = w; }
      return buf;
    };
    this.white = mk(2, false); this.brown = mk(4, true);
    // Reverb: a few early echoes (the nearest hillside) and a tail that darkens as it dies.
    const rl = Math.floor(sr * 2.6), ir = ctx.createBuffer(2, rl, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < rl; i++) { const k = i / rl, a = 0.5 - 0.42 * k; lp += ((Math.random() * 2 - 1) - lp) * a; d[i] = lp * Math.pow(1 - k, 3.2) * 0.9; }
      for (const [t, g] of [[0.07 + c * 0.013, 0.7], [0.15 - c * 0.02, 0.5], [0.24 + c * 0.03, 0.35], [0.41, 0.22]]) d[Math.floor(t * sr)] += g * (c ? -1 : 1);
    }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.55; this.verb.connect(vg); vg.connect(this.master);
    // Grit for explosions and big guns.
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 3.2); }
    this.curve = curve;
    this.engines();
    // Music has its own level, under everything else.
    this.mus = ctx.createGain(); this.mus.gain.value = this.musicOn ? 0.5 : 0; this.mus.connect(this.master);
    const mv = ctx.createGain(); mv.gain.value = 0.5; this.mus.connect(mv); mv.connect(this.verb);
    this.padF = ctx.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 850; this.padF.Q.value = 0.4; this.padF.connect(this.mus);
    this.beat = 0; this.nextT = 0;
    // Recorded music goes straight to the output: it brings its own room with it.
    this.trk = ctx.createGain(); this.trk.gain.value = this.musicOn ? 1 : 0; this.trk.connect(this.master);
    if (!given) this.load();
  }

  // ---- Recordings -------------------------------------------------------------------------------

  // Fetches the recorded sounds: one-off takes first, then the engine loops, then the music.
  async load(base = 'assets/sounds/') {
    const ctx = this.ctx; this.base = base;
    let index; try { index = await (await fetch(base + 'index.json')).json(); } catch { return; }
    const ids = Object.keys(index);
    // Where a take really starts: a decoded MP3 has a few milliseconds of nothing in front of it.
    const lead = (buf) => { const d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++; return Math.max(0, i / buf.sampleRate - 0.001); };
    await Promise.all(ids.filter((id) => index[id].n).map(async (id) => {
      try { const list = []; for (let k = 1; k <= index[id].n; k++) { const buf = await this.grab(`${id}_${k}`); list.push({ buf, off: lead(buf) }); } this.smp[id] = list; } catch { /* synthesised instead */ }
    }));
    try {
      const loops = ids.filter((id) => index[id].loop), bufs = await Promise.all(loops.map((id) => this.grab(id)));
      loops.forEach((id, i) => { this.smp[id] = [{ buf: this.circle(bufs[i]), off: 0 }]; });
      this.loops();
    } catch { /* synthesised instead */ }
    this.hasMusic = ids.filter((id) => index[id].music);
    if (this.musicOn) await this.loadMusic();
  }

  async grab(name) {
    const r = await fetch(this.base + name + '.mp3'); if (!r.ok) throw new Error(name);
    const raw = await r.arrayBuffer();
    return new Promise((ok, no) => this.ctx.decodeAudioData(raw, ok, no));
  }

  // The two scores (quiet and battle) are large, so they are only fetched if music is on.
  async loadMusic() {
    if (this.tracks || this.fetching || !this.hasMusic || this.hasMusic.length < 2) return;
    this.fetching = true;
    try {
      const bufs = await Promise.all(['calm', 'battle'].map((id) => this.grab(id)));
      this.tracks = bufs.map((buf) => { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.trk); return { buf, g, next: 0 }; });
    } catch { /* the synthesised score plays on */ }
    this.fetching = false;
  }

  // Joins a steady recording into a circle: its last moments are folded over its first, so that it
  // can repeat for ever without a seam.
  circle(buf, fold = 0.4, cut = 0.08) {
    const sr = buf.sampleRate, c = Math.floor(cut * sr), x = Math.floor(fold * sr), n = buf.length - 2 * c - x;
    const out = this.ctx.createBuffer(buf.numberOfChannels, n, sr);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const src = buf.getChannelData(ch), d = out.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = src[c + i];
      for (let i = 0; i < x; i++) { const k = i / x * Math.PI / 2; d[i] = src[c + n + i] * Math.cos(k) + src[c + i] * Math.sin(k); }
    }
    return out;
  }

  // Plays one of the recorded takes of `name` into a bus, never the same one twice running and never
  // at quite the same pitch. false when there is no recording (the caller then synthesises the sound).
  take(bus, name, gain = 1, rate = 1, at = 0) {
    const list = this.smp[name]; if (!list || !list.length) return false;
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === this.lastTake[name]) i = (i + 1) % list.length; this.lastTake[name] = i;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = list[i].buf; s.playbackRate.value = rate * rnd(0.95, 1.06); g.gain.value = gain;
    s.connect(g); g.connect(bus); s.start(bus.t + at, list[i].off);
    return true;
  }

  setVolume(v) { this.volume = v; store.set('st.vol', v); if (this.master) this.master.gain.value = v; }
  setMusic(on) {
    this.musicOn = on; store.set('st.music', on ? '1' : '0'); if (!this.mus) return;
    this.mus.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.3); this.trk.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.3);
    if (on) this.loadMusic();
  }
  suspend(on) { if (this.ctx && this.ctx.suspend) on ? this.ctx.suspend() : this.ctx.resume(); }
  listen(p, yaw) { this.pos = p; this.yaw = yaw; }
  now() { return this.ctx.currentTime + this.t0; }

  // How a sound at (x, y, z) reaches the pilot: loudness, left or right, how late, how dull, how much
  // of it is echo. null when it is too quiet to bother with (or too many sounds are already playing).
  place(x, y, z, ref, own) {
    if (own) return HERE;
    const dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z, d = Math.hypot(dx, dy, dz);
    const v = 1 / (1 + (d / ref) ** 2);
    if (v < 0.012 || (this.voices > 26 && v < 0.2)) return null;
    // +X is to the listener's left when facing +Z.
    const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    return { v, pan: clamp(-side / (d + 30), -0.9, 0.9), delay: Math.min(d / 340, 2.5), lp: clamp(17000 / (1 + d / 160), 450, 17000), wet: clamp(0.1 + d / 1400, 0.1, 0.6) };
  }

  limit(key, gap) { const t = this.ctx.currentTime + this.t0; if (t - (this.last[key] || -9) < gap) return true; this.last[key] = t; return false; }

  // The path one sound takes to the ear. Its layers are connected to the node this returns.
  bus(pl, gain = 1, life = 2) {
    const ctx = this.ctx, f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = pl.lp; f.Q.value = 0.3;
    g.gain.value = gain * pl.v; f.connect(g);
    if (ctx.createStereoPanner && pl.pan) { const p = ctx.createStereoPanner(); p.pan.value = pl.pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    const s = ctx.createGain(); s.gain.value = pl.wet; g.connect(s); s.connect(this.verb);
    this.voices++; setTimeout(() => { this.voices--; }, (life + pl.delay) * 1000);
    f.t = this.now() + pl.delay;
    return f;
  }

  // A burst of filtered noise. f0 -> f1: the filter's sweep. at: seconds after the sound's start.
  noise(bus, { dur, gain, f0, f1 = f0, type = 'lowpass', q = 0.7, attack = 0.002, at = 0, brown = false, grit = false }) {
    const ctx = this.ctx, t = bus.t + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain();
    s.buffer = brown ? this.brown : this.white; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gain, t + attack); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    if (grit) { const w = ctx.createWaveShaper(); w.curve = this.curve; f.connect(w); w.connect(e); } else f.connect(e);
    e.connect(bus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  // A pitched layer, sweeping f0 -> f1.
  tone(bus, { dur, gain, f0, f1 = f0, type = 'sine', attack = 0.003, at = 0 }) {
    const ctx = this.ctx, t = bus.t + at, o = ctx.createOscillator(), e = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(gain, t + attack); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---- Weapons ----------------------------------------------------------------------------------

  shot(kind, x, y, z, own = false) {
    if (!this.ctx) return;
    const big = kind === 'cannon' || kind === 'flak';
    const pl = this.place(x, y, z, big ? 300 : 170, own);
    if (!pl || this.limit(kind + (own ? 'o' : ''), own ? 0.03 : 0.07)) return;
    const k = rnd(0.94, 1.07);                   // no two shots quite alike
    if (own && kind === 'gun') {
      const b = this.bus(pl, 0.55, 0.6);
      if (this.take(b, this.jet ? 'pulse' : 'gun', G.gun)) return;
      if (this.jet) {
        // Pulse guns: a bright, hard zap.
        this.tone(b, { dur: 0.085, gain: 0.3, f0: 2300 * k, f1: 330, type: 'sawtooth' });
        this.noise(b, { dur: 0.05, gain: 0.5, f0: 5200, type: 'highpass', q: 0.5 });
        this.tone(b, { dur: 0.07, gain: 0.5, f0: 170 * k, f1: 70 });
      } else {
        // Autocannon: a heavy bark with the breech clattering behind it.
        this.noise(b, { dur: 0.012, gain: 0.9, f0: 4200, type: 'highpass' });
        this.noise(b, { dur: 0.1, gain: 0.8, f0: 1500 * k, f1: 380, type: 'bandpass', q: 0.9, grit: true });
        this.tone(b, { dur: 0.11, gain: 0.9, f0: 150 * k, f1: 52 });
        this.noise(b, { dur: 0.05, gain: 0.2, f0: 3400, type: 'bandpass', q: 3, at: 0.04 });
      }
      return;
    }
    const b = this.bus(pl, own ? 0.8 : 0.5, big ? 1.4 : 0.8);
    const rec = kind === 'cannon' ? (own ? ['mortar', G.mortar, 1] : ['tank', G.tank, 1]) : RECORDED[kind];
    if (rec && this.take(b, rec[0], rec[1], rec[2])) return;
    switch (kind) {
      case 'gun': case 'gun2':
        this.noise(b, { dur: 0.012, gain: 0.6, f0: 3800, type: 'highpass' });
        this.noise(b, { dur: 0.085, gain: 0.6, f0: (kind === 'gun' ? 1300 : 1900) * k, f1: 420, type: 'bandpass', q: 1 });
        this.tone(b, { dur: 0.08, gain: 0.5, f0: 190 * k, f1: 70 });
        break;
      case 'cannon':
        if (own) {
          // The mortar: a hollow thump out of the tube, and the bomb's whistle going up.
          this.tone(b, { dur: 0.32, gain: 1, f0: 190, f1: 44 });
          this.noise(b, { dur: 0.22, gain: 0.7, f0: 320, type: 'bandpass', q: 3.5, grit: true });
          this.noise(b, { dur: 0.02, gain: 0.5, f0: 3000, type: 'highpass' });
          this.tone(b, { dur: 0.9, gain: 0.05, f0: 1500, f1: 2600, attack: 0.2, at: 0.1 });
        } else {
          // A tank gun: crack, then the boom rolling after it.
          this.noise(b, { dur: 0.02, gain: 0.9, f0: 3500, type: 'highpass' });
          this.noise(b, { dur: 0.55, gain: 0.9, f0: 1700 * k, f1: 90, grit: true });
          this.tone(b, { dur: 0.42, gain: 0.9, f0: 120 * k, f1: 34 });
          this.noise(b, { dur: 0.3, gain: 0.5, f0: 850 * k, f1: 300, type: 'bandpass', q: 1 });
          this.noise(b, { dur: 0.9, gain: 0.25, f0: 400, f1: 80, brown: true, at: 0.05 });
        }
        break;
      case 'flak':
        this.noise(b, { dur: 0.015, gain: 0.7, f0: 4000, type: 'highpass' });
        this.noise(b, { dur: 0.17, gain: 0.7, f0: 1900 * k, f1: 240, grit: true });
        this.tone(b, { dur: 0.14, gain: 0.6, f0: 165 * k, f1: 52 });
        break;
      case 'rocket':
        this.noise(b, { dur: 0.7, gain: 0.5, f0: 600, f1: 2600, type: 'bandpass', q: 0.8, attack: 0.04 });
        this.noise(b, { dur: 0.5, gain: 0.4, f0: 260, f1: 120, brown: true, attack: 0.03 });
        break;
      case 'missile':
        this.noise(b, { dur: 0.06, gain: 0.5, f0: 2500, type: 'highpass' });
        this.noise(b, { dur: 1.2, gain: 0.6, f0: 480, f1: 3200, type: 'bandpass', q: 0.7, attack: 0.07 });
        this.noise(b, { dur: 0.9, gain: 0.5, f0: 300, f1: 110, brown: true, attack: 0.05, grit: true });
        break;
      case 'drop':
        // A bomb let go: the shackle's clack, then its whistle falling away.
        this.noise(b, { dur: 0.03, gain: 0.4, f0: 2400, type: 'bandpass', q: 4 });
        this.tone(b, { dur: 1.1, gain: 0.07, f0: 1900, f1: 950, attack: 0.15, at: 0.05 });
        break;
      case 'spit':
        this.noise(b, { dur: 0.45, gain: 0.5, f0: 380, f1: 1700, type: 'bandpass', q: 4 });
        this.tone(b, { dur: 0.4, gain: 0.2, f0: 240, f1: 520, type: 'sawtooth' });
        break;
    }
  }

  // An explosion of a given size (metres, roughly) at (x, y, z).
  boom(x, y, z, size) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 260 + size * 24, false);
    if (!pl || this.limit('boom', 0.045)) return;
    const k = clamp(size / 12, 0.35, 2.6), near = clamp(1.2 - pl.delay * 2.2, 0, 1), b = this.bus(pl, 0.85, 3);
    // A shell burst for the small ones, a vehicle going up for the big; smaller is pitched higher.
    if (k > 0.95 && this.smp.blast ? this.take(b, 'blast', G.boom * clamp(0.35 + k * 0.15, 0.5, 0.75), clamp(1.35 - k * 0.2, 0.8, 1.15)) : this.take(b, 'boom', G.boom * clamp(0.75 + k * 0.5, 0.9, 1.3), clamp(1.3 - k * 0.3, 0.85, 1.25))) {
      // The big recording is nearly all weight: its crack and tearing middle are added, so it carries on a small speaker.
      if (k > 0.95 && this.smp.blast) { this.noise(b, { dur: 0.03, gain: 0.8 * near + 0.001, f0: 2200, type: 'highpass' }); this.noise(b, { dur: 0.55, gain: 0.45, f0: 2400, f1: 260, type: 'bandpass', q: 0.6, grit: true }); }
      return;
    }
    this.noise(b, { dur: 0.03, gain: 0.9 * near + 0.001, f0: 2200, type: 'highpass' });                         // the crack
    this.noise(b, { dur: 0.5 + k * 0.7, gain: 1, f0: (1500 + 700 / k) * rnd(0.85, 1.15), f1: 55, grit: true });      // the body
    this.tone(b, { dur: 0.45 + k * 0.5, gain: 1, f0: 82 / Math.sqrt(k) + 26, f1: 22 });                          // the thump
    this.noise(b, { dur: 1.2 + k * 1.3, gain: 0.5, f0: 300, f1: 45, brown: true, attack: 0.05, at: 0.06 });     // the rumble after it
    if (near > 0.3 && k > 0.7) for (let i = 0; i < 3; i++) this.noise(b, { dur: 0.09, gain: 0.16 * near, f0: rnd(1500, 4200), type: 'bandpass', q: 5, at: rnd(0.25, 1.1) });   // bits coming down
  }

  // A shot striking: on the Talon (its shield crackles, its armour rings), or one of the Talon's own landing.
  hit(x, y, z, self) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 200, self);
    if (!pl || this.limit('hit' + self, 0.05)) return;
    const b = this.bus(self ? HERE : { ...HERE, v: 0.5 }, 1, 0.5);
    if (!self) {
      // The pilot's own shot landing: a tick in the headset that says so, and the strike itself where it happened.
      this.tone(b, { dur: 0.045, gain: 0.2, f0: 2150, f1: 1750, type: 'triangle' }); this.tone(b, { dur: 0.03, gain: 0.1, f0: 3350 });
      if (this.smp.impact) this.take(this.bus(pl, 0.5, 0.5), 'impact', G.impact);
      return;
    }
    if (this.take(b, this.shield ? 'shield' : 'armour', this.shield ? G.shield : G.armour)) return;
    if (this.shield) {
      this.noise(b, { dur: 0.13, gain: 0.5, f0: 3600, f1: 1500, type: 'bandpass', q: 3 });
      this.tone(b, { dur: 0.12, gain: 0.18, f0: 880, f1: 420, type: 'sawtooth' });
    } else {
      for (const [f, g] of [[430, 0.35], [1130, 0.22], [1870, 0.14]]) this.tone(b, { dur: 0.16, gain: g, f0: f * rnd(0.97, 1.03) });
      this.noise(b, { dur: 0.06, gain: 0.5, f0: 2800, f1: 700 });
      this.tone(b, { dur: 0.12, gain: 0.5, f0: 120, f1: 50 });
    }
  }

  // A footfall of a walking machine. size 1: the Talon; bigger for a Strider or a hard landing.
  step(x, y, z, size) {
    if (!this.ctx) return;
    const pl = this.place(x, y, z, 90 * size, false);
    if (!pl || this.limit('step', 0.06)) return;
    const b = this.bus(pl, Math.min(1.4, 0.6 + size * 0.25), 0.8), k = rnd(0.92, 1.08);
    if (size >= 2 ? this.take(b, 'slam', G.slam) : this.take(b, 'step', G.step, 1 / Math.pow(size, 0.35))) {
      // The recording is the foot on the stone; the weight coming down behind it is added here.
      if (size < 2) { this.tone(b, { dur: 0.24, gain: 0.55, f0: 78 * k, f1: 30 }); this.tone(b, { dur: 0.13, gain: 0.4, f0: 190 * k, f1: 75, type: 'triangle' }); }
      return;
    }
    this.tone(b, { dur: 0.26, gain: 0.8, f0: 78 * k, f1: 30 });
    this.tone(b, { dur: 0.14, gain: 0.5, f0: 190 * k, f1: 75, type: 'triangle' });                   // the same thud, where a small speaker can play it
    this.noise(b, { dur: 0.18, gain: 0.75, f0: 950 * k, f1: 180, grit: true });
    this.noise(b, { dur: 0.05, gain: 0.3, f0: 1900 * k, type: 'bandpass', q: 3 });                  // metal on stone
    this.tone(b, { dur: 0.11, gain: 0.035, f0: 260 * k, f1: 150, type: 'sawtooth', at: 0.05 });    // the leg taking the weight
  }

  // The jump jets kicking the walker off the ground.
  leap() {
    if (!this.ctx) return;
    const b = this.bus(HERE, 0.8, 1);
    if (this.take(b, 'leap', G.leap)) return;
    this.noise(b, { dur: 0.55, gain: 0.7, f0: 2600, f1: 380, type: 'bandpass', q: 0.6, attack: 0.012 });
    this.noise(b, { dur: 0.6, gain: 0.7, f0: 420, f1: 90, brown: true, grit: true });
    this.tone(b, { dur: 0.3, gain: 0.6, f0: 130, f1: 48 });
  }

  ui(name) {
    if (!this.ctx || (name === 'warn' && this.limit('warn', 0.36))) return;      // the missile warning is asked for every frame
    const b = this.bus({ ...HERE, wet: 0.03 }, 1, 1.2);
    switch (name) {
      case 'deny': this.tone(b, { dur: 0.09, gain: 0.2, f0: 150, type: 'square' }); this.tone(b, { dur: 0.12, gain: 0.2, f0: 118, type: 'square', at: 0.1 }); break;
      case 'morph':
        // Changing shape: servos winding, plates locking home.
        if (this.take(b, 'morph', G.morph)) break;
        this.tone(b, { dur: 0.6, gain: 0.16, f0: 85, f1: 330, type: 'sawtooth', attack: 0.08 });
        this.noise(b, { dur: 0.6, gain: 0.25, f0: 500, f1: 2800, type: 'bandpass', q: 1.2, attack: 0.15 });
        for (const at of [0.12, 0.42, 0.62]) { this.noise(b, { dur: 0.045, gain: 0.5, f0: 1700, type: 'bandpass', q: 4, at }); this.tone(b, { dur: 0.08, gain: 0.4, f0: 140, f1: 70, at }); }
        break;
      case 'radio':
        // The net opening: squelch, then a two-note chirp.
        this.noise(b, { dur: 0.09, gain: 0.1, f0: 2100, type: 'bandpass', q: 1.5 });
        this.tone(b, { dur: 0.05, gain: 0.1, f0: 1180, at: 0.02 }); this.tone(b, { dur: 0.07, gain: 0.1, f0: 1570, at: 0.08 });
        break;
      case 'lock': this.tone(b, { dur: 0.05, gain: 0.12, f0: 1760, type: 'square' }); break;
      case 'warn': this.tone(b, { dur: 0.1, gain: 0.16, f0: 1175, type: 'square' }); this.tone(b, { dur: 0.1, gain: 0.16, f0: 880, type: 'square', at: 0.13 }); break;
      case 'good': this.tone(b, { dur: 0.5, gain: 0.14, f0: 523.25, type: 'triangle' }); this.tone(b, { dur: 0.7, gain: 0.14, f0: 783.99, type: 'triangle', at: 0.14 }); break;
      case 'click': this.tone(b, { dur: 0.035, gain: 0.13, f0: 950, f1: 700, type: 'triangle' }); break;
    }
  }

  // ---- Engines ----------------------------------------------------------------------------------

  // Continuous voices: the turbines' whine, their roar, the afterburner, the wind over the hull, the
  // walker's reactor hum, its jump jets, and the engine of whatever aircraft is passing closest.
  engines() {
    const ctx = this.ctx, E = this.eng = {};
    const loop = (buf, type, freq, q) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master); s.start(0, Math.random());
      return { s, f, g };
    };
    const osc = (type, freq, into) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(into); o.start(); return o; };
    E.roar = loop(this.brown, 'lowpass', 400, 0.5);
    E.wind = loop(this.white, 'bandpass', 1800, 0.5);
    E.burn = loop(this.brown, 'bandpass', 170, 1.2);
    E.jump = loop(this.white, 'bandpass', 900, 0.6);
    // The afterburner crackles: its loudness shudders 27 times a second.
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 27; lg.gain.value = 0; lfo.connect(lg); lg.connect(E.burn.g.gain); lfo.start(); E.crackle = lg;
    // Whine: two turbines, never quite in tune.
    E.wf = ctx.createBiquadFilter(); E.wf.type = 'bandpass'; E.wf.frequency.value = 1400; E.wf.Q.value = 1.5;
    E.wg = ctx.createGain(); E.wg.gain.value = 0; E.wf.connect(E.wg); E.wg.connect(this.master);
    E.w1 = osc('sawtooth', 900, E.wf); E.w2 = osc('sawtooth', 912, E.wf);
    // Hum: the walker's reactor.
    E.hf = ctx.createBiquadFilter(); E.hf.type = 'lowpass'; E.hf.frequency.value = 460;
    E.hg = ctx.createGain(); E.hg.gain.value = 0; E.hf.connect(E.hg); E.hg.connect(this.master);
    E.h1 = osc('sawtooth', 46, E.hf); E.h2 = osc('sawtooth', 69.4, E.hf);
    // Another aircraft passing: its pitch rises as it comes and falls as it goes.
    E.by = loop(this.brown, 'bandpass', 300, 0.8);
    E.bf = ctx.createBiquadFilter(); E.bf.type = 'lowpass'; E.bf.frequency.value = 900;
    E.bg = ctx.createGain(); E.bg.gain.value = 0; E.bf.connect(E.bg); E.bg.connect(this.master);
    E.b1 = osc('sawtooth', 130, E.bf);
  }

  // The recorded engine loops, once all five have arrived: each plays all the time and is turned up and down.
  loops() {
    const R = {};
    for (const id of ['jet', 'burner', 'hum', 'jets', 'wind']) {
      const take = this.smp[id] && this.smp[id][0]; if (!take) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = take.buf; s.loop = true; g.gain.value = 0;
      s.connect(g); g.connect(this.master); s.start(0, Math.random() * take.buf.duration);
      R[id] = { s, g };
    }
    this.rec = R;
  }

  // jet: flying; speed in m/s; boost: afterburner; thrust: jump jets firing.
  engine(jet, speed, boost, thrust, alive) {
    const E = this.eng; if (!E) return;
    this.jet = jet;
    // With the recordings playing, the synthesised layers stay underneath: they are what moves with the throttle.
    const R = this.rec, t = this.now(), k = 0.09, on = alive ? 1 : 0, syn = on * (R ? G.under : 1), set = (p, v) => p.setTargetAtTime(v, t, k);
    const s = clamp(speed / 200, 0, 1.2);
    if (R) {
      set(R.jet.s.playbackRate, 0.8 + s * 0.35 + (boost ? 0.1 : 0)); set(R.jet.g.gain, on * (jet ? G.jet * (0.45 + s * 0.55) : 0));
      set(R.burner.g.gain, on * (jet && boost ? G.burner : 0));
      set(R.wind.s.playbackRate, 0.75 + s * 0.45); set(R.wind.g.gain, on * (jet ? G.wind * s * s : 0));
      set(R.hum.s.playbackRate, 0.92 + Math.min(0.3, speed * 0.012)); set(R.hum.g.gain, on * (jet ? 0 : G.hum * (0.6 + Math.min(0.4, speed * 0.018))));
      set(R.jets.g.gain, on * (!jet && thrust ? G.jets : 0));
    }
    set(E.roar.f.frequency, jet ? 280 + speed * 4.2 + (boost ? 500 : 0) : 150);
    set(E.roar.g.gain, syn * (jet ? 0.11 + s * 0.12 + (boost ? 0.1 : 0) : 0.012));
    set(E.wind.f.frequency, 900 + speed * 11);
    set(E.wind.g.gain, syn * (jet ? s * s * 0.06 : Math.min(0.03, speed * 0.0007)));
    set(E.burn.g.gain, syn * (jet && boost ? 0.3 : 0)); set(E.crackle.gain, jet && boost ? 0.16 * syn : 0);
    const wf = jet ? 700 + speed * 6.5 + (boost ? 350 : 0) : 300;
    set(E.w1.frequency, wf); set(E.w2.frequency, wf * 1.013 + 3); set(E.wf.frequency, wf * 1.5);
    set(E.wg.gain, syn * (jet ? 0.014 + s * 0.012 : 0));
    set(E.h1.frequency, 46 + speed * 0.9); set(E.h2.frequency, 69.4 + speed * 1.35);
    set(E.hg.gain, on * (R ? 0.8 : 1) * (jet ? 0 : 0.03 + Math.min(0.035, speed * 0.002)));      // the recorded hum is very deep: most of the synthesised one stays
    set(E.jump.f.frequency, thrust ? 1100 : 500); set(E.jump.g.gain, syn * (!jet && thrust ? 0.2 : 0));
  }

  // Once a frame: the nearest aircraft's engine, how hot the fight is, and the score.
  frame(dt, world, player) {
    const E = this.eng; if (!E || !this.ctx || this.ctx.state === 'suspended') return;
    const t = this.ctx.currentTime, p = this.pos;
    this.shield = player.shield > 1;
    let best = null, bestD = 520, foes = 0;
    for (const u of world.units) {
      if (!u.alive) continue;
      const d = Math.hypot(u.pos.x - p.x, u.pos.y - p.y, u.pos.z - p.z);
      if (u.isAir && u.def.ai && !u.def.part && d < bestD) { bestD = d; best = u; }
      if (d < 900 && u.def.ai && !world.friendly(u.team, player.team) && (world.time - (u.firedAt ?? -9) < 4 || u.target === player)) foes++;
    }
    if (best) {
      // Speed along the line between it and the listener: positive when closing.
      const dx = (best.pos.x - p.x) / bestD, dy = (best.pos.y - p.y) / bestD, dz = (best.pos.z - p.z) / bestD;
      const close = -((best.vel.x - player.vel.x) * dx + (best.vel.y - player.vel.y) * dy + (best.vel.z - player.vel.z) * dz);
      const dop = clamp(1 + close / 340, 0.6, 1.6), big = best.def.capital ? 0.45 : best.def.ai === 'gunship' ? 0.7 : 1, v = 1 / (1 + (bestD / 130) ** 2);
      E.b1.frequency.setTargetAtTime(125 * big * dop, t, 0.06); E.by.f.frequency.setTargetAtTime(380 * big * dop, t, 0.06);
      E.bg.gain.setTargetAtTime(0.09 * v, t, 0.08); E.by.g.gain.setTargetAtTime(0.5 * v, t, 0.08);
    } else { E.bg.gain.setTargetAtTime(0, t, 0.2); E.by.g.gain.setTargetAtTime(0, t, 0.2); }
    // How hot the fight is, 0..1: rises fast when the Talon is shot at, falls slowly when it is left alone.
    const want = clamp(Math.max(player.hurtT || 0, foes / 5), 0, 1);
    this.heat += (want - this.heat) * Math.min(1, dt * (want > this.heat ? 1.2 : 0.18));
    this.score();
  }

  // ---- Music ------------------------------------------------------------------------------------

  // Schedules the next few notes. A slow pad under everything; a bell now and then; and when the
  // fight is hot, drums and a driving low string figure that fade in with it.
  // `until`: schedule this far ahead (the offline test renders a long stretch in one go).
  score(until = 0.3) {
    const now = this.now();
    if (!this.musicOn) { this.nextT = 0; if (this.tracks) for (const tr of this.tracks) tr.next = 0; return; }
    if (this.tracks) { this.play(now, until); return; }
    if (this.nextT < now) this.nextT = now + 0.1;
    while (this.nextT < now + until) {
      const t = this.nextT, n = this.beat++, s = n % 16, bar = Math.floor(n / 16), chord = CHORDS[Math.floor(bar / 4) % CHORDS.length], h = this.heat;
      if (n % 64 === 0) this.pad(chord, t, STEP * 64);
      if (s % 8 === 0 && Math.random() < 0.3 - h * 0.2) this.bell(BELLS[Math.floor(Math.random() * BELLS.length)], t + rnd(0, 0.05));
      if (h > 0.12) {
        if (DRUM[s]) this.drum(t, DRUM[s] * Math.min(1, h * 1.4));
        if (s % 2 === 0) this.pluck(chord[s % 4 === 0 ? 0 : 1] * 2, t, 0.11 * Math.min(1, h * 1.2));
        if (h > 0.55 && (s === 4 || s === 12)) this.snap(t, (h - 0.55) * 1.2);
      }
      this.nextT += STEP;
    }
    this.padF.frequency.setTargetAtTime(800 + this.heat * 700, now, 0.5);
  }

  // The recorded score: a quiet piece and a battle piece, both always running, mixed by how hot the
  // fight is. Each repeats by starting again a few seconds before it ends, one fading over the other.
  play(now, until) {
    const X = 3, h = clamp((this.heat - 0.12) / 0.4, 0, 1) * Math.PI / 2;
    this.tracks.forEach((tr, i) => {
      if (tr.next < now - 1) tr.next = now + 0.05;
      while (tr.next < now + until + 0.5) {
        const s = this.ctx.createBufferSource(), e = this.ctx.createGain(), t = tr.next, d = tr.buf.duration;
        s.buffer = tr.buf;
        e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(1, t + X); e.gain.setValueAtTime(1, t + d - X); e.gain.linearRampToValueAtTime(0.0001, t + d);
        s.connect(e); e.connect(tr.g); s.start(t); tr.next = t + d - X;
      }
      tr.g.gain.setTargetAtTime(G.music * (i ? 0.85 * Math.sin(h) : 1.3 * Math.cos(h)), now, 1.5);
    });
  }

  pad(chord, t, dur) {
    const ctx = this.ctx, e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.05, t + 3); e.gain.setValueAtTime(0.05, t + dur - 0.5); e.gain.linearRampToValueAtTime(0.0001, t + dur + 3.5);
    e.connect(this.padF);
    for (const f of chord) for (const d of [-5, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d;
      o.connect(e); o.start(t); o.stop(t + dur + 3.6);
    }
    const sub = ctx.createOscillator(), sg = ctx.createGain(); sub.frequency.value = chord[0] / 2 < 34 ? chord[0] : chord[0] / 2; sg.gain.value = 0.45;
    sub.connect(sg); sg.connect(e); sub.start(t); sub.stop(t + dur + 3.6);
  }

  bell(f, t) {
    const ctx = this.ctx, e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.035, t + 0.01); e.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    e.connect(this.mus);
    for (const [m, g] of [[1, 1], [2.01, 0.3], [3.02, 0.12]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = f * m; og.gain.value = g; o.connect(og); og.connect(e); o.start(t); o.stop(t + 2.7); }
  }

  drum(t, v) {
    const ctx = this.ctx, o = ctx.createOscillator(), e = ctx.createGain();
    o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.34 * v, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(e); e.connect(this.mus); o.start(t); o.stop(t + 0.45);
    // The skin of the drum: an octave up, short, so it is heard on a small speaker too.
    const o2 = ctx.createOscillator(), e2 = ctx.createGain(); o2.type = 'triangle';
    o2.frequency.setValueAtTime(230, t); o2.frequency.exponentialRampToValueAtTime(95, t + 0.12);
    e2.gain.setValueAtTime(0.0001, t); e2.gain.linearRampToValueAtTime(0.2 * v, t + 0.004); e2.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o2.connect(e2); e2.connect(this.mus); o2.start(t); o2.stop(t + 0.22);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.brown; f.type = 'lowpass'; f.frequency.value = 1100;
    g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(f); f.connect(g); g.connect(this.mus); s.start(t, Math.random() * 2); s.stop(t + 0.1);
  }

  snap(t, v) {
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(f); f.connect(g); g.connect(this.mus); s.start(t, Math.random()); s.stop(t + 0.18);
  }

  pluck(f, t, v) {
    const ctx = this.ctx, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), e = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.14);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(v, t + 0.008); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(lp); lp.connect(e); e.connect(this.mus); o.start(t); o.stop(t + 0.18);
  }
}
