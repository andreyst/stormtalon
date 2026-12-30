// Every fighting thing other than the player: what it is (TYPES) and how it behaves (AI).
import * as THREE from 'three';
import { getModel } from '../models/registry.js';
import { WEAPONS } from './weapons.js';
import { Leg, Gait } from './legs.js';
import { heightAt, normalAt, clearLine } from '../world/height.js';
import { clamp, damp, wrapAngle, rand, randSign } from '../util.js';

export const TEAM = { ALLY: 0, CONCORD: 1, RAIDER: 2, WILD: 3 };

// model: one name, or [allied, enemy]. hits: which targets the weapon engages.
// radius/cy: hit sphere and its height above the unit's position. spheres: [x, y, z, r] for long hulls.
export const TYPES = {
  talon:    { model: 'talon', hp: 1000, radius: 4.2, cy: 0, score: 0 },
  tank:     { model: ['tank_ally', 'tank_enemy'], hp: 240, radius: 3.8, cy: 1.6, speed: 10, turn: 1.1, ai: 'ground', weapon: 'tankgun', range: 430, sensor: 680, hits: 'ground', aimRate: 1.3, score: 100 },
  flak:     { model: ['flak_ally', 'flak_enemy'], hp: 200, radius: 3.4, cy: 2, ai: 'turret', weapon: 'flak', range: 950, sensor: 1150, hits: 'air', aimRate: 2.6, score: 120 },
  bastion:  { model: 'bastion', hp: 650, radius: 4.6, cy: 3, ai: 'turret', weapon: 'heavygun', range: 720, sensor: 860, hits: 'ground', aimRate: 0.9, score: 220 },
  sam:      { model: 'sam', hp: 220, radius: 3.4, cy: 2, ai: 'turret', weapon: 'sam', range: 1500, sensor: 1700, hits: 'air', aimRate: 1.5, score: 180 },
  strider:  { model: 'strider', hp: 1500, radius: 6.5, cy: 0, speed: 6.5, turn: 0.55, ai: 'ground', legs: 'quad', stand: 7, weapon: 'heavygun', range: 620, sensor: 820, hits: 'ground', aimRate: 0.9, score: 600 },
  fighter:  { model: ['fighter_ally', 'fighter_enemy'], hp: 420, radius: 5, cy: 0, speed: 118, turn: 1.15, ai: 'fighter', weapon: 'mg', weapon2: 'aam', range: 620, sensor: 2400, hits: 'any', air: true, score: 150 },
  gunship:  { model: 'gunship', hp: 850, radius: 5.5, cy: 0, speed: 36, ai: 'gunship', weapon: 'rockets', range: 430, sensor: 1200, hits: 'ground', air: true, score: 220 },
  bomber:   { model: 'bomber', hp: 1400, radius: 11, cy: 0, speed: 62, turn: 0.4, ai: 'bomber', weapon: 'bomb', sensor: 9000, hits: 'structure', air: true, score: 400 },
  frigate:  { model: 'frigate', hp: 4200, radius: 58, cy: 0, spheres: [[0, 0, 38, 13], [0, 0, 13, 14], [0, 0, -13, 14], [0, 0, -38, 12], [0, -14, 6, 7]], speed: 9, turn: 0.12, ai: 'frigate', weapon: 'flak', weapon2: 'heavygun', range: 950, sensor: 1400, hits: 'any', air: true, capital: true, score: 1500 },
  airship:  { model: 'airship_ally', hp: 2600, radius: 48, cy: 0, spheres: [[0, 0, 30, 11], [0, 0, 8, 12], [0, 0, -14, 12], [0, 0, -34, 10]], speed: 7, turn: 0.1, ai: 'drift', air: true, capital: true, score: 0 },
  carrier:  { model: 'carrier', hp: 14000, radius: 120, cy: 8, spheres: [[0, 6, 80, 22], [0, 6, 40, 23], [0, 6, 0, 23], [0, 6, -40, 23], [0, 6, -80, 22], [-15, 26, -30, 10]], ai: null, capital: true, structure: true, score: 0 },
  // The Concord's own battle engine: late in the campaign only.
  warden:   { model: 'warden', hp: 2400, radius: 4.6, cy: 0, speed: 15, turn: 1.7, ai: 'ground', legs: 'biped', stand: 5.25, weapon: 'heavygun', weaponAir: 'flak', range: 720, sensor: 1400, hits: 'any', aimRate: 2.2, score: 1500 },
  // Tessera's wildlife.
  ray:       { model: 'ray', hp: 280, radius: 5, cy: 0, speed: 86, turn: 1.7, ai: 'fighter', weapon: 'spit', range: 320, sensor: 1700, hits: 'any', air: true, flap: 5.5, minAlt: 28, score: 80 },
  matriarch: { model: 'matriarch', hp: 5200, radius: 28, cy: 0, speed: 15, turn: 0.22, ai: 'frigate', weapon: 'spit', weapon2: 'spit', range: 700, sensor: 1800, hits: 'any', air: true, capital: true, flap: 1.3, score: 2500 },
  // The dreadnought and the parts of it that can be shot off.
  dreadnought: { model: 'dreadnought', hp: 1e9, radius: 190, cy: 0, speed: 4.5, turn: 0.03, orbit: 700, ai: 'boss', air: true, capital: true, score: 10000,
    spheres: [[0, 0, -110, 24], [0, 0, -70, 25], [0, 0, -30, 26], [0, 12, -40, 22], [0, 0, 10, 26], [0, 0, 50, 26], [0, 0, 90, 24], [0, 0, 130, 20], [0, 0, 160, 12], [40, -4, -90, 12], [-40, -4, -90, 12], [40, -4, -50, 13], [-40, -4, -50, 13], [40, -4, -10, 13], [-40, -4, -10, 13], [40, -4, 30, 13], [-40, -4, 30, 13], [40, -4, 70, 11], [-40, -4, 70, 11]] },
  dn_engine: { model: 'none', hp: 1700, radius: 13, cy: 0, air: true, part: true, score: 600 },
  dn_core:   { model: 'none', hp: 4200, radius: 13, cy: 0, air: true, part: true, score: 2000 },
  dn_turret: { model: 'flak_enemy', hp: 380, radius: 4, cy: 2, air: true, part: true, ai: 'turret', weapon: 'flak', weaponGround: 'heavygun', range: 1100, sensor: 1300, hits: 'any', aimRate: 2.4, score: 200 },
  // Buildings.
  hq:        { model: 'hq', hp: 3200, radius: 23, cy: 9, structure: true, key: true, score: 1000 },
  generator: { model: 'generator', hp: 1100, radius: 10, cy: 7, structure: true, key: true, score: 500, volatile: 26 },
  radar:     { model: 'radar', hp: 700, radius: 8, cy: 10, structure: true, key: true, score: 400, spin: 'dish' },
  factory:   { model: 'factory', hp: 2000, radius: 21, cy: 7, structure: true, key: true, score: 800 },
  hangar:    { model: 'hangar', hp: 1700, radius: 20, cy: 7, structure: true, key: true, score: 700 },
  fueltank:  { model: 'fueltank', hp: 380, radius: 7.5, cy: 6, structure: true, score: 150, volatile: 34 },
  tower:     { model: 'tower', hp: 320, radius: 5, cy: 14, structure: true, score: 150 },
  depot:     { model: 'depot', hp: 600, radius: 8.5, cy: 3.5, structure: true, score: 200, volatile: 20 },
  ally_hq:   { model: 'ally_hq', hp: 5000, radius: 17, cy: 6, structure: true, score: 0 },
  hospital:  { model: 'ally_hq', hp: 1600, radius: 17, cy: 6, structure: true, neutral: true, score: 0 },
  house:     { model: 'house_a', hp: 420, radius: 6.5, cy: 4, structure: true, civil: true, score: 0 },
};
for (const k in TYPES) TYPES[k].name = k;

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _n = { x: 0, y: 1, z: 0 };
let nextId = 1;

