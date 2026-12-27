// Runs one mission: sets the battlefield up from the mission's definition, walks through its
// stages, plays the radio, and decides when it is won or lost.
import { TEAM, TYPES } from './units.js';
import { heightAt } from '../world/height.js';
import { rand } from '../util.js';

export class Mission {
  constructor(def, region, world, player, hud) {
    this.def = def; this.region = region; this.world = world; this.player = player; this.hud = hud;
    this.stage = -1; this.stageT = 0; this.time = 0; this.timers = []; this.radio = []; this.radioT = 0;
    this.marks = []; this.markT = 0; this.state = 'play'; this.reason = ''; this.vars = {};
    this.objective = ''; this.detail = '';
    this.lost = { town: 0 };
    world.onKill = (u, by) => this.killed(u, by);
  }

  // ---- Helpers for mission definitions ----------------------------------------------------------

  site(id) { const s = this.region.sites.find((q) => q.id === id); if (!s) throw new Error('no site ' + id); return s; }
  base(id, tier, o) { this.world.base(this.site(id), TEAM.CONCORD, tier, o); }
  town(id, o) { return this.world.town(this.site(id), o); }

  // Nearest dry ground to a point.
  land(x, z) {
    for (let r = 0; r < 400; r += 20) for (let a = 0; a < 6.28; a += 0.5) {
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (heightAt(px, pz) > 2.5) return [px, pz];
    }
    return [x, z];
  }

  // n units of a type around a point. o: { tag, goal, alt, spread, yaw }
  spawn(type, team, x, z, n = 1, o = {}) {
    const out = [], air = TYPES[type].air, spread = o.spread ?? (air ? 90 : 24);
    for (let i = 0; i < n; i++) {
      let px = x + (n > 1 ? Math.sin(i * 2.4) * spread * Math.sqrt(i / n + 0.2) : 0), pz = z + (n > 1 ? Math.cos(i * 2.4) * spread * Math.sqrt(i / n + 0.2) : 0);
      if (!air && !TYPES[type].structure) [px, pz] = this.land(px, pz);
      const goal = typeof o.goal === 'string' ? this.site(o.goal) : o.goal;
      const yaw = o.yaw ?? (goal ? Math.atan2(goal.x - px, goal.z - pz) : 0);
      out.push(this.world.add(type, team, px, pz, { ...o, goal, yaw, alt: (o.alt ?? 240) + (air ? i * 14 : 0) }));
    }
    return out;
  }

  say(who, text, hold = 0) { this.radio.push({ who, text, hold: hold || Math.max(3.2, text.length * 0.058) }); }
  at(sec, fn) { this.timers.push({ t: this.stageT + sec, fn, stage: this.stage }); }
  alive(tag, fn = null) { return this.world.count((u) => u.tag === tag && (!fn || fn(u))); }
  keyLeft(tag) { return this.world.count((u) => u.tag === tag && u.def.key); }
  units(tag) { return this.world.byTag(tag); }
  near(x, z, r) { const p = this.player.pos; return Math.hypot(p.x - x, p.z - z) < r; }
  fail(reason) { if (this.state === 'play') { this.state = 'lost'; this.reason = reason; } }

  // ---- Running ----------------------------------------------------------------------------------

  start() {
    this.def.setup(this);
    this.next();
  }

  next() {
    this.stage++; this.stageT = 0;
    const st = this.def.stages[this.stage];
    if (!st) { this.state = 'won'; return; }
    this.objective = st.text; this.detail = '';
    this.hud.banner(st.text);
    this.world.audio.ui('good');
    st.start && st.start(this);
    this.markT = 0;
  }

  killed(u, by) {
    if (u.tag === 'town' && u.def.structure) this.lost.town++;
    const p = this.player;
    if (by === p && u.team !== TEAM.ALLY) { p.kills++; p.score += u.def.score || 50; this.hud.kill(u); }
    this.def.onKill && this.def.onKill(this, u, by);
  }

  update(dt) {
    if (this.state !== 'play') return;
    this.time += dt; this.stageT += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      if (t.stage !== this.stage) { this.timers.splice(i, 1); continue; }
      if (this.stageT >= t.t) { this.timers.splice(i, 1); t.fn(this); }
    }
    // Radio: one line at a time.
    this.radioT -= dt;
    if (this.radioT <= 0 && this.radio.length) {
      const l = this.radio.shift();
      this.hud.radio(l.who, l.text, l.hold); this.radioT = l.hold + 0.5;
      this.world.audio.ui('radio');
    }
    const st = this.def.stages[this.stage];
    this.markT -= dt;
    if (this.markT <= 0) {
      this.markT = 0.4;
      this.marks = st.marks ? st.marks(this) : [];
      this.detail = st.detail ? st.detail(this) : '';
      if (!this.player.alive) { this.fail('The Talon is lost.'); return; }
      const f = (st.fail && st.fail(this)) || (this.def.fail && this.def.fail(this));
      if (f) { this.fail(f); return; }
      if (st.done(this)) { st.end && st.end(this); this.next(); }
    }
  }
}

// Marker helpers used by the mission definitions.
export const markUnits = (units, label, max = 8) => units.slice(0, max).map((u) => ({ x: u.pos.x, y: u.pos.y + u.cy + u.radius * 0.6, z: u.pos.z, label, unit: u }));
export const fmtTime = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export { TEAM, rand };
