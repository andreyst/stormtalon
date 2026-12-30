// The battlefield: every unit, who can see and hit whom, damage, destruction and wrecks,
// and the layout of bases and towns on a region's sites.
import * as THREE from 'three';
import { Unit, TYPES, TEAM } from './units.js';
import { Projectiles } from './weapons.js';
import { getModel, wreckMaterial } from '../models/registry.js';
import { heightAt } from '../world/height.js';
import { FOOT } from '../world/anchor-shape.js';
import { lit } from '../world/lit.js';
import { rng, rand, clamp } from '../util.js';

const _v = new THREE.Vector3();
const hit = { unit: null, x: 0, y: 0, z: 0, own: false };

export class World {
  constructor(view, fx, audio) {
    this.view = view; this.scene = view.scene; this.fx = fx; this.audio = audio;
    this.units = []; this.falling = []; this.props = []; this.spinners = [];
    this.shots = new Projectiles(this);
    this.player = null;
    this.time = 0;
    this.onKill = null;            // (unit, by) => void, set by the mission
    this.kills = [0, 0, 0, 0];     // losses per team, for the end-of-mission tally
    this.pact = new Set();
    this.pads = [];                // { x, z, r }: where the Talon repairs and rearms
    this.decks = [];               // flat ship decks that can be walked on
    this.drain = 1;                // how fast flight burns energy here (regional hazards raise it)
    this.blocks = [];              // standing buildings: ground units drive round them
  }

  // Height of whatever can be stood on at (x, z): the ground, shallow sea bed, or a ship's deck.
  // Given y as well, the Anchor counts too: its highest part under that height (its arms overhang
  // the ground, so what you stand on depends on how high you are).
  surfaceAt(x, z, y) {
    let h = Math.max(heightAt(x, z), -6);
    if (y !== undefined && this.anchorSolid) h = Math.max(h, this.anchorSolid.top(x, z, y, FOOT));
    for (const d of this.decks) {
      const dx = x - d.x, dz = z - d.z, lx = dx * d.c - dz * d.s, lz = dx * d.s + dz * d.c;
      if (Math.abs(lx) < d.hw && lz > d.z0 && lz < d.z1) h = Math.max(h, d.y);
    }
    return h;
  }

  // The allied carrier: a ship to start from, land on and defend.
  carrier(x, z, yaw) {
    const u = this.add('carrier', TEAM.ALLY, x, z, { y: 0, yaw, tag: 'carrier' });
    u.obj.updateWorldMatrix(true, true);
    const pad = u.obj.getObjectByName('pad'), v = new THREE.Vector3();
    const deck = pad ? pad.getWorldPosition(v).y : 14.1;
    const d = { x, z, s: Math.sin(yaw), c: Math.cos(yaw), hw: 20, z0: -106, z1: 106, y: deck };
    this.decks.push(d);
    // The island (bridge tower) stands under the radar: a solid block on the deck.
    const rd = u.obj.getObjectByName('radar');
    if (rd) { const q = rd.getWorldPosition(new THREE.Vector3()); d.island = { x: q.x, z: q.z, top: q.y + 4 }; }
    if (pad) this.pads.push({ x: v.x, z: v.z, r: 16 });
    for (let i = 1; i <= 4; i++) {
      const m = u.obj.getObjectByName('flak_' + i); if (!m) continue;
      m.getWorldPosition(v);
      this.add('flak', TEAM.ALLY, v.x, v.z, { y: v.y, tag: 'carrier' });
    }
    const sp = u.obj.getObjectByName('spawn');
    u.spawn = sp ? sp.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(x, deck, z);
    return u;
  }

  add(type, team, x, z, o = {}) {
    const def = TYPES[type];
    if (!def) throw new Error('unknown unit type ' + type);
    const ground = Math.max(heightAt(x, z), def.structure || !def.air ? -50 : 0);
    const y = o.y ?? (def.air ? Math.max(ground, 0) + (o.alt ?? 220) : def.legs ? ground + def.stand : ground);
    const u = new Unit(this, type, team, x, y, z, o.yaw ?? 0, o.model);
    if (o.hp) u.hp = u.maxHp = o.hp;
    u.tag = o.tag || null; u.site = o.site || null; u.goal = o.goal || null; u.prey = o.prey || null;
    u.swim = !!o.swim; u.post = o.post || null; u.route = o.route ? o.route.slice() : null;
    if (def.air && def.ai !== 'gunship') u.vel.set(Math.sin(u.yaw) * (def.speed || 0), 0, Math.cos(u.yaw) * (def.speed || 0));
    this.units.push(u);
    if (def.structure && !def.spheres) this.blocks.push(u);
    return u;
  }