export class Unit {
  constructor(world, type, team, x, y, z, yaw = 0, model = null) {
    const def = TYPES[type];
    this.world = world; this.id = nextId++; this.type = type; this.def = def; this.team = team;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3();
    this.yaw = yaw; this.pitch = 0; this.roll = 0; this.speed = 0;
    this.hp = this.maxHp = def.hp; this.alive = true; this.isAir = !!def.air; this.isPlayer = false;
    this.radius = def.radius; this.cy = def.cy;
    this.target = null; this.thinkT = Math.random() * 0.6; this.fireT = rand(0.5, 2); this.burst = 0; this.fire2T = rand(3, 8);
    this.aimYaw = yaw; this.aimPitch = 0; this.aimed = false;
    this.home = new THREE.Vector3(x, y, z); this.goal = null; this.base = null; this.sleep = false;
    this.state = 'idle'; this.stateT = 0; this.avoidT = 0; this.avoidYaw = 0; this.orbit = Math.random() * 6.28;
    const name = model || (Array.isArray(def.model) ? def.model[team === TEAM.ALLY ? 0 : 1] : def.model);
    const o = this.obj = getModel(name, team === TEAM.RAIDER ? [0.78, 0.5, 0.34] : null);
    o.rotation.order = 'YXZ';
    this.parts = {};
    for (const n of ['turret', 'barrel', 'muzzle', 'wing_L', 'wing_R', 'rotor_L', 'rotor_R', 'dish', 'lamp', 'rotor', 'radar', 'bay', 'door', 'engine']) { const p = o.getObjectByName(n); if (p) this.parts[n] = p; }
    this.muzzles = [];
    for (let i = 1; i <= 8; i++) { const p = o.getObjectByName('muzzle_' + i); if (p) this.muzzles.push(p); }
    if (def.legs) {
      const quad = def.legs === 'quad';
      const mk = (n, dir) => new Leg(o.getObjectByName('hip_' + n), o.getObjectByName('knee_' + n), o.getObjectByName('foot_' + n), dir, quad ? 0.4 : 0.55);
      const legs = (quad ? [['FL', 1, 0], ['FR', 1, 1], ['RL', -1, 1], ['RR', -1, 0]] : [['L', 1, 0], ['R', 1, 1]]).map(([n, dir, group]) => {
        const leg = mk(n, dir), h = leg.hip.position;
        return quad ? { leg, hx: h.x * 1.45, hz: h.z * 1.25, group } : { leg, hx: h.x * 1.25, hz: h.z + 0.5, group };
      });
      this.gait = new Gait(legs, quad ? { stride: 3.2, stepTime: 0.5, lift: 1.6, stand: def.stand, period: 1.5, swing: 0.42 } : { stride: 2.6, stepTime: 0.28, lift: 1.3, stand: def.stand, period: 0.64, swing: 0.5, lead: 0.72 });
      // A battle engine on foot keeps its wings folded.
      if (!quad) { for (const s of [1, -1]) { const wg = o.getObjectByName(s > 0 ? 'wing_L' : 'wing_R'); if (wg) { wg.rotation.z = s * 1.2; wg.rotation.y = s * -0.35; } } this.parts.muzzle = o.getObjectByName('muzzle_C'); delete this.parts.wing_L; delete this.parts.wing_R; }
    }
    this.sync();
    world.scene.add(o);
  }

  sync() {
    const o = this.obj;
    o.position.copy(this.pos);
    o.rotation.set(this.pitch, this.yaw, this.roll);
  }

