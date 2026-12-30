// Weapons: what each gun fires, and the projectiles and guided missiles in flight.
import { heightAt } from '../world/height.js';
import { rand, clamp } from '../util.js';

// Tracer colours (HDR): allied fire burns orange-red, Concord fire green, raiders violet, wildlife blue-white.
const COL = { 0: [3.4, 1.5, 0.45], 1: [0.7, 3.2, 0.9], 2: [2.6, 1.1, 3.4], 3: [1.2, 2.6, 3.6] };

// kind: bullet (flat, fast) | shell (arcing, splash) | flak (airburst near its target) | rocket | bomb | missile
// rate: shots per second; burst/pause: shots per burst and the gap after it; spread in radians.
export const WEAPONS = {
  // The Talon.
  autocannon: { kind: 'bullet', speed: 780, dmg: 17, life: 1.5, rate: 15, spread: 0.006, width: 0.24, trail: 0.03, sound: 'gun' },
  pulse:      { kind: 'bullet', speed: 900, dmg: 13, life: 1.4, rate: 18, spread: 0.004, width: 0.22, trail: 0.03, sound: 'gun' },
  // The walker's mortar. speed 1: it is fired with a velocity worked out for each shot, not a direction.
  hammer:     { kind: 'shell', speed: 1, dmg: 300, splash: 22, life: 9, rate: 0.7, grav: 28, width: 0.9, trail: 0.05, sound: 'cannon', kick: 0.5 },
  bombs:      { kind: 'bomb', speed: 12, dmg: 260, splash: 24, life: 12, rate: 3.2, grav: 32, width: 0.5, trail: 0.03, sound: 'drop' },
  seeker:     { kind: 'missile', speed: 240, dmg: 180, splash: 10, life: 7, rate: 2.5, turn: 2.6, sound: 'missile' },
  // Armies.
  tankgun:    { kind: 'shell', speed: 300, dmg: 50, splash: 6, life: 4, rate: 0.36, grav: 3, width: 0.45, trail: 0.05, spread: 0.012, sound: 'cannon' },
  heavygun:   { kind: 'shell', speed: 340, dmg: 95, splash: 9, life: 5, rate: 0.55, burst: 2, pause: 2.6, grav: 3, width: 0.6, trail: 0.05, spread: 0.01, sound: 'cannon' },
  flak:       { kind: 'flak', speed: 520, dmg: 16, splash: 17, life: 3, rate: 5, burst: 4, pause: 1.3, width: 0.3, trail: 0.03, spread: 0.02, aimErr: 0.045, sound: 'flak' },
  mg:         { kind: 'bullet', speed: 560, dmg: 7, life: 1.3, rate: 10, burst: 8, pause: 1.6, spread: 0.014, width: 0.2, trail: 0.035, sound: 'gun2' },
  rockets:    { kind: 'rocket', speed: 190, dmg: 32, splash: 8, life: 4, rate: 4, burst: 4, pause: 3.2, spread: 0.03, aimErrGround: 0.03, width: 0.35, trail: 0.02, sound: 'rocket' },
  sam:        { kind: 'missile', speed: 215, dmg: 75, splash: 9, life: 9, rate: 0.1, turn: 0.6, sound: 'missile' },
  aam:        { kind: 'missile', speed: 230, dmg: 60, splash: 8, life: 6, rate: 0.14, turn: 0.9, sound: 'missile' },
  bomb:       { kind: 'bomb', speed: 0, dmg: 230, splash: 26, life: 14, rate: 2.5, burst: 6, pause: 9, grav: 9.8, width: 0.6, trail: 0.03, sound: 'drop' },
  spit:       { kind: 'shell', speed: 150, dmg: 55, splash: 7, life: 5, rate: 0.5, grav: 2, width: 0.9, trail: 0.06, spread: 0.02, sound: 'spit' },
};
for (const k in WEAPONS) WEAPONS[k].name = k;