  // Scenery that cannot be fought: containers, lights, piers.
  prop(name, x, z, yaw = 0, y = null) {
    const o = getModel(name);
    o.position.set(x, y ?? heightAt(x, z), z); o.rotation.y = yaw;
    this.scene.add(o); this.props.push(o);
    for (const n of ['rotor', 'lamp']) { const p = o.getObjectByName(n); if (p) this.spinners.push({ p, axis: n === 'rotor' ? 'z' : 'y', rate: n === 'rotor' ? 0.9 : 0.7 }); }
    return o;
  }

  // Teams are enemies unless a mission declares a pact between them.
  friendly(a, b) { return a === b || (a >= 0 && this.pact.has(a * 4 + b)); }
  ally(a, b) { this.pact.add(a * 4 + b); this.pact.add(b * 4 + a); }

  // Pick a target for `u`: nearest hostile it can engage, with the things that matter weighted up.
  acquire(u) {
    const def = u.def, want = def.hits, sensor = def.sensor || 800;
    let best = null, bestS = Infinity;
    const consider = (t) => {
      if (!t.alive || this.friendly(t.team, u.team) || t.hidden || t.def.neutral || t.def.model === 'dreadnought') return;
      const air = t.isAir, st = !!t.def.structure;
      if (want === 'air' ? !air : want === 'ground' ? air : want === 'structure' ? !st : false) return;
      const d = Math.hypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z, (t.pos.y - u.pos.y) * 0.5);
      // A unit sent after something (`prey`, a tag) knows where it is at any range and goes for it first.
      const prey = u.prey !== null && t.tag === u.prey;
      if (d > sensor + t.radius && !prey) return;
      let s = prey ? d * 0.2 : d;
      if (t === u.target) s *= 0.7;                    // stick with a target
      if (t.isPlayer) s *= 0.75;                       // the Talon draws fire
      if (st && want !== 'structure') s *= 1.6;        // shoot what shoots back first
      if (t.def.civil) s = s * 2.5 + 400;              // homes are the last thing an army shoots at
      if (t.def.capital && !st) s *= 1.3;
      if (t.lastHitBy === u) s *= 0.8;
      if (s < bestS) { bestS = s; best = t; }
    };
    for (const t of this.units) consider(t);
    if (this.player) consider(this.player);
    return best;
  }

  // First hostile unit the segment a->b passes through (within `pad` metres), or null.
  // `own`: who fired. A gun in a fixed emplacement was sited with a clear field of fire: its own side's
  // buildings do not stop its shots.
  sweep(ax, ay, az, bx, by, bz, team, pad = 0, own = null) {
    const fixed = own && own.def && own.def.ai === 'turret';
    const dx = bx - ax, dy = by - ay, dz = bz - az, len2 = dx * dx + dy * dy + dz * dz || 1e-6;
    let bestT = 3; hit.unit = null;
    const test = (u, cx, cy, cz, r) => {
      const t = clamp(((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / len2, 0, 1);
      const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
      // Armour that cannot be hurt only stops a shot when nothing vulnerable is in its path.
      const tt = u.invulnerable ? t + 1 : t;
      if (px * px + py * py + pz * pz < r * r && tt < bestT) { bestT = tt; hit.unit = u; }
    };
    const one = (u) => {
      if (!u.alive) return;
      if (this.friendly(team, u.team)) {
        // A building stops a shot whoever fired it: walls are cover for both sides. (Not one the gun
        // is standing against: that shot starts inside its sphere.)
        if (fixed || !u.def.structure || u.def.spheres) return;
        const cx = u.pos.x, cy = u.pos.y + u.cy, cz = u.pos.z, r = u.radius * 0.7;
        if ((ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2 < r * r * 1.5) return;
        test(u, cx, cy, cz, r);
        return;
      }
      const cx = u.pos.x, cy = u.pos.y + u.cy, cz = u.pos.z, R = u.radius + pad;
      // Quick reject on the bounding sphere.
      const mx = (ax + bx) * 0.5 - cx, my = (ay + by) * 0.5 - cy, mz = (az + bz) * 0.5 - cz, reach = R + Math.sqrt(len2) * 0.5;
      if (mx * mx + my * my + mz * mz > reach * reach) return;
      const sp = u.def.spheres;
      if (!sp) { test(u, cx, cy, cz, (u.isAir || u.isPlayer ? R : R * 0.85)); return; }
      const s = Math.sin(u.yaw), c = Math.cos(u.yaw);
      for (const q of sp) test(u, u.pos.x + q[0] * c + q[2] * s, u.pos.y + q[1], u.pos.z - q[0] * s + q[2] * c, q[3] + pad);
    };
    for (const u of this.units) one(u);
    if (this.player) one(this.player);
    if (!hit.unit) return null;
    if (bestT > 1) bestT -= 1;
    hit.own = this.friendly(team, hit.unit.team);
    hit.x = ax + dx * bestT; hit.y = ay + dy * bestT; hit.z = az + dz * bestT;
    return hit;
  }

  // The building standing between a gun and what it wants to shoot (the target itself excepted), or null.
  blocker(ax, ay, az, bx, by, bz, target) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len2 = dx * dx + dy * dy + dz * dz || 1e-6;
    for (const u of this.units) {
      if (!u.alive || u === target || !u.def.structure || u.def.spheres) continue;
      const cx = u.pos.x, cy = u.pos.y + u.cy, cz = u.pos.z, r = u.radius * 0.7;
      if ((ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2 < r * r * 1.5) continue;
      const t = clamp(((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / len2, 0, 1);
      const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
      if (px * px + py * py + pz * pz < r * r) return u;
    }
    return null;
  }

  // Splash damage. team < 0 hurts everyone (exploding fuel does not take sides).
  blast(x, y, z, radius, dmg, team, owner, direct = null) {
    const one = (u) => {
      if (!u.alive) return;
      // A shell does not ask whose house it is: homes are hurt by their own side's fire as well.
      let k = 1;
      if (this.friendly(team, u.team)) { if (!u.def.civil) return; k = 0.5; }
      if (u === direct) { this.damage(u, dmg * k, owner); return; }
      const d = Math.hypot(u.pos.x - x, u.pos.y + u.cy - y, u.pos.z - z) - u.radius * 0.8;
      if (d < radius) this.damage(u, dmg * k * clamp(1 - d / radius, 0.15, 1) * 0.8, owner);
    };
    for (let i = this.units.length - 1; i >= 0; i--) if (this.units[i]) one(this.units[i]);
    if (this.player) one(this.player);
  }

  damage(u, amount, by = null) {
    if (!u.alive || u.invulnerable) return;
    if (u.isPlayer) { u.hurt(amount, by); return; }
    u.hp -= amount; u.lastHitBy = by; u.hurtAt = this.time;
    if (by && by.isPlayer && this.onHit) this.onHit(u);
    // Hit by the Talon, a unit calls it out: its neighbours turn on the Talon too.
    if (by && by.isPlayer && u.def.ai && !u.def.structure && u.team !== by.team && this.time - (u.calledAt ?? -9) > 4) {
      u.calledAt = this.time;
      for (const q of this.units) if (q !== u && q.alive && q.team === u.team && q.def.ai && q.def.hits !== (by.isAir ? 'ground' : 'air') && Math.hypot(q.pos.x - u.pos.x, q.pos.z - u.pos.z) < 260) { q.target = by; q.alertAt = this.time; }
    }
    if (by && by.alive && u.def.ai && (!u.target || by.isPlayer) && by.team !== u.team && Math.random() < 0.5) u.target = by;
    if (u.hp <= 0) this.destroy(u, by);
    else if (!u.smoking && u.hp < u.maxHp * 0.45) {
      u.smoking = this.fx.emitter({ follow: u.pos, dy: u.cy + u.radius * 0.3, size: Math.min(6, u.radius * 0.35), rate: 5, fire: u.hp < u.maxHp * 0.25 || !!u.def.structure, alpha: 0.5 });
    }
  }

  destroy(u, by = null) {
    if (!u.alive) return;
    u.alive = false; u.hp = 0;
    this.unblock(u);
    const fx = this.fx, def = u.def, p = u.pos;
    this.kills[u.team]++;
    if (u.smoking) u.smoking.dead = true;
    const size = clamp(u.radius * 0.9, 4, 26);
    if (def.part) {
      fx.explode(p.x, p.y, p.z, 16, 'air'); this.audio.boom(p.x, p.y, p.z, 20);
      fx.emitter({ follow: p, size: 9, rate: 14, alpha: 0.7 });
      if (def.model !== 'none') this.scene.remove(u.obj);
      else if (u.mount) u.mount.traverse((m) => { if (m.isMesh && m.material) m.material = wreckMaterial(m.material); });
    } else if (def.capital && u.isAir) {
      // Big ships die slowly: fires along the hull, then the long fall.
      this.falling.push({ u, vy: 0, t: 0, capital: true, next: 0 });
      this.audio.boom(p.x, p.y, p.z, 30);
    } else if (u.isAir) {
      fx.explode(p.x, p.y, p.z, size * 0.7, 'air');
      this.audio.boom(p.x, p.y, p.z, size);
      this.falling.push({ u, vy: u.vel.y, t: 0, spin: rand(-3, 3), em: fx.emitter({ follow: p, size: 3.5, rate: 26, alpha: 0.7, life: 12 }) });
    } else {
      fx.explode(p.x, p.y + u.cy, p.z, size, 'ground');
      this.audio.boom(p.x, p.y, p.z, size);
      this.wreck(u);
      if (def.volatile) {
        // Fuel and ammunition take their neighbours with them.
        const r = def.volatile;
        setTimeout(() => { fx.explode(p.x, p.y + 4, p.z, r * 0.6, 'ground'); this.audio.boom(p.x, p.y, p.z, r); this.blast(p.x, p.y + 3, p.z, r, 320, -1, by); }, 180);
      }
    }
    this.onKill && this.onKill(u, by);
  }

  unblock(u) { const i = this.blocks.indexOf(u); if (i >= 0) this.blocks.splice(i, 1); }
  // Is (x, z) inside a standing building (with `pad` metres to spare)?
  inBlock(x, z, pad = 3.5) {
    for (const b of this.blocks) { const r = b.radius * 0.72 + pad, dx = x - b.pos.x, dz = z - b.pos.z; if (dx * dx + dz * dz < r * r) return b; }
    return null;
  }

  // A building that was destroyed before this battle began: its shell stands, cold, and counts for nothing.
  ruin(u) {
    u.alive = false; u.hp = 0; u.ruined = true;
    this.unblock(u);
    u.obj.traverse((m) => {
      if (!m.isMesh) return;
      if (!m.material || m.material.name === 'glow') { m.visible = false; return; }
      m.material = Array.isArray(m.material) ? m.material.map(wreckMaterial) : wreckMaterial(m.material);
    });
    u.obj.scale.y = 0.5;
  }

  // Leave the burnt shell where it stood.
  wreck(u) {
    const o = u.obj, def = u.def;
    o.traverse((m) => {
      if (!m.isMesh) return;
      if (!m.material || m.material.name === 'glow') { m.visible = false; return; }
      m.material = Array.isArray(m.material) ? m.material.map(wreckMaterial) : wreckMaterial(m.material);
    });
    if (def.structure) { o.scale.y = 0.55; o.rotation.z += rand(-0.05, 0.05); }
    else { o.rotation.z += rand(-0.12, 0.12); o.position.y -= def.legs ? def.stand - 2.5 : 0.25; if (u.parts.turret) { u.parts.turret.rotation.z = rand(-0.3, 0.3); u.parts.turret.position.y -= 0.2; } }
    this.fx.emitter({ x: u.pos.x, y: o.position.y + u.cy * 0.5, z: u.pos.z, size: clamp(u.radius * 0.45, 2.5, 9), rate: def.structure ? 7 : 4, life: def.structure ? 240 : 45, tall: def.structure ? 1.8 : 1, alpha: 0.6 });
  }

  update(dt) {
    this.time += dt;
    const units = this.units;
    for (let i = 0; i < units.length; i++) if (units[i].alive) units[i].update(dt);
    // Drop the dead from the list (their wrecks stay in the scene).
    for (let i = units.length - 1; i >= 0; i--) if (!units[i].alive) units.splice(i, 1);
    for (const s of this.spinners) s.p.rotation[s.axis] += dt * s.rate;
    this.shots.update(dt);

    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i], u = f.u, p = u.pos;
      f.t += dt;
      if (f.capital) {
        f.vy -= 3.5 * dt;
        p.y += f.vy * dt; p.x += u.vel.x * dt * 0.6; p.z += u.vel.z * dt * 0.6;
        u.pitch += dt * 0.035; u.roll += dt * 0.05;
        f.next -= dt;
        if (f.next <= 0) {
          f.next = rand(0.12, 0.45);
          const s = Math.sin(u.yaw), c = Math.cos(u.yaw), k = rand(-0.45, 0.45) * u.radius * 1.6, w = rand(-1, 1) * u.radius * 0.2;
          const x = p.x + s * k + c * w, z = p.z + c * k - s * w, y = p.y + rand(-1, 1) * u.radius * 0.18;
          this.fx.explode(x, y, z, rand(8, 18), 'air');
          if (Math.random() < 0.4) this.audio.boom(x, y, z, 14);
        }
      } else {
        f.vy -= 14 * dt;
        p.x += u.vel.x * dt; p.z += u.vel.z * dt; p.y += f.vy * dt;
        u.vel.x *= 1 - dt * 0.2; u.vel.z *= 1 - dt * 0.2;
        u.roll += f.spin * dt; u.pitch += dt * 0.5;
      }
      u.sync();
      const g = heightAt(p.x, p.z);
      if (p.y < g + 1 || p.y < 0 || f.t > 60) {
        const land = p.y >= 0;
        const size = f.capital ? 40 : clamp(u.radius, 5, 12);
        this.fx.explode(p.x, Math.max(p.y, 0), p.z, size, land ? 'ground' : 'water');
        this.audio.boom(p.x, p.y, p.z, size);
        if (f.capital) for (let k = 0; k < 6; k++) this.fx.explode(p.x + rand(-1, 1) * u.radius, Math.max(g, 0) + rand(0, 12), p.z + rand(-1, 1) * u.radius, rand(12, 24), land ? 'ground' : 'water');
        if (f.em) f.em.dead = true;
        this.scene.remove(u.obj);
        this.falling.splice(i, 1);
      }
    }
  }

  // Push a moving machine out of anything solid: buildings on the ground, big ships in the air.
  // Returns the unit it ran into, or null. `p` is moved in place.
  collide(p, r, rAnchor = r) {
    let hitU = null;
    for (const u of this.units) {
      if (!u.alive) continue;
      const d = u.def;
      if (d.structure && !d.spheres) {
        if (p.y - r > u.pos.y + u.cy * 2.2) continue;
        const dx = p.x - u.pos.x, dz = p.z - u.pos.z, rr = u.radius * 0.72 + r, dd = dx * dx + dz * dz;
        if (dd < rr * rr && dd > 1e-4) { const l = Math.sqrt(dd); p.x = u.pos.x + (dx / l) * rr; p.z = u.pos.z + (dz / l) * rr; hitU = u; }
      } else if (d.spheres && u.isAir) {
        if (Math.abs(p.x - u.pos.x) > u.radius + r || Math.abs(p.z - u.pos.z) > u.radius + r) continue;
        const s = Math.sin(u.yaw), c = Math.cos(u.yaw);
        for (const q of d.spheres) {
          const cx = u.pos.x + q[0] * c + q[2] * s, cy = u.pos.y + q[1], cz = u.pos.z - q[0] * s + q[2] * c;
          const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, rr = q[3] + r, dd = dx * dx + dy * dy + dz * dz;
          if (dd < rr * rr && dd > 1e-4) { const l = Math.sqrt(dd); p.x = cx + (dx / l) * rr; p.y = cy + (dy / l) * rr; p.z = cz + (dz / l) * rr; hitU = u; }
        }
      }
    }
    for (const d of this.decks) {
      const I = d.island; if (!I || p.y - r > I.top) continue;
      // A capsule along the ship's length.
      const dx = p.x - I.x, dz = p.z - I.z, al = clamp(dx * d.s + dz * d.c, -11, 11), ex = dx - d.s * al, ez = dz - d.c * al, rr = 6.5 + r, dd = ex * ex + ez * ez;
      if (dd < rr * rr && dd > 1e-4) { const l = Math.sqrt(dd); p.x = I.x + d.s * al + (ex / l) * rr; p.z = I.z + d.c * al + (ez / l) * rr; hitU = I; }
    }
    // The Anchor: trunk, roots and crown. hitNy says how squarely the machine is on top of what it touched.
    this.hitNy = 0;
    if (this.anchorSolid && this.anchorSolid.push(p, rAnchor)) { hitU = this.anchor; this.hitNy = this.anchorSolid.ny; }
    return hitU;
  }

  count(fn) { let n = 0; for (const u of this.units) if (u.alive && fn(u)) n++; return n; }
  find(fn) { return this.units.filter((u) => u.alive && fn(u)); }
  byTag(tag) { return this.units.filter((u) => u.alive && u.tag === tag); }

  // The dreadnought with its engines, core and gun turrets as separate targets.
  dreadnought(x, z, alt, yaw = 0) {
    const d = this.add('dreadnought', TEAM.CONCORD, x, z, { y: alt, yaw, tag: 'dreadnought' });
    d.invulnerable = true; d.partsList = [];
    d.obj.updateWorldMatrix(true, true);
    const part = (type, name, tag) => {
      const mount = d.obj.getObjectByName(name); if (!mount) return null;
      const v = mount.getWorldPosition(new THREE.Vector3());
      const p = this.add(type, TEAM.CONCORD, v.x, v.z, { y: v.y, tag });
      p.mount = mount; p.parent = d; d.partsList.push(p);
      return p;
    };
    for (let i = 1; i <= 4; i++) part('dn_engine', 'engine_' + i, 'dn_engine');
    const core = part('dn_core', 'core', 'dn_core'); if (core) core.invulnerable = true;
    for (let i = 1; i <= 8; i++) part('dn_turret', 'turret_' + i, 'dn_turret');
    d.core = core;
    return d;
  }

  // ---- Layouts ---------------------------------------------------------------------------------

  // An enemy base on a site. tier 1..5 sets how much is built and how well it is defended.
  base(site, team, tier, o = {}) {
    const R = rng(site.x * 7 + site.z * 13 + tier), cx = site.x, cz = site.z, tag = site.id;
    // Buildings keep clear of each other: one that would overlap is slid round the compound until it fits.
    const occ = [];
    const at = (type, dx, dz, yaw = 0, extra = {}) => {
      const d = TYPES[type];
      if (d.structure) {
        const rad = d.radius * 0.9, r0 = Math.hypot(dx, dz), a0 = Math.atan2(dx, dz);
        for (let i = 0; i < 60; i++) {
          const a = a0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.09, r = r0 + Math.floor(i / 24) * 12;
          dx = Math.sin(a) * r; dz = Math.cos(a) * r;
          if (!occ.some(([ox, oz, or]) => Math.hypot(ox - dx, oz - dz) < or + rad + 3)) break;
        }
        occ.push([dx, dz, rad]);
      }
      return this.add(type, team, cx + dx, cz + dz, { yaw, tag, site, ...extra });
    };
    const ring = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];
    const face = site.face ?? 0;       // which way the base "looks" (toward the expected attack)
    const yard0 = site.r * 0.6;       // the paved compound; the gun line stands on the cleared earth outside it
    at('hq', ...ring(8, face + Math.PI), face);
    const key = [['generator', 58, 2.2], ['radar', 66, -2.1], ['factory', 80, 1.1], ['hangar', 84, -1.0], ['generator', 92, 3.2], ['factory', 100, -2.9]];
    const nKey = o.keys ?? [1, 2, 3, 4, 6][tier - 1];
    for (let i = 0; i < nKey; i++) { const [t, r, a] = key[i]; at(t, ...ring(r, face + a), face + (t === 'hangar' || t === 'factory' ? a + Math.PI : 0)); }
    const nTank = 1 + tier;
    for (let i = 0; i < nTank; i++) { const [x, z] = ring(46 + (i % 2) * 14, face + 0.5 + i * 0.42); at('fueltank', x, z); }
    for (let i = 0; i < 1 + (tier >> 1); i++) at('tower', ...ring(yard0 * R.range(0.75, 0.95), R.range(6.28)));
    for (let i = 0; i < tier; i++) at('depot', ...ring(yard0 * R.range(0.5, 0.9), face + 1.9 + i * 0.5), R.range(6.28));
    // Defences on the rim.
    const rim = site.r * 0.82;
    const nFlak = o.flak ?? [2, 3, 4, 5, 6][tier - 1], nSam = o.sam ?? [0, 1, 2, 2, 3][tier - 1], nBast = o.bastion ?? [0, 1, 2, 3, 4][tier - 1];
    for (let i = 0; i < nFlak; i++) at('flak', ...ring(rim * R.range(0.55, 1), (i / nFlak) * 6.28 + R.range(0.5)));
    for (let i = 0; i < nSam; i++) at('sam', ...ring(rim * R.range(0.4, 0.7), (i / Math.max(1, nSam)) * 6.28 + 1 + R.range(0.5)));
    for (let i = 0; i < nBast; i++) at('bastion', ...ring(rim * 0.95, face + (i - (nBast - 1) / 2) * 0.7), face);
    // Clutter.
    // Container yards: rows, some stacked two high.
    const yard = site.r * 0.6;
    for (let k = 0; k < 2 + (tier >> 1); k++) {
      const a = face + 2.6 + k * 1.3, [yx, yz] = ring(yard * R.range(0.5, 0.8), a), rot = R.range(6.28), c = Math.cos(rot), s = Math.sin(rot);
      for (let i = 0; i < 4 + tier; i++) {
        const lx = (i % 3 - 1) * 3.4, lz = Math.floor(i / 3) * 13.5, hgt = heightAt(cx + yx, cz + yz);
        const px = cx + yx + lx * c + lz * s, pz = cz + yz - lx * s + lz * c;
        this.prop(R.pick(['container_a', 'container_b', 'container_c']), px, pz, rot);
        if (R() < 0.35) this.prop(R.pick(['container_a', 'container_b', 'container_c']), px, pz, rot, hgt + 2.9);
      }
    }
    for (let i = 0; i < 6; i++) { const [x, z] = ring(yard * 0.95, i * 1.047 + 0.4); this.prop('floodlight', cx + x, cz + z, i * 1.047 + 0.4 + Math.PI); }
    // A ring of barriers round the compound, open at the gate.
    const nb = Math.floor((yard * 1.08 * 6.28) / 7.5);
    for (let i = 0; i < nb; i++) { const a = (i / nb) * 6.28; if (Math.abs(((a - face + 9.42) % 6.28) - 3.14) < 0.16) continue; const [x, z] = ring(yard * 1.08, a); this.prop('barrier', cx + x, cz + z, a + 1.5708); }
    this.prop('pad', cx + ring(40, face - 1.4)[0], cz + ring(40, face - 1.4)[1]);
    // Garrison.
    const g = o.garrison ?? {};
    const nT = g.tank ?? [3, 4, 6, 7, 9][tier - 1];
    for (let i = 0; i < nT; i++) { const [x, z] = ring(rim * R.range(0.5, 1.15), face + R.range(-1.4, 1.4)); if (heightAt(cx + x, cz + z) > 2) at('tank', x, z, face); }
    for (let i = 0; i < (g.strider ?? [0, 0, 1, 1, 2][tier - 1]); i++) { const [x, z] = ring(rim * 0.7, face + (i ? -0.8 : 0.8)); at('strider', x, z, face); }
    for (let i = 0; i < (g.gunship ?? [0, 1, 1, 2, 3][tier - 1]); i++) at('gunship', ...ring(120, i * 2.1), 0, { alt: 70 });
    for (let i = 0; i < (g.fighter ?? [0, 0, 2, 4, 4][tier - 1]); i++) at('fighter', ...ring(500, i * 1.6), i * 1.6 + 1.57, { alt: 300 + i * 30 });
  }

  // The allied town: houses, harbour, the Compact's headquarters and a few guns.
  // A trodden-earth street laid over the ground between two points.
  road(x0, z0, x1, z1, width = 7) {
    if (!this.roadMat) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 256;
      const g = c.getContext('2d'), img = g.createImageData(64, 256), R = rng(77);
      for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
        const u = x / 63, edge = Math.min(u, 1 - u) * 2, n = R(), rut = Math.abs(u - 0.3) < 0.06 || Math.abs(u - 0.7) < 0.06 ? 0.86 : 1;
        const v = (118 + n * 34) * rut, i = (y * 64 + x) * 4;
        img.data[i] = v * 1.04; img.data[i + 1] = v * 0.95; img.data[i + 2] = v * 0.82;
        img.data[i + 3] = 255 * clamp(edge * 2.2 - n * 0.5, 0, 1) * 0.92;
      }
      g.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(c); tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      this.roadMat = lit(new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(len / 5)), nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      for (const s of [-1, 1]) { const px = x + nx * s * width * 0.5, pz = z + nz * s * width * 0.5; pos.push(px, heightAt(px, pz) + 0.14, pz); uv.push(s * 0.5 + 0.5, (t * len) / 14); }
      if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.roadMat); m.receiveShadow = true; m.renderOrder = 1;
    this.scene.add(m);
    return m;
  }

  // A harbour for a place by the sea: a pier with moored boats, a lighthouse on the shore, ships at anchor.
  harbour(site, o = {}) {
    const R = rng(site.x * 5 + site.z);
    // Walk outward in every direction and take the nearest shore with deep water beyond it.
    let best = null;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 6.283, sx = Math.sin(a), sz = Math.cos(a);
      for (let d = site.r * 0.6; d < site.r + 900; d += 8) {
        if (heightAt(site.x + sx * d, site.z + sz * d) >= 0.3) continue;
        if (heightAt(site.x + sx * (d + 45), site.z + sz * (d + 45)) < -2.5 && (!best || d < best.d)) best = { a, d, sx, sz };
        break;
      }
    }
    if (!best) return null;
    const { a, d, sx, sz } = best, px = site.x + sx * (d + 24), pz = site.z + sz * (d + 24);
    if (o.pier !== false) {
      this.prop('pier', px, pz, a, 0);
      for (let i = 0; i < (o.boats ?? 3); i++) {
        const side = i % 2 ? 1 : -1, along = 2 + i * 9;
        this.prop('boat', px + sx * along + sz * side * 7.2, pz + sz * along - sx * side * 7.2, a + (side > 0 ? 0 : Math.PI) + R.range(-0.1, 0.1), 0);
      }
    }
    if (o.lighthouse !== false) {
      for (const off of [110, -110, 160, -160, 70, -70]) {
        const lx = site.x + sx * (d - 16) + sz * off, lz = site.z + sz * (d - 16) - sx * off;
        if (heightAt(lx, lz) > 2.5) { this.prop('lighthouse', lx, lz, a); break; }
      }
    }
    for (let i = 0; i < (o.freighters ?? 1); i++) {
      for (let t = 0; t < 12; t++) {
        const dd = d + 230 + t * 60, off = (i % 2 ? 1 : -1) * (150 + i * 110), fx = site.x + sx * dd + sz * off, fz = site.z + sz * dd - sx * off;
        if (heightAt(fx, fz) < -9) { this.prop('freighter', fx, fz, a + 1.5708 + R.range(-0.4, 0.4), 0); break; }
      }
    }
    return best;
  }

  // A town: a hall on a square, a main street through it, side streets off that, houses facing the streets.
  town(site, o = {}) {
    const R = rng(site.x + site.z * 3), cx = site.x, cz = site.z, r = site.r;
    const hq = this.add('ally_hq', TEAM.ALLY, cx, cz, { tag: 'town', site, yaw: 0 });
    const th = site.face ?? R.range(6.28), dx = Math.sin(th), dz = Math.cos(th);
    const placed = [[0, 0, 30], [34, 0, 16]];
    let nHouse = 0; const spots = [];          // the ends of the streets: where a garrison stands
    // Streets in town coordinates: [along-offset of the street's middle, cross-offset, direction (0 main, 1 across), half length].
    const k = r * 0.72;     // the built-up part; the rest of the cleared ground is fields
    const streets = [[0, 22, 0, k * 0.95], [-k * 0.5, 0, 1, k * 0.6], [k * 0.45, 0, 1, k * 0.66], [0, -k * 0.42, 0, k * 0.7], [0, k * 0.62, 0, k * 0.55]];
    const world = (a, c) => [cx + dx * a + dz * c, cz + dz * a - dx * c];
    for (const [a0, c0, dir, half] of streets) {
      const p0 = dir ? world(a0, c0 - half) : world(a0 - half, c0), p1 = dir ? world(a0, c0 + half) : world(a0 + half, c0);
      this.road(p0[0], p0[1], p1[0], p1[1], dir || c0 < 0 ? 6 : 8);
      spots.push({ x: p0[0], z: p0[1] }, { x: p1[0], z: p1[1] });
      for (const side of [-1, 1]) {
        for (let t = -half + 9 + R.range(8); t < half - 6; t += R.range(15, 22)) {
          if (R() < 0.14 || placed.length > 82) continue;   // a gap: a yard, a garden
          const off = side * (R.range(10.5, 13));
          const a = dir ? a0 + off : a0 + t, c = dir ? c0 + t : c0 + off;
          const lx = dx * a + dz * c, lz = dz * a - dx * c;
          if (Math.hypot(lx, lz) > r * 0.97 || placed.some(([px, pz, pr]) => Math.hypot(px - lx, pz - lz) < pr + 8.5)) continue;
          // Not on another street.
          if (streets.some(([a1, c1, d1, h1]) => (d1 ? Math.abs(a - a1) < 8.5 && Math.abs(c - c1) < h1 : Math.abs(c - c1) < 8.5 && Math.abs(a - a1) < h1))) continue;
          if (heightAt(cx + lx, cz + lz) < 4) continue;
          placed.push([lx, lz, 8]);
          // Face the street.
          const fx = dir ? -Math.sign(off) * dx : -Math.sign(off) * dz, fz = dir ? -Math.sign(off) * dz : Math.sign(off) * dx;
          const model = R.pick(['house_a', 'house_a', 'house_b', 'house_c']);
          const hs = this.add('house', TEAM.ALLY, cx + lx, cz + lz, { yaw: Math.atan2(fx, fz) + R.range(-0.06, 0.06), tag: 'town', site, model });
          hs.idx = nHouse++;
          // Burnt out in an earlier battle and not yet rebuilt: a cold shell.
          if (o.ruins && o.ruins.has(hs.idx)) this.ruin(hs);
        }
      }
    }
    this.harbour(site);
    for (let i = 0; i < 3; i++) this.prop('windturbine', cx + Math.sin(2.4 + i * 0.28) * site.r * 1.1, cz + Math.cos(2.4 + i * 0.28) * site.r * 1.1, 0.6);
    for (let i = 0; i < (o.flak ?? 3); i++) this.add('flak', TEAM.ALLY, cx + Math.sin(i * 2.1) * site.r * 0.7, cz + Math.cos(i * 2.1) * site.r * 0.7, { tag: 'town', site });
    this.prop('pad', cx + 34, cz);
    this.pads.push({ x: cx + 34, z: cz, r: 15 });
    hq.houses = nHouse; hq.spots = spots;
    return hq;
  }
}