  // World position of the hit centre.
  centre(out) { return out.set(this.pos.x, this.pos.y + this.cy, this.pos.z); }

  muzzlePos(out, node = this.parts.muzzle) {
    if (node) { this.obj.updateWorldMatrix(true, true); return node.getWorldPosition(out); }
    return out.set(this.pos.x, this.pos.y + this.cy, this.pos.z);
  }

  update(dt) {
    const def = this.def, P = this.parts;
    if (def.spin && P[def.spin]) P[def.spin].rotation.y += dt * 1.1;
    if (P.radar) P.radar.rotation.y += dt * 1.6;
    if (P.rotor_L) { P.rotor_L.rotation.y += dt * 38; P.rotor_R.rotation.y -= dt * 38; }
    if (def.flap && P.wing_L) { const a = Math.sin(this.world.time * def.flap + this.id) * 0.42; P.wing_L.rotation.z = a; P.wing_R.rotation.z = -a; }
    if (this.mount) { this.mount.getWorldPosition(this.pos); this.vel.copy(this.parent.vel); if (def.ai) this.yaw = this.parent.yaw; }
    if (!def.ai || this.sleep) return;
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = rand(0.45, 0.8); this.target = this.world.acquire(this);
      if (def.ai === 'ground') { const f = this.world.shots.fallingOn(this); if (f) this.flee = f; }
      else if (def.ai === 'fighter') this.chaser = tailed(this);
    }
    if (this.target && !this.target.alive) this.target = null;
    AI[def.ai](this, dt);
    this.sync();
  }
}

// ---- Shared behaviour --------------------------------------------------------------------------

const pickWeapon = (u) => {
  const d = u.def, t = u.target;
  return WEAPONS[t && t.isAir && d.weaponAir ? d.weaponAir : t && !t.isAir && d.weaponGround ? d.weaponGround : d.weapon];
};

// Gunners are not perfect. Each burst is laid a little off, and further off against a fast aircraft,
// so speed and turning are what keep a pilot alive; a slow, straight approach gets hit.
function layOff(u, t, w) {
  const e = u.err || (u.err = { x: 0, y: 0, z: 0, lead: 1, t: 0 });
  if (u.world.time >= e.t) {
    e.t = u.world.time + rand(0.7, 1.3);
    // A machine on the ground is an easy mark standing still and a poor one on the move: the faster it
    // goes, the wider the shot falls and the worse its lead is judged.
    const gs = Math.hypot(t.vel.x, t.vel.z);
    const blind = u.site && u.site.fx && u.site.fx.blind ? 2.2 : 1;      // the base's radar is gone
    const k = blind * (t.isAir ? (w.aimErr ?? 0.012) * (0.4 + Math.hypot(t.vel.x, t.vel.y, t.vel.z) / 130) : (w.aimErrGround ?? 0.02) * (0.8 + Math.min(gs / 10, 2.5)));
    e.x = rand(-1, 1) * k; e.y = rand(-1, 1) * k * 0.7; e.z = rand(-1, 1) * k; e.lead = t.isAir ? rand(0.78, 1.12) : gs > 2 ? rand(0.5, 1.35) : 1;
  }
  return e;
}

// No more than two missiles hunt the Talon at once: a battery holds its fire while two are in the air.
const missileHold = (u, t, w) => w.kind === 'missile' && t.isPlayer && u.world.shots.homing(t) >= 2;

// Turn the turret toward the target (leading it) and fire when lined up.
function aimAndFire(u, dt, w, from = null) {
  const t = u.target, def = u.def;
  if (!t) { u.aimed = false; return; }
  const P = u.parts;
  u.centre(_a); if (P.turret) _a.y += 1;
  const tx = t.pos.x - _a.x, ty = t.pos.y + t.cy - _a.y, tz = t.pos.z - _a.z;
  const dist = Math.hypot(tx, ty, tz);
  const lead = w.kind === 'missile' ? 0 : dist / w.speed;
  const lx = tx + t.vel.x * lead, lz = tz + t.vel.z * lead;
  let ly = ty + t.vel.y * lead;
  if (w.grav) ly += 0.5 * w.grav * lead * lead;
  const wantYaw = Math.atan2(lx, lz), wantPitch = Math.atan2(ly, Math.hypot(lx, lz));
  const rate = (def.aimRate || 1.5) * dt;
  const ey = wrapAngle(wantYaw - u.aimYaw), ep = wantPitch - u.aimPitch;
  u.aimYaw += clamp(ey, -rate, rate); u.aimPitch += clamp(ep, -rate, rate);
  u.aimPitch = clamp(u.aimPitch, -0.25, 1.35);
  if (P.turret) P.turret.rotation.y = u.aimYaw - u.yaw;
  if (P.barrel) P.barrel.rotation.x = -u.aimPitch;
  u.aimed = Math.abs(ey) < 0.06 && Math.abs(ep) < 0.08;
  u.fireT -= dt;
  if (u.fireT > 0 || dist > def.range || !u.aimed) return;
  if (missileHold(u, t, w)) { u.fireT = 0.8; return; }
  u.muzzlePos(_v, from || P.muzzle);
  if (!clearLine(_v.x, _v.y, _v.z, t.pos.x, t.pos.y + t.cy, t.pos.z)) { u.fireT = 0.4; u.hillAt = u.world.time; return; }
  // A building of its own side in the way: hold fire and look for a clear line. (The other side's
  // buildings are shot through, which is how a town comes apart when it is fought over.)
  const bl = def.ai === 'turret' ? null : u.world.blocker(_v.x, _v.y, _v.z, t.pos.x, t.pos.y + t.cy, t.pos.z, t);
  if (bl && u.world.friendly(u.team, bl.team)) { u.fireT = 0.5; u.blockedAt = u.world.time; return; }
  const e = layOff(u, t, w);
  // The lead is misjudged along the target's path; the lay is off by a small angle.
  const ex = e.x + t.vel.x * lead * (e.lead - 1) / dist, ey2 = e.y + t.vel.y * lead * (e.lead - 1) / dist, ez = e.z + t.vel.z * lead * (e.lead - 1) / dist;
  let sx = Math.sin(u.aimYaw) * Math.cos(u.aimPitch) + ex, sy = Math.sin(u.aimPitch) + ey2, sz = Math.cos(u.aimYaw) * Math.cos(u.aimPitch) + ez;
  const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
  shoot(u, w, _v, sx, sy, sz, t);
}