export class Projectiles {
  constructor(world, max = 1200) {
    this.world = world; this.max = max; this.n = 0;
    const f = (k = 1) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.life = f(); this.fuse = f();
    this.w = new Array(max); this.team = new Uint8Array(max); this.owner = new Array(max);
    this.missiles = [];
    this.falling = [];             // the Talon's mortar bombs and bombs in the air, and where each will land
  }

  // Where a lobbed shot fired from (x, y, z) with velocity (vx, vy, vz) comes down, and when.
  landing(w, x, y, z, vx, vy, vz) {
    const h = 0.05; let t = 0;
    for (let i = 0; i < 260; i++) { vy -= w.grav * h; x += vx * h; y += vy * h; z += vz * h; t += h; if (y < Math.max(heightAt(x, z), 0)) break; }
    return { x, z, at: this.world.time + t, r: w.splash, id: this.fallId = (this.fallId || 0) + 1 };
  }

  // Is one of the Talon's bombs coming down on this unit? Crews see most of them, not all, and only
  // when it has more than a moment still to fall. Returns where to run from, and until when.
  fallingOn(u) {
    const now = this.world.time;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      if (f.at < now) { this.falling.splice(i, 1); continue; }
      if (f.at - now < 0.45 || (u.id * 7 + f.id * 13) % 10 >= 7) continue;
      if (Math.hypot(u.pos.x - f.x, u.pos.z - f.z) < f.r + 9) return { x: f.x, z: f.z, until: f.at + 0.3 };
    }
    return null;
  }

  // Fire weapon `w` from (x, y, z) along the unit vector d. `target` matters for flak and missiles.
  fire(w, team, owner, x, y, z, dx, dy, dz, target = null, inherit = null) {
    const fx = this.world.fx;
    if (target && target.isPlayer && owner) owner.firedAt = this.world.time;      // for the cockpit's threat display
    if (w.spread) {
      dx += rand(-1, 1) * w.spread; dy += rand(-1, 1) * w.spread; dz += rand(-1, 1) * w.spread;
      const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    }
    if (w.kind === 'missile') {
      const s = w.speed * 0.45;
      this.missiles.push({ w, team, owner, target, x, y, z, vx: dx * s + (inherit ? inherit.x : 0), vy: dy * s + (inherit ? inherit.y : 0), vz: dz * s + (inherit ? inherit.z : 0), life: w.life, age: 0 });
      fx.puff(x, y, z, 2.5, 0.75, 0.9, 0);
      return;
    }
    if (this.n >= this.max) return;
    const i = this.n++, p = this.p, v = this.v;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    v[i * 3] = dx * w.speed + (inherit ? inherit.x : 0); v[i * 3 + 1] = dy * w.speed + (inherit ? inherit.y : 0); v[i * 3 + 2] = dz * w.speed + (inherit ? inherit.z : 0);
    this.life[i] = w.life; this.w[i] = w; this.team[i] = team; this.owner[i] = owner;
    if (owner && owner.isPlayer && w.splash && w.grav > 20) this.falling.push(this.landing(w, x, y, z, v[i * 3], v[i * 3 + 1], v[i * 3 + 2]));
    // Flak bursts when it has flown as far as its target is away.
    this.fuse[i] = w.kind === 'flak' && target ? Math.hypot(target.pos.x - x, target.pos.y + target.cy - y, target.pos.z - z) / w.speed + rand(-0.03, 0.03) : 0;
  }

  impact(i, x, y, z, unit, surface) {
    const w = this.w[i], world = this.world, fx = world.fx, team = this.team[i], owner = this.owner[i];
    // Stopped by a building of the shooter's own side: a home is damaged, anything sturdier shrugs it off.
    if (unit && this.hitOwn) {
      if (w.splash) { fx.explode(x, y, z, w.splash * 0.4, 'ground'); world.blast(x, y, z, w.splash, w.dmg, team, owner, unit.def.civil ? unit : null); world.audio.boom(x, y, z, w.splash * 0.5); }
      else { if (unit.def.civil) world.damage(unit, w.dmg * 0.5, owner); fx.spark(x, y, z, 3); fx.dust(x, y, z, 1.2, 1); }
      return;
    }
    if (w.splash) {
      // A hit on the Talon is drawn small, so the pilot can still see who fired it.
      fx.explode(x, y, z, unit && unit.isPlayer ? Math.min(w.splash * 0.2, 2.5) : w.splash * 0.5, surface === 'water' ? 'water' : unit || surface === 'air' ? 'air' : 'ground');
      world.blast(x, y, z, w.splash, w.dmg, team, owner, unit);
      world.audio.boom(x, y, z, w.splash * 0.5);
    } else if (unit) {
      world.damage(unit, w.dmg, owner);
      fx.spark(x, y, z, 5);
      if (unit.isPlayer || owner === world.player) world.audio.hit(x, y, z, unit.isPlayer);
    } else if (surface === 'water') fx.splash(x, z, 1.4);
    else if (surface === 'ground') { fx.dust(x, y, z, 1.6, 2); fx.spark(x, y, z, 2); }
  }

  update(dt) {
    const { p, v, life, fuse, w: ws, team, world } = this;
    const fx = world.fx, st = fx.streaks, solid = world.anchorSolid;
    st.begin();
    for (let i = 0; i < this.n; i++) {
      const w = ws[i];
      const ax = p[i * 3], ay = p[i * 3 + 1], az = p[i * 3 + 2];
      if (w.grav) v[i * 3 + 1] -= w.grav * dt;
      if (w.kind === 'rocket') { const k = 1 + dt * 1.2; v[i * 3] *= k; v[i * 3 + 1] *= k; v[i * 3 + 2] *= k; if (Math.random() < 0.6) fx.puff(ax, ay, az, 1.4, 0.7, 0.8, 0.5); }
      const bx = ax + v[i * 3] * dt, by = ay + v[i * 3 + 1] * dt, bz = az + v[i * 3 + 2] * dt;
      life[i] -= dt;
      let dead = life[i] <= 0;
      if (!dead) {
        const hit = world.sweep(ax, ay, az, bx, by, bz, team[i], w.kind === 'flak' ? 7 : 0, this.owner[i]);
        if (hit) { this.hitOwn = hit.own; this.impact(i, hit.x, hit.y, hit.z, hit.unit, null); this.hitOwn = false; dead = true; }
        else {
          const g = heightAt(bx, bz);
          if (by < g) { this.impact(i, bx, g + 0.3, bz, null, 'ground'); dead = true; }
          else if (by < 0) { this.impact(i, bx, 0.1, bz, null, 'water'); dead = true; }
          else if (solid && (solid.inside(bx, by, bz) || solid.inside((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2))) { this.impact(i, bx, by, bz, null, 'ground'); dead = true; }
          else if (fuse[i] > 0 && w.life - life[i] >= fuse[i]) { this.impact(i, bx, by, bz, null, 'air'); dead = true; }
        }
      }
      if (dead) {
        const l = --this.n;
        if (i < l) {
          p[i * 3] = p[l * 3]; p[i * 3 + 1] = p[l * 3 + 1]; p[i * 3 + 2] = p[l * 3 + 2];
          v[i * 3] = v[l * 3]; v[i * 3 + 1] = v[l * 3 + 1]; v[i * 3 + 2] = v[l * 3 + 2];
          life[i] = life[l]; fuse[i] = fuse[l]; ws[i] = ws[l]; team[i] = team[l]; this.owner[i] = this.owner[l];
          i--;
        }
        continue;
      }
      p[i * 3] = bx; p[i * 3 + 1] = by; p[i * 3 + 2] = bz;
      const c = COL[team[i]] || COL[1], tr = w.trail || 0.03;
      st.add(bx, by, bz, bx - v[i * 3] * tr, by - v[i * 3 + 1] * tr, bz - v[i * 3 + 2] * tr, w.width || 0.25, c[0], c[1], c[2]);
    }

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i], w = m.w;
      m.life -= dt; m.age += dt;
      let sp = Math.hypot(m.vx, m.vy, m.vz) || 1;
      let dx = m.vx / sp, dy = m.vy / sp, dz = m.vz / sp;
      const t = m.target;
      if (t && t.alive && m.age > 0.25) {
        // Lead the target, then turn toward that point at a limited rate.
        const tx = t.pos.x - m.x, ty = t.pos.y + t.cy - m.y, tz = t.pos.z - m.z, d = Math.hypot(tx, ty, tz) || 1;
        const tt = Math.min(2, d / sp);
        let wx = tx + t.vel.x * tt, wy = ty + t.vel.y * tt, wz = tz + t.vel.z * tt;
        const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
        const ang = Math.acos(clamp(dx * wx + dy * wy + dz * wz, -1, 1));
        const k = ang > 1e-4 ? Math.min(1, (w.turn * dt) / ang) : 1;
        dx += (wx - dx) * k; dy += (wy - dy) * k; dz += (wz - dz) * k;
        const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        // Lost it: flew past. One hunting the Talon is shaken off sooner, by turning hard across it.
        if (t.isPlayer ? ang > 0.8 && d < 300 : ang > 1.9 && d < 120) m.target = null;
      }
      sp = Math.min(w.speed, sp + w.speed * 1.1 * dt);
      m.vx = dx * sp; m.vy = dy * sp; m.vz = dz * sp;
      const ax = m.x, ay = m.y, az = m.z;
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      let boom = m.life <= 0, unit = null, surface = 'air';
      const hit = world.sweep(ax, ay, az, m.x, m.y, m.z, m.team, 2.5, m.owner);
      if (hit) { boom = true; unit = hit.unit; m.x = hit.x; m.y = hit.y; m.z = hit.z; }
      else {
        const g = heightAt(m.x, m.z);
        if (m.y < g) { boom = true; m.y = g + 0.5; surface = 'ground'; } else if (m.y < 0) { boom = true; m.y = 0.2; surface = 'water'; }
        else if (world.anchorSolid && world.anchorSolid.inside(m.x, m.y, m.z)) { boom = true; surface = 'ground'; }
      }
      if (boom) {
        if (hit && hit.own) unit = unit.def.civil ? unit : null;      // flew into one of its own side's buildings
        fx.explode(m.x, m.y, m.z, unit && unit.isPlayer ? 2.2 : w.splash * 0.55, unit ? 'air' : surface);
        world.blast(m.x, m.y, m.z, w.splash, w.dmg, m.team, m.owner, unit);
        world.audio.boom(m.x, m.y, m.z, w.splash * 0.5);
        this.missiles.splice(i, 1);
        continue;
      }
      // Motor flame and a smoke trail.
      const c = COL[m.team] || COL[1];
      st.add(m.x, m.y, m.z, m.x - dx * 5, m.y - dy * 5, m.z - dz * 5, 0.5, 3.6, 2.4, 1.2);
      fx.fire.add({ x: m.x - dx * 2, y: m.y - dy * 2, z: m.z - dz * 2, life: 0.09, s0: 2.4, s1: 1, r: c[0], g: c[1], b: c[2], a: 0.9, tex: 2 });
      m.smoke = (m.smoke || 0) + dt * 60;
      while (m.smoke >= 1) { m.smoke -= 1; fx.smoke.add({ x: m.x - dx * 3 + rand(-0.3, 0.3), y: m.y - dy * 3 + rand(-0.3, 0.3), z: m.z - dz * 3 + rand(-0.3, 0.3), vx: rand(-1, 1), vy: rand(0, 1.5), vz: rand(-1, 1), life: rand(1.4, 2.4), s0: 0.9, s1: 4.5, r: 0.8, g: 0.8, b: 0.82, a: 0.42, drag: 0.5, tex: 1 }); }
    }
    this.world.drawBolts && this.world.drawBolts(st);
    st.end();
  }

  // Is a missile homing on this unit? (For the cockpit warning.)
  threat(unit) { for (const m of this.missiles) if (m.target === unit) return true; return false; }
  homing(unit) { let n = 0; for (const m of this.missiles) if (m.target === unit) n++; return n; }
}