function shoot(u, w, from, dx, dy, dz, target) {
  const world = u.world;
  world.shots.fire(w, u.team, u, from.x, from.y, from.z, dx, dy, dz, target);
  if (w.kind !== 'missile' && w.kind !== 'bomb') world.fx.muzzle(from.x, from.y, from.z, dx, dy, dz, w.splash ? 1.6 : 0.7);
  world.audio.shot(w.sound, from.x, from.y, from.z);
  if (w.burst) {
    u.burst++;
    if (u.burst >= w.burst) { u.burst = 0; u.fireT = w.pause * rand(0.8, 1.3); } else u.fireT = 1 / w.rate;
  } else u.fireT = (1 / w.rate) * rand(0.85, 1.25);
  if (u.site && u.site.fx && u.site.fx.slow) u.fireT *= 2;                 // the base's generator is gone
}

// Amphibious armour (swim) crosses water hull-down, slowly; everything else keeps to dry ground.
const AFLOAT = -1.5;
function passable(x, z, y, swim) { const h = heightAt(x, z); return swim ? h < 1.2 || Math.abs(h - y) < 9 : h > 1.2 && Math.abs(h - y) < 9; }

// Is an enemy aircraft sitting behind this one with its nose on it? (The Talon, or a fighter hunting it.)
function tailed(u) {
  const W = u.world; let found = null;
  const chk = (q) => {
    if (!q.alive || !q.isAir || W.friendly(q.team, u.team)) return;
    const dx = u.pos.x - q.pos.x, dy = u.pos.y - q.pos.y, dz = u.pos.z - q.pos.z, d = Math.hypot(dx, dy, dz);
    if (d > 650 || d < 1) return;
    const qs = q.vel.length() || 1, us = u.vel.length() || 1;
    const nose = (q.vel.x * dx + q.vel.y * dy + q.vel.z * dz) / (qs * d), behind = (u.vel.x * dx + u.vel.y * dy + u.vel.z * dz) / (us * d);
    if (nose > 0.9 && behind > 0.3) found = q;
  };
  if (W.player && W.player.alive && W.player.mode === 'jet') chk(W.player);
  for (const q of W.units) if (q.def.ai === 'fighter' && q.target === u) chk(q);
  return found;
}

// Drive a ground vehicle toward a point, steering round water and cliffs.
function drive(u, tx, tz, dt, mul = 1) {
  const def = u.def, dx = tx - u.pos.x, dz = tz - u.pos.z, d = Math.hypot(dx, dz);
  let want = Math.atan2(dx, dz);
  if (u.avoidT > 0) { u.avoidT -= dt; want = u.avoidYaw; }
  else if (d > 6) {
    const px = u.pos.x + Math.sin(want) * 16, pz = u.pos.z + Math.cos(want) * 16, W = u.world;
    // Water, a cliff or a building ahead: go round it.
    const wall = W.inBlock(px, pz) || W.inBlock(u.pos.x + Math.sin(want) * 8, u.pos.z + Math.cos(want) * 8);
    if (wall || !passable(px, pz, u.pos.y, u.swim)) {
      for (const off of [0.7, -0.7, 1.3, -1.3, 2.1, -2.1, 3.1]) {
        const a = want + off, qx = u.pos.x + Math.sin(a) * 16, qz = u.pos.z + Math.cos(a) * 16;
        if (passable(qx, qz, u.pos.y, u.swim) && !W.inBlock(qx, qz) && !W.inBlock(u.pos.x + Math.sin(a) * 8, u.pos.z + Math.cos(a) * 8)) { u.avoidYaw = a; u.avoidT = wall ? 0.9 : 1.6; want = a; break; }
      }
    }
  }
  const err = wrapAngle(want - u.yaw);
  u.yaw += clamp(err, -def.turn * dt, def.turn * dt);
  u.afloat = u.swim && heightAt(u.pos.x, u.pos.z) < AFLOAT + 0.4;
  const ts = d < 5 ? 0 : def.speed * mul * (Math.abs(err) < 0.8 ? 1 : 0.2) * (u.afloat ? 0.65 : 1);
  u.speed = damp(u.speed, ts, 2, dt);
  const nx = u.pos.x + Math.sin(u.yaw) * u.speed * dt, nz = u.pos.z + Math.cos(u.yaw) * u.speed * dt;
  if (u.swim || heightAt(nx, nz) > 0.8) { u.pos.x = nx; u.pos.z = nz; } else u.speed = 0;
  // Never inside a building: pushed out to its wall.
  const b = u.world.inBlock(u.pos.x, u.pos.z, 2.5);
  if (b) { const bx = u.pos.x - b.pos.x, bz = u.pos.z - b.pos.z, bl = Math.hypot(bx, bz) || 1, r = b.radius * 0.72 + 2.5; u.pos.x = b.pos.x + bx / bl * r; u.pos.z = b.pos.z + bz / bl * r; }
  u.vel.set(Math.sin(u.yaw) * u.speed, 0, Math.cos(u.yaw) * u.speed);
}

function settle(u, dt) {
  if (u.gait) {
    const y = u.gait.update(dt, u.pos.x, u.pos.z, u.yaw, u.vel.x, u.vel.z, heightAt, (l) => { u.world.fx.dust(l.pos.x, l.pos.y, l.pos.z, 2.2, 2); u.world.audio.step(l.pos.x, l.pos.y, l.pos.z, 1.4); });
    u.pos.y = y;
    u.sync();
    u.gait.pose(u.obj);
    return;
  }
  u.pos.y = heightAt(u.pos.x, u.pos.z);
  if (u.swim && u.pos.y < AFLOAT) {
    // Afloat: level, rocking a little, pushing a wake.
    u.pos.y = AFLOAT + Math.sin(u.world.time * 1.7 + u.id) * 0.12;
    u.pitch = damp(u.pitch, -0.05 + Math.sin(u.world.time * 1.3 + u.id) * 0.03, 3, dt); u.roll = damp(u.roll, Math.sin(u.world.time * 1.1 + u.id * 2) * 0.04, 3, dt);
    u.wakeT = (u.wakeT || 0) - dt;
    if (u.wakeT <= 0 && u.speed > 1.5) { u.wakeT = 0.45; u.world.fx.splash(u.pos.x - Math.sin(u.yaw) * 3, u.pos.z - Math.cos(u.yaw) * 3, 1.5); }
    return;
  }
  normalAt(u.pos.x, u.pos.z, _n);
  const s = Math.sin(u.yaw), c = Math.cos(u.yaw);
  u.pitch = damp(u.pitch, Math.asin(clamp(_n.x * s + _n.z * c, -0.7, 0.7)), 6, dt);
  u.roll = damp(u.roll, -Math.asin(clamp(_n.x * c - _n.z * s, -0.7, 0.7)), 6, dt);
}

// Steer a flying unit's velocity toward a point, keeping clear of the ground.
function fly(u, gx, gy, gz, dt, speed, turn = u.def.turn) {
  const def = u.def;
  let sp = u.vel.length();
  if (sp < 1) { u.vel.set(Math.sin(u.yaw), 0, Math.cos(u.yaw)); sp = 1; }
  let dx = u.vel.x / sp, dy = u.vel.y / sp, dz = u.vel.z / sp;
  // Look ahead: pull up before the ground does it for us.
  const ax = u.pos.x + dx * sp * 2.2, az = u.pos.z + dz * sp * 2.2;
  const floor = Math.max(heightAt(ax, az), heightAt(u.pos.x + dx * sp, u.pos.z + dz * sp), heightAt(u.pos.x, u.pos.z), 0) + (def.minAlt || 55);
  if (u.pos.y + dy * sp * 2.2 < floor) { gx = u.pos.x + dx * 300; gz = u.pos.z + dz * 300; gy = Math.max(gy, floor + 200); }
  // The Anchor is solid: steer round it, on the side the machine is already heading.
  const S = u.world.anchorSolid;
  if (S) {
    const px = u.pos.x + dx * sp * 1.6, py = u.pos.y + dy * sp * 1.6, pz = u.pos.z + dz * sp * 1.6;
    const reach = Math.max(S.reach(py), S.reach(u.pos.y));
    if (reach > 0 && Math.hypot(px - S.x, pz - S.z) < reach + 70) {
      let rx = u.pos.x - S.x, rz = u.pos.z - S.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      const side = -rz * dx + rx * dz > 0 ? 1 : -1;
      gx = u.pos.x + (-rz * side * 0.8 + rx * 0.6) * 500; gz = u.pos.z + (rx * side * 0.8 + rz * 0.6) * 500; gy = u.pos.y;
    }
  }
  let wx = gx - u.pos.x, wy = gy - u.pos.y, wz = gz - u.pos.z;
  const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
  wy = clamp(wy, -0.6, 0.65);
  const ang = Math.acos(clamp(dx * wx + dy * wy + dz * wz, -1, 1));
  const k = ang > 1e-4 ? Math.min(1, (turn * dt) / ang) : 1;
  const oyaw = Math.atan2(dx, dz);
  dx += (wx - dx) * k; dy += (wy - dy) * k; dz += (wz - dz) * k;
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  sp = damp(sp, speed, 0.8, dt);
  u.vel.set(dx * sp, dy * sp, dz * sp);
  u.pos.addScaledVector(u.vel, dt);
  if (u.pos.y > 1150) u.pos.y = 1150;
  const nyaw = Math.atan2(dx, dz), rate = wrapAngle(nyaw - oyaw) / Math.max(dt, 1e-3);
  u.yaw = nyaw; u.pitch = -Math.asin(clamp(dy, -1, 1));
  u.roll = damp(u.roll, clamp(-rate * 1.1, -1.25, 1.25), 4, dt);
  return ang;
}

// ---- Behaviours --------------------------------------------------------------------------------

const AI = {
  turret(u, dt) { aimAndFire(u, dt, pickWeapon(u)); },

  // The dreadnought: a slow circuit over its home, carrying its parts with it.
  boss(u, dt) {
    AI.drift(u, dt);
    u.sync(); u.obj.updateWorldMatrix(true, true);
    for (const p of u.partsList || []) if (!p.alive) p.mount.getWorldPosition(p.pos);
  },

  ground(u, dt) {
    const def = u.def, t = u.target, W = u.world, now = W.time;
    let gx = u.pos.x, gz = u.pos.z, mul = 1;
    // On a route (a wave crossing to its landing): keep to it until the enemy is close.
    const march = u.goal && (!t || Math.hypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z) > def.range * 0.8);
    if (u.goal && Math.hypot(u.goal.x - u.pos.x, u.goal.z - u.pos.z) < 40) { u.goal = u.route && u.route.length ? u.route.shift() : null; if (!u.goal) u.home.copy(u.pos); }
    if (u.flee && now < u.flee.until) {
      // A shell or a bomb is coming down here: get out from under it, flat out.
      let ax = u.pos.x - u.flee.x, az = u.pos.z - u.flee.z; const al = Math.hypot(ax, az);
      if (al < 3) { ax = Math.sin(u.yaw); az = Math.cos(u.yaw); } else { ax /= al; az /= al; }      // right on top of it: straight ahead is quickest
      gx = u.pos.x + ax * 40; gz = u.pos.z + az * 40; mul = 1.5;
    } else if (march && u.goal) { gx = u.goal.x; gz = u.goal.z; }
    else if (t) {
      const d = Math.hypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z);
      // Under the Talon's sights, hit a moment ago, or with a wall in the way: move, and keep moving.
      const hot = now - (u.hurtAt ?? -9) < 3 || (W.player && W.player.aimUnit === u) || now - (u.blockedAt ?? -9) < 1.5;
      // In range but with a hill in the way: close in until the gun can see.
      if (d > def.range * 0.72 || now - (u.hillAt ?? -9) < 1.2) { gx = t.pos.x; gz = t.pos.z; }
      else if (d < def.range * 0.3 && !t.def.structure) { gx = u.pos.x * 2 - t.pos.x; gz = u.pos.z * 2 - t.pos.z; mul = 0.6; }
      else {
        // In range: creep sideways so the line does not stand still.
        u.stateT -= dt;
        if (u.stateT <= 0) { u.stateT = hot ? rand(1.2, 2.6) : rand(3, 7); u.orbit = randSign() * rand(0.4, 1); }
        const a = Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z) + (hot ? 1.2 : 1.57) * Math.sign(u.orbit);
        gx = u.pos.x + Math.sin(a) * 30; gz = u.pos.z + Math.cos(a) * 30; mul = hot ? 1 : 0.35 * Math.abs(u.orbit);
      }
      // Posted to hold a place: it fights from there and does not chase.
      if (u.post) { const L = u.post.leash ?? 70, px = gx - u.post.x, pz = gz - u.post.z, pd = Math.hypot(px, pz); if (pd > L) { gx = u.post.x + px / pd * L; gz = u.post.z + pz / pd * L; } }
    } else if (u.post && Math.hypot(u.post.x - u.pos.x, u.post.z - u.pos.z) > 28) {
      gx = u.post.x; gz = u.post.z;
    } else {
      u.stateT -= dt;
      if (u.stateT <= 0) { u.stateT = rand(5, 14); const a = rand(6.28), r = u.post ? rand(4, 22) : rand(15, 70), h = u.post || u.home; u.wx = h.x + Math.sin(a) * r; u.wz = h.z + Math.cos(a) * r; }
      gx = u.wx ?? u.pos.x; gz = u.wz ?? u.pos.z; mul = 0.45;
    }
    drive(u, gx, gz, dt, mul);
    settle(u, dt);
    aimAndFire(u, dt, pickWeapon(u));
    if (!t && u.parts.turret) { u.aimYaw += clamp(wrapAngle(u.yaw - u.aimYaw), -dt, dt); u.parts.turret.rotation.y = u.aimYaw - u.yaw; }
  },

  fighter(u, dt) {
    const def = u.def, t = u.target, w = WEAPONS[def.weapon], now = u.world.time;
    u.stateT -= dt;
    let gx, gy, gz, speed = def.speed, turn = def.turn;
    // Someone is on its tail, or it has just been hit: break hard and jink, then come back at them.
    if (u.state !== 'evade' && now > (u.evadeOk || 0) && ((u.chaser && u.chaser.alive) || now - (u.hurtAt ?? -9) < 0.4)) {
      u.state = 'evade'; u.stateT = rand(2.2, 3.6); u.jinkT = 0; u.evadeOk = now + u.stateT + rand(2.5, 5);
      if (u.chaser && u.chaser.alive) u.target = u.chaser;
    }
    if (u.state === 'evade') {
      u.jinkT -= dt;
      if (u.jinkT <= 0) {
        u.jinkT = rand(0.9, 1.6);
        const a = u.yaw + randSign() * rand(1.2, 2.4), floor = Math.max(heightAt(u.pos.x, u.pos.z), 0) + 90;
        u.bx = u.pos.x + Math.sin(a) * 600; u.bz = u.pos.z + Math.cos(a) * 600; u.by = clamp(u.pos.y + rand(-240, 280), floor, 1000);
      }
      gx = u.bx; gy = u.by; gz = u.bz; speed *= 1.2; turn *= 1.6;
      if (u.stateT <= 0) u.state = 'attack';
    } else if (t) {
      const tx = t.pos.x - u.pos.x, ty = t.pos.y + t.cy - u.pos.y, tz = t.pos.z - u.pos.z, d = Math.hypot(tx, ty, tz);
      if (u.state === 'break') {
        gx = u.bx; gy = u.by; gz = u.bz;
        if (u.stateT <= 0 || Math.hypot(gx - u.pos.x, gz - u.pos.z) < 80) u.state = 'attack';
      } else {
        const lead = d / w.speed;
        gx = t.pos.x + t.vel.x * lead; gy = t.pos.y + t.cy + t.vel.y * lead; gz = t.pos.z + t.vel.z * lead;
        const sp = u.vel.length() || 1;
        const dot = (u.vel.x * tx + u.vel.y * ty + u.vel.z * tz) / (sp * d);
        u.fireT -= dt; u.fire2T -= dt;
        if (d < def.range && dot > 0.992 && u.fireT <= 0) {
          u.muzzlePos(_v);
          const l = Math.hypot(gx - _v.x, gy - _v.y, gz - _v.z) || 1;
          shoot(u, w, _v, (gx - _v.x) / l, (gy - _v.y) / l, (gz - _v.z) / l, t);
        }
        if (def.weapon2 && t.isAir && d < 1100 && d > 260 && dot > 0.94 && u.fire2T <= 0 && !missileHold(u, t, WEAPONS[def.weapon2])) {
          u.fire2T = rand(7, 12);
          u.world.shots.fire(WEAPONS[def.weapon2], u.team, u, u.pos.x, u.pos.y - 1, u.pos.z, u.vel.x / sp, u.vel.y / sp, u.vel.z / sp, t, u.vel);
          u.world.audio.shot('missile', u.pos.x, u.pos.y, u.pos.z);
        }
        // Too close, or about to fly into the ground chasing something on it: break off.
        if (d < (t.isAir ? 130 + (t.def.capital ? t.radius * 0.8 : 0) : 260)) {
          u.state = 'break'; u.stateT = rand(2.5, 4.5);
          const a = u.yaw + randSign() * rand(0.5, 1.3);
          u.bx = u.pos.x + Math.sin(a) * 700; u.bz = u.pos.z + Math.cos(a) * 700; u.by = Math.max(u.pos.y, t.pos.y) + rand(120, 320);
        }
        if (!t.isAir && d < 500) speed *= 0.8;
      }
    } else {
      // Patrol a wide circle over home.
      u.orbit += dt * 0.12;
      const hx = u.goal ? u.goal.x : u.home.x, hz = u.goal ? u.goal.z : u.home.z;
      gx = hx + Math.sin(u.orbit) * 650; gz = hz + Math.cos(u.orbit) * 650;
      gy = Math.max(heightAt(gx, gz), 0) + 260 + Math.sin(u.orbit * 2.3) * 60;
      speed *= 0.82;
    }
    fly(u, gx, gy, gz, dt, speed, turn);
  },

  gunship(u, dt) {
    const def = u.def, t = u.target;
    let gx, gz, gy, face;
    if (t) {
      // Hit: it reverses its circle and changes height, so the next burst goes where it was.
      const now = u.world.time;
      if (now - (u.hurtAt ?? -9) < 0.3 && now > (u.jinkOk || 0)) { u.jinkOk = now + 2.5; u.dir = -(u.dir || 1); u.lift = rand(-22, 40); u.wide = rand(170, 290); }
      u.orbit += dt * 0.22 * (u.dir || 1);
      const R = u.wide || 210;
      gx = t.pos.x + Math.sin(u.orbit) * R; gz = t.pos.z + Math.cos(u.orbit) * R;
      gy = Math.max(heightAt(gx, gz), heightAt(u.pos.x, u.pos.z), t.pos.y, 0) + 62 + (u.lift || 0);
      face = Math.atan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z);
    } else {
      u.orbit += dt * 0.1;
      const hx = u.goal ? u.goal.x : u.home.x, hz = u.goal ? u.goal.z : u.home.z;
      gx = hx + Math.sin(u.orbit) * 160; gz = hz + Math.cos(u.orbit) * 160;
      gy = Math.max(heightAt(gx, gz), heightAt(u.pos.x, u.pos.z), 0) + 70;
      face = Math.atan2(gx - u.pos.x, gz - u.pos.z);
    }
    _v.set(gx - u.pos.x, gy - u.pos.y, gz - u.pos.z);
    const d = _v.length();
    _v.multiplyScalar(Math.min(def.speed, d * 0.8) / (d || 1));
    u.vel.x = damp(u.vel.x, _v.x, 1.4, dt); u.vel.y = damp(u.vel.y, _v.y, 2, dt); u.vel.z = damp(u.vel.z, _v.z, 1.4, dt);
    u.pos.addScaledVector(u.vel, dt);
    const oy = u.yaw;
    u.yaw += clamp(wrapAngle(face - u.yaw), -1.5 * dt, 1.5 * dt);
    // Nose down into the direction of travel, like a helicopter.
    const fwd = u.vel.x * Math.sin(u.yaw) + u.vel.z * Math.cos(u.yaw), side = u.vel.x * Math.cos(u.yaw) - u.vel.z * Math.sin(u.yaw);
    u.pitch = damp(u.pitch, clamp(fwd * 0.012, -0.3, 0.35), 3, dt);
    u.roll = damp(u.roll, clamp(-side * 0.012 - wrapAngle(u.yaw - oy) / Math.max(dt, 1e-3) * 0.2, -0.4, 0.4), 3, dt);
    if (t) {
      u.fireT -= dt;
      const td = Math.hypot(t.pos.x - u.pos.x, t.pos.y - u.pos.y, t.pos.z - u.pos.z);
      if (u.fireT <= 0 && td < def.range && Math.abs(wrapAngle(face - u.yaw)) < 0.12) {
        const w = WEAPONS[def.weapon];
        u.muzzlePos(_v);
        const e = layOff(u, t, w), lead = td / w.speed * e.lead;
        let ax = t.pos.x + t.vel.x * lead - _v.x, ay = t.pos.y + t.cy - _v.y, az = t.pos.z + t.vel.z * lead - _v.z, l = Math.hypot(ax, ay, az) || 1;
        ax += e.x * l; ay += e.y * l; az += e.z * l; l = Math.hypot(ax, ay, az) || 1;
        shoot(u, w, _v, ax / l, ay / l, az / l, t);
      }
    }
  },

  bomber(u, dt) {
    const def = u.def, t = u.target;
    let gx, gz, gy;
    u.stateT -= dt;
    if (t && u.state !== 'egress') {
      gx = t.pos.x; gz = t.pos.z; gy = Math.max(t.pos.y, 0) + 300;
      const hd = Math.hypot(gx - u.pos.x, gz - u.pos.z);
      // Release so the stick of bombs walks across the target.
      const fall = Math.sqrt(2 * Math.max(u.pos.y - t.pos.y, 10) / 9.8);
      u.fireT -= dt;
      if (hd < u.vel.length() * fall + 60 && hd > 20 && u.fireT <= 0) {
        const w = WEAPONS[def.weapon];
        u.muzzlePos(_v, u.parts.bay);
        u.world.shots.fire(w, u.team, u, _v.x, _v.y, _v.z, 0, -1, 0, t, u.vel);
        u.world.audio.shot('drop', _v.x, _v.y, _v.z);
        u.burst++;
        if (u.burst >= w.burst) { u.burst = 0; u.fireT = w.pause; u.state = 'egress'; u.stateT = 16; } else u.fireT = 1 / w.rate;
      }
    } else {
      if (u.stateT <= 0) u.state = 'ingress';
      const a = u.state === 'egress' ? u.yaw : (u.orbit += dt * 0.05);
      gx = u.pos.x + Math.sin(a) * 800; gz = u.pos.z + Math.cos(a) * 800; gy = 320;
      if (Math.hypot(gx, gz) > 4200) { gx = 0; gz = 0; }
    }
    fly(u, gx, gy, gz, dt, def.speed);
    u.roll *= 0.6;
  },

  frigate(u, dt) {
    const def = u.def, t = u.target;
    const hx = u.goal ? u.goal.x : u.home.x, hz = u.goal ? u.goal.z : u.home.z;
    u.orbit += dt * 0.02;
    let gx = hx + Math.sin(u.orbit) * 260, gz = hz + Math.cos(u.orbit) * 260;
    if (t && !t.isAir) { gx = t.pos.x; gz = t.pos.z; }
    const want = Math.atan2(gx - u.pos.x, gz - u.pos.z), d = Math.hypot(gx - u.pos.x, gz - u.pos.z);
    u.yaw += clamp(wrapAngle(want - u.yaw), -def.turn * dt, def.turn * dt);
    u.speed = damp(u.speed, d > 150 ? def.speed : 2, 0.4, dt);
    u.vel.set(Math.sin(u.yaw) * u.speed, 0, Math.cos(u.yaw) * u.speed);
    u.pos.addScaledVector(u.vel, dt);
    const alt = Math.max(heightAt(u.pos.x, u.pos.z), 0) + 190;
    u.pos.y = damp(u.pos.y, Math.max(alt, u.home.y), 0.3, dt);
    u.roll = Math.sin(u.world.time * 0.3 + u.id) * 0.02;
    if (!t) return;
    // Each gun blister fires on its own clock.
    const dist = Math.hypot(t.pos.x - u.pos.x, t.pos.y - u.pos.y, t.pos.z - u.pos.z);
    if (dist > def.range) return;
    if (!u.muzzles.length && u.parts.muzzle) u.muzzles = [u.parts.muzzle, u.parts.muzzle];
    u.gunT = u.gunT || u.muzzles.map(() => rand(0.5, 3));
    const w = WEAPONS[t.isAir ? def.weapon : def.weapon2];
    for (let i = 0; i < u.muzzles.length; i++) {
      u.gunT[i] -= dt;
      if (u.gunT[i] > 0) continue;
      u.muzzlePos(_v, u.muzzles[i]);
      const e = layOff(u, t, w), lead = dist / w.speed * e.lead;
      let ax = t.pos.x + t.vel.x * lead - _v.x, ay = t.pos.y + t.cy + t.vel.y * lead + 0.5 * (w.grav || 0) * lead * lead - _v.y, az = t.pos.z + t.vel.z * lead - _v.z, l = Math.hypot(ax, ay, az) || 1;
      ax += e.x * l; ay += e.y * l; az += e.z * l; l = Math.hypot(ax, ay, az) || 1;
      u.world.shots.fire(w, u.team, u, _v.x, _v.y, _v.z, ax / l, ay / l, az / l, t);
      u.world.fx.muzzle(_v.x, _v.y, _v.z, ax / l, ay / l, az / l, 1.5);
      u.world.audio.shot(w.sound, _v.x, _v.y, _v.z);
      u.gunT[i] = t.isAir ? rand(0.5, 1.2) : rand(2.2, 4);
    }
  },

  drift(u, dt) {
    u.orbit += dt * 0.012;
    const R = u.def.orbit || 500;
    let gx = u.home.x + Math.sin(u.orbit) * R, gz = u.home.z + Math.cos(u.orbit) * R;
    // A ship with somewhere to go heads straight there.
    if (u.goal) { gx = u.goal.x; gz = u.goal.z; if (Math.hypot(gx - u.pos.x, gz - u.pos.z) < 140) { u.arrived = true; u.goal = null; u.home.copy(u.pos); } }
    const want = Math.atan2(gx - u.pos.x, gz - u.pos.z);
    u.yaw += clamp(wrapAngle(want - u.yaw), -u.def.turn * dt, u.def.turn * dt);
    u.vel.set(Math.sin(u.yaw) * u.def.speed, 0, Math.cos(u.yaw) * u.def.speed);
    u.pos.addScaledVector(u.vel, dt);
    // Big ships ride over high ground rather than through it.
    if (u.alt0 === undefined) u.alt0 = u.pos.y;
    const sy = Math.sin(u.yaw), cy = Math.cos(u.yaw), L = u.radius * 0.6;
    let gnd = 0;
    for (const d of [-L, 0, L, L * 2.4]) gnd = Math.max(gnd, heightAt(u.pos.x + sy * d, u.pos.z + cy * d));
    u.pos.y += clamp(Math.max(u.alt0, gnd + u.radius * 0.35 + 45) - u.pos.y, -5 * dt, 7 * dt);
    u.roll = Math.sin(u.world.time * 0.25 + u.id) * 0.015;
  },
};
