// The Talon: a battle engine that walks, jumps on its jets, and unfolds into a jet.
import * as THREE from 'three';
import { getModel } from '../models/registry.js';
import { TYPES, TEAM } from './units.js';
import { WEAPONS } from './weapons.js';
import { Leg, Gait } from './legs.js';
import { heightAt, rayGround } from '../world/height.js';
import { FOOT } from '../world/anchor-shape.js';
import { clamp, damp, wrapAngle, rand, smooth } from '../util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3();
// In flight the legs lie back along the hull and the feet fold up flat under the shins.
const JET_POSE = { hx: 1.48, kx: 0.1, fx: -1.5, roll: 0 };
const STAND = 5.25;
const ZOOM = [0, 22, 9];                    // field of view, degrees, at each zoom step (0: the normal view)
export const ZOOM_X = [1, 3, 7];
const SKID = 46;                             // metres a second: faster than this over the ground and the feet slide
const MORTAR = { min: 30, max: 900 };       // the mortar's shortest and longest throw, metres
const MAX = { hp: 1000, shield: 320, energy: 100, hammer: 24, bombs: 12, missiles: 16 };

export class Player {
  constructor(world, view, input) {
    this.world = world; this.view = view; this.input = input;
    this.isPlayer = true; this.team = TEAM.ALLY; this.def = TYPES.talon; this.alive = true;
    this.radius = 4.2; this.cy = 0; this.id = 0;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.roll = 0;       // attitude of the hull
    this.aimYaw = 0; this.aimPitch = 0;                // where the pilot is looking
    this.mode = 'walk'; this.m = 0;                    // m: 0 walker .. 1 jet
    this.attY = 0; this.attP = 0; this.camRoll = 0; this.idleP = 0;   // flight attitude (heading, pitch), left-over camera roll, seconds without a pitch input
    this.zoom = 0; this.zk = 0;                        // zoom step, and how far the view has moved into the sight (0..1)
    this.speed = 0; this.throttle = 0.6;
    this.grounded = true; this.isAir = false; this.jumping = false;
    Object.assign(this, MAX);
    this.shieldT = 0; this.hurtT = 0; this.flood = 0;
    this.hits = [];                                    // recent hits and where they came from, for the cockpit display
    this.gunT = 0; this.gunSide = 1; this.heavyT = 0; this.missT = 0; this.rack = 1;
    this.aim = new THREE.Vector3(); this.aimUnit = null; this.lock = null; this.lockT = 0;
    this.leadAt = new THREE.Vector3(); this.leadT = 0;
    this.mortarAt = new THREE.Vector3(); this.mortarT = 2; this.mortarFar = false;
    this.bombAt = new THREE.Vector3(); this.onPad = false; this.kills = 0; this.score = 0;
    this.camPos = new THREE.Vector3(); this.camKick = 0; this.fov = 62;
    this.msg = null;                                   // (text) => void, set by the game for cockpit warnings

    const o = this.obj = getModel('talon');
    o.rotation.order = 'YXZ';
    world.scene.add(o);
    const n = (name) => o.getObjectByName(name);
    this.wings = [n('wing_L'), n('wing_R')];
    this.mark = { mL: n('muzzle_L'), mR: n('muzzle_R'), mC: n('muzzle_C'), rL: n('rack_L'), rR: n('rack_R'), eL: n('engine_L'), eR: n('engine_R'), jL: n('jet_L'), jR: n('jet_R') };
    const legs = ['L', 'R'].map((s, i) => {
      const leg = new Leg(n('hip_' + s), n('knee_' + s), n('foot_' + s), 1, 0.55);
      return { leg, hx: leg.hip.position.x * 1.25, hz: leg.hip.position.z + 0.5, group: i };
    });
    this.gait = new Gait(legs, { stride: 2.6, stepTime: 0.28, lift: 1.3, stand: STAND, period: 0.64, swing: 0.5, lead: 0.72 });
    // What is underfoot: the ground, a deck, or the highest part of the Anchor that is below the machine.
    // Anything whose top is below the middle of the body counts, with room for the ground rising ahead on a
    // steep branch. (A branch that high overhead cannot be confused with it: the body would be touching it.)
    this.surface = (x, z) => world.surfaceAt(x, z, this.pos.y + 2);
    // Where a foot can come down. A leading foot on a slope lands higher than the body stands, so it looks
    // further up; a foot past the edge of a deck or a branch hangs, it does not reach for the ground far below.
    this.gnd = 0;
    this.footing = (x, z) => Math.max(world.surfaceAt(x, z, this.pos.y + 8), this.gnd - 3);
  }

  place(x, z, yaw = 0) {
    this.pos.set(x, this.world.surfaceAt(x, z) + STAND, z);
    this.vel.set(0, 0, 0); this.yaw = this.aimYaw = yaw; this.aimPitch = 0; this.pitch = this.roll = 0;
    this.mode = 'walk'; this.m = 0; this.grounded = true; this.gait.ready = false;
    this.sync();
    this.camPos.copy(this.pos).add(_a.set(-Math.sin(yaw) * 16, 6, -Math.cos(yaw) * 16));
  }

  sync() { this.obj.position.copy(this.pos); this.obj.rotation.set(this.pitch, this.yaw, this.roll); }

  hurt(amount, by) {
    if (!this.alive || this.invulnerable) return;
    // On its feet the Talon is closed up and braced: its armour turns a good part of every hit.
    if (this.mode === 'walk' && by) amount *= 0.6;
    this.shieldT = 4.5; this.hurtT = Math.min(1, this.hurtT + amount / 160);
    const s = Math.min(this.shield, amount);
    this.shield -= s; amount -= s;
    if (amount > 0) {
      this.hp -= amount;
      this.world.fx.shake = Math.min(1.5, this.world.fx.shake + amount / 120);
      if (this.hp <= 0) { this.hp = 0; this.die(); }
    }
    this.lastHitBy = by;
    if (by && by !== this && by.pos) {
      by.hitAt = this.world.time;
      let h = this.hits.find((q) => q.by === by);
      if (!h) { h = { by, x: 0, y: 0, z: 0, t: 0 }; this.hits.push(h); if (this.hits.length > 8) this.hits.shift(); }
      h.x = by.pos.x; h.y = by.pos.y + (by.cy || 0); h.z = by.pos.z; h.t = 2.5;
    }
  }

  die() {
    this.alive = false;
    const p = this.pos, w = this.world;
    w.fx.explode(p.x, p.y, p.z, 14, 'air'); w.audio.boom(p.x, p.y, p.z, 20);
    w.fx.emitter({ follow: p, size: 5, rate: 20, life: 20 });
    this.onDeath && this.onDeath();
  }

  // -1 while the aim has gone over the top in flight (the machine is on its back), else 1.
  get inv() { return this.mode === 'jet' && Math.cos(this.aimPitch) < 0 ? -1 : 1; }
  // The compass direction the view faces.
  get heading() { return this.inv < 0 ? wrapAngle(this.aimYaw + Math.PI) : this.aimYaw; }

  // Put the aim and the machine the right way up without changing where either points: the same
  // direction written as a heading and a pitch within a quarter turn of level. The half roll this
  // leaves over is played out by the model's roll and the camera's.
  upright() {
    if (Math.cos(this.aimPitch) < 0) { this.aimYaw = wrapAngle(this.aimYaw + Math.PI); this.aimPitch = wrapAngle(Math.PI - this.aimPitch); this.camRoll = Math.PI; }
    if (Math.cos(this.attP) < 0) { this.attY = wrapAngle(this.attY + Math.PI); this.attP = wrapAngle(Math.PI - this.attP); }
    if (Math.cos(this.pitch) < 0) { this.yaw = wrapAngle(this.yaw + Math.PI); this.pitch = wrapAngle(Math.PI - this.pitch); this.roll = wrapAngle(this.roll + Math.PI); }
  }

  // Changing shape: sprint does not carry over as afterburner (nor the other way), the zoom is put away,
  // and a walker is always the right way up.
  modeCheck() {
    if (this.mode === this.lastMode) return;
    this.lastMode = this.mode; if (this.input.cancelBoost) this.input.cancelBoost();
    this.zoom = 0;
    if (this.mode === 'walk') { this.upright(); this.aimPitch = clamp(this.aimPitch, -0.75, 1.05); }
    else { this.attY = this.yaw; this.attP = -this.pitch; this.idleP = 0; }
  }

  toggle() {
    const fx = this.world.fx, p = this.pos;
    if (this.mode === 'walk') {
      if (this.energy < 12) { this.msg && this.msg('ENERGY TOO LOW TO FLY'); this.world.audio.ui('deny'); return; }
      this.mode = 'jet';
      const sy = Math.sin(this.aimYaw), cy = Math.cos(this.aimYaw);
      // Kick off the ground and forward.
      const hv = Math.max(62, Math.hypot(this.vel.x, this.vel.z));
      this.vel.set(sy * hv, Math.max(this.vel.y, 0) + (this.grounded ? 20 : 6), cy * hv);
      this.speed = this.vel.length(); this.throttle = 0.6;
      if (this.grounded) fx.dust(p.x, p.y - STAND, p.z, 7, 10);
      this.grounded = false;
    } else {
      this.mode = 'walk';
    }
    this.world.audio.ui('morph');
  }

  update(dt) {
    if (!this.alive) { this.vel.y -= 20 * dt; this.pos.addScaledVector(this.vel, dt); const g = this.surface(this.pos.x, this.pos.z) + 2; if (this.pos.y < g) { this.pos.y = g; this.vel.set(0, 0, 0); } this.roll += dt * 0.6; this.sync(); this.updateCamera(dt); return; }
    const I = this.input, w = this.world;
    this.modeCheck();   // a change since last frame: a crash, a landing, energy spent
    // Zoom: Z or C steps through 1x, 3x and 7x; the mouse wheel steps in and out.
    if (I.hit('KeyZ') || I.hit('KeyC')) this.zoom = (this.zoom + 1) % ZOOM.length;
    if (I.wheel) this.zoom = clamp(this.zoom - Math.sign(I.wheel), 0, ZOOM.length - 1);
    // The view turns more slowly the further in it is zoomed, so the aim stays steady.
    const fine = Math.tan(this.view.camera.fov * Math.PI / 360) / Math.tan(31 * Math.PI / 180);
    const sens = 0.0021 * I.sens * Math.min(1, fine);
    // In flight the nose can be pulled right over the top: the pitch is not stopped at straight up or
    // straight down. On its back, left and right swap so that they still match what the pilot sees.
    this.aimYaw = wrapAngle(this.aimYaw - I.dx * sens * this.inv);
    const dp = I.dy * sens * (I.invert ? -1 : 1);
    this.aimPitch = this.mode === 'jet' ? wrapAngle(this.aimPitch - dp) : clamp(this.aimPitch - dp, -0.75, 1.05);
    if (I.hit('KeyE') || I.hit('Tab')) this.toggle();
    this.modeCheck();
    // The legs come down faster when the ground is close, so a landing is met on its feet.
    const low = this.pos.y - this.surface(this.pos.x, this.pos.z) < STAND + 8;
    this.m = clamp(this.m + (this.mode === 'jet' ? dt / 0.75 : -dt / (low ? 0.35 : 0.75)), 0, 1);

    if (this.mode === 'jet') this.fly(dt); else this.walk(dt);

    for (let i = this.hits.length - 1; i >= 0; i--) if ((this.hits[i].t -= dt) <= 0) this.hits.splice(i, 1);
    // Shield comes back after a quiet spell.
    this.shieldT -= dt; this.hurtT = Math.max(0, this.hurtT - dt * 0.9);
    if (this.shieldT <= 0 && this.shield < MAX.shield) this.shield = Math.min(MAX.shield, this.shield + 55 * dt);
    // Repair and rearm on a friendly pad.
    this.onPad = false;
    if (this.grounded && this.mode === 'walk') for (const p of w.pads) {
      if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < p.r) {
        this.onPad = true;
        this.hp = Math.min(MAX.hp, this.hp + 110 * dt);
        this.padT = (this.padT || 0) + dt;
        if (this.padT > 0.35) { this.padT = 0; for (const k of ['hammer', 'bombs', 'missiles']) if (this[k] < MAX[k]) this[k]++; }
      }
    }
    // Buildings stop a walker; flying into one, or into a ship, costs armour.
    const hitU = w.collide(this.pos, 3.4, this.mode === 'jet' ? 3.4 : FOOT);
    if (hitU && this.mode === 'jet' && hitU === w.anchor && w.hitNy > 0.2) {
      // Came down on the upper side of a part of the Anchor, however steep: that is a landing, not a crash.
      const sink = -this.vel.y;
      if (sink > 48) this.hurt(Math.min((sink - 48) * 4, 220), null);
      this.vel.y = Math.max(this.vel.y, 0); this.mode = 'walk'; w.audio.ui('morph');
    } else if (hitU && this.mode === 'jet') {
      this.hurt(140 + this.speed * 0.6, null); w.fx.spark(this.pos.x, this.pos.y, this.pos.z, 14); w.fx.shake = 1;
      this.vel.multiplyScalar(-0.25); this.vel.y = 12; this.mode = 'walk'; w.audio.ui('morph'); w.audio.hit(this.pos.x, this.pos.y, this.pos.z, true);
    }
    this.isAir = this.mode === 'jet' || this.pos.y - this.surface(this.pos.x, this.pos.z) > STAND + 22;

    this.pose(dt);
    this.updateCamera(dt);
    this.aimSolve();
    this.weapons(dt);
  }

  // ---- Walker ----------------------------------------------------------------------------------

  walk(dt) {
    const I = this.input, w = this.world, fx = w.fx, p = this.pos, v = this.vel;
    const fwd = I.axis('KeyS', 'KeyW', 'ArrowDown', 'ArrowUp'), side = I.axis('KeyD', 'KeyA', 'ArrowRight', 'ArrowLeft');
    this.yaw += clamp(wrapAngle(this.aimYaw - this.yaw), -4.2 * dt, 4.2 * dt);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const ground = this.surface(p.x, p.z);
    const wading = ground < 0.5 && this.grounded;
    let wx = (sy * fwd + cy * side), wz = (cy * fwd - sy * side);
    const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    // On a phone sprint is switched on by a tap; it switches itself off when the machine stops.
    this.idleT = wl > 0.1 ? 0 : (this.idleT || 0) + dt;
    if (this.idleT > 0.4 && I.cancelBoost) I.cancelBoost();
    const sprint = I.down('ShiftLeft') && wl > 0.1;
    this.sprinting = sprint && this.grounded;
    const top = (sprint ? 22 : 12.5) * (wading ? 0.55 : 1) * (fwd < 0 ? 0.7 : 1);
    // Sprinting runs flat out whatever the stick's deflection.
    if (sprint && wl < 1) { wx /= wl; wz /= wl; }
    // Landing at speed, the machine cannot stop dead: it runs the speed off, and the faster it came in the
    // further it runs. `over` is how much faster it is going than its legs can carry it; the grip on the
    // ground eases off smoothly with it. Above SKID the feet cannot keep up at all and it slides, shedding
    // speed quickly in a cloud of dust.
    const hs = Math.hypot(v.x, v.z), over = Math.max(0, hs - top);
    const rate = this.grounded ? 5.5 / (1 + over * 0.22) : 2.4;
    // In the air it can be steered, and it keeps the speed it left the ground with.
    const air = this.grounded ? top : Math.max(top, Math.min(hs, 38));
    if (this.grounded || wl > 0) { v.x = damp(v.x, wx * air, rate, dt); v.z = damp(v.z, wz * air, rate, dt); }
    if (this.grounded && hs > SKID) {
      const k = (SKID + (hs - SKID) * Math.exp(-3 * dt)) / hs; v.x *= k; v.z *= k;
      this.skidT = (this.skidT || 0) + dt;
      if (this.skidT > 0.05) { this.skidT = 0; if (ground < 0.3) fx.splash(p.x, p.z, 3); else fx.dust(p.x - sy * 2, ground, p.z - cy * 2, 2.5 + hs * 0.03, 2); }
    }
    this.runout = this.grounded ? over : 0;

    // Jump jets. A press on the ground is a leap: a hard kick upward and along the way the machine is
    // moving (further at a sprint). Held, the jets keep burning: it climbs, and can be flown through the air.
    const thrust = I.down('Space') && this.energy > 0, press = thrust && !this.wasThrust;
    this.wasThrust = I.down('Space');
    this.jumping = thrust;
    if (press && this.grounded && this.energy > 5) {
      const k = sprint ? 17 : 11;
      this.grounded = false; this.energy -= 5; this.leapT = 0.3;
      v.y = 19; v.x += wx * k; v.z += wz * k;
      fx.dust(p.x, ground, p.z, 8, 12); if (ground < 0.3) fx.splash(p.x, p.z, 5);
      w.audio.leap(); this.camKick += 0.18;
    }
    this.leapT = Math.max(0, (this.leapT || 0) - dt);
    if (thrust && !this.leapT) {
      v.y = Math.min(26, v.y + 66 * dt);
      this.energy = Math.max(0, this.energy - 19 * dt);
    }
    if (!this.grounded) v.y -= 30 * dt;

    // Do not walk up cliffs.
    let nx = p.x + v.x * dt, nz = p.z + v.z * dt;
    if (this.grounded) {
      const ahead = this.surface(p.x + v.x * 0.25, p.z + v.z * 0.25), run = Math.hypot(v.x, v.z) * 0.25;
      if (run > 0.2 && (ahead - ground) / run > 1.25) { v.x *= 0.5; v.z *= 0.5; nx = p.x; nz = p.z; }
    }
    p.x = clamp(nx, -3150, 3150); p.z = clamp(nz, -3150, 3150);
    const g2 = this.gnd = this.surface(p.x, p.z), rest = g2 + STAND;
    if (this.grounded) {
      // The legs run as fast as legs can; anything beyond that is slide.
      const gs = Math.hypot(v.x, v.z), gk = gs > 24 ? 24 / gs : 1;
      const y = this.gait.update(dt, p.x, p.z, this.yaw, v.x * gk, v.z * gk, this.footing, (l) => {
        const wet = l.pos.y < 0.3;
        if (wet) fx.splash(l.pos.x, l.pos.z, 1.6); else fx.dust(l.pos.x, l.pos.y, l.pos.z, 1.5, 2);
        w.audio.step(l.pos.x, l.pos.y, l.pos.z, 1);
        this.camKick += 0.05;
      });
      this.crouch = damp(this.crouch || 0, 0, 4.5, dt);
      p.y = damp(p.y, y - this.crouch, 14, dt); v.y = 0;
      this.energy = Math.min(MAX.energy, this.energy + 9.5 * dt);
    } else {
      p.y += v.y * dt;
      if (p.y <= rest && v.y <= 0) {
        // Landing.
        const hard = -v.y;
        if (hard > 48) this.hurt(Math.min((hard - 48) * 4, 220), null);
        if (hard > 8) { fx.dust(p.x, g2, p.z, 3 + hard * 0.2, 8); w.audio.step(p.x, p.y, p.z, 2 + hard * 0.1); fx.shake = Math.min(1.2, fx.shake + hard * 0.02); if (g2 < 0.3) fx.splash(p.x, p.z, 5); }
        // Coming down hard is a weapon: the shock of the landing hurts whatever it comes down among.
        if (hard > 15) {
          const r = 8 + hard * 0.28;
          w.blast(p.x, g2 + 1.5, p.z, r, 50 + hard * 5.5, this.team, this);
          for (let i = 0; i < 10; i++) { const a = i * 0.628; fx.dust(p.x + Math.sin(a) * r * 0.6, this.surface(p.x + Math.sin(a) * r * 0.6, p.z + Math.cos(a) * r * 0.6), p.z + Math.cos(a) * r * 0.6, 3.5, 2); }
          w.audio.boom(p.x, p.y, p.z, 5 + hard * 0.15); this.stompR = r;
        }
        // It lands crouched, and rises as the legs take the weight.
        p.y = clamp(p.y, rest - 1.9, rest - Math.min(1.1, hard * 0.04)); v.y = 0; this.grounded = true; this.crouch = rest - p.y; this.gait.plant(p.x, p.z, this.yaw, this.footing);
      }
      this.energy = Math.min(MAX.energy, this.energy + (thrust ? 0 : 2.5) * dt);
    }
    if (this.grounded && p.y > rest + 1.6 && !thrust) this.grounded = false;   // walked off a ledge
    if (p.y > 1150) { p.y = 1150; v.y = Math.min(v.y, 0); }

    // Deep water floods the machine.
    if (this.grounded && heightAt(p.x, p.z) < -5.5 && g2 < 1) {
      this.flood += dt;
      if (this.flood > 0.5) { this.flood = 0; this.hurt(45, null); this.msg && this.msg('HULL FLOODING: GET AIRBORNE'); }
    }
    this.speed = Math.hypot(v.x, v.z);
    // Lean into the motion a little; the hull pitches with the aim so the guns can bear.
    const f = v.x * sy + v.z * cy, s = v.x * cy - v.z * sy;
    // Running a landing off, it leans back against the speed.
    this.pitch = damp(this.pitch, -this.aimPitch * 0.55 + clamp(f, -24, 24) * 0.004 - Math.min(0.22, (this.runout || 0) * 0.006) + (this.grounded ? 0 : 0.06), 8, dt);
    this.roll = damp(this.roll, -clamp(s, -24, 24) * 0.006, 6, dt);
  }

  // ---- Jet -------------------------------------------------------------------------------------

  fly(dt) {
    const I = this.input, w = this.world, p = this.pos, v = this.vel;
    // Keyboard can nudge the nose too.
    this.aimYaw = wrapAngle(this.aimYaw + I.axis('KeyD', 'KeyA', 'ArrowRight', 'ArrowLeft') * 0.9 * dt * this.inv);
    const boost = I.down('ShiftLeft') && this.energy > 1, brake = I.down('Space');
    if (I.touch) {
      // On a phone the left thumb flies it: the stick turns and pitches the nose.
      const fine = this.zoom ? 0.45 : 1;
      this.aimYaw = wrapAngle(this.aimYaw - I.stickX * 0.9 * fine * dt * this.inv);
      this.aimPitch = wrapAngle(this.aimPitch - I.stickY * (I.invert ? -1 : 1) * 1.5 * fine * dt);
    } else this.throttle = clamp(this.throttle + I.axis('KeyS', 'KeyW', 'ArrowDown', 'ArrowUp') * 0.7 * dt, 0, 1);
    const want = brake ? 52 : boost ? 225 : 78 + this.throttle * 82;
    let sp = v.length() || 1;
    let dx = v.x / sp, dy = v.y / sp, dz = v.z / sp;
    const cp = Math.cos(this.aimPitch);
    const ax = Math.sin(this.aimYaw) * cp, ay = Math.sin(this.aimPitch), az = Math.cos(this.aimYaw) * cp;
    const ang = Math.acos(clamp(dx * ax + dy * ay + dz * az, -1, 1));
    const turn = (brake ? 2.5 : boost ? 1.25 : 1.9) * (0.35 + 0.65 * this.m);
    const k = ang > 1e-4 ? Math.min(1, (turn * dt) / ang) : 1;
    const oyaw = Math.atan2(dx, dz);
    dx += (ax - dx) * k; dy += (ay - dy) * k; dz += (az - dz) * k;
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    sp = damp(sp, want, boost ? 1.6 : 1.1, dt);
    sp -= dy * 14 * dt;                                   // climbing costs speed, diving gives it
    v.set(dx * sp, dy * sp, dz * sp);
    p.addScaledVector(v, dt);
    p.x = clamp(p.x, -3400, 3400); p.z = clamp(p.z, -3400, 3400);
    if (p.y > 1150) { p.y = 1150; }
    this.speed = sp; this.boosting = boost; this.sprinting = false;
    if (this.energy <= 1 && I.cancelBoost) I.cancelBoost();
    // Attitude. A direction can be written two ways: heading and pitch with the machine upright, or the
    // opposite heading and the pitch carried on past vertical with it on its back. Whichever is nearer
    // to last frame's is the one it is in, so a loop goes over the top inverted instead of snapping upright.
    const Y1 = Math.atan2(dx, dz), P1 = Math.asin(clamp(dy, -1, 1)), Y2 = wrapAngle(Y1 + Math.PI), P2 = wrapAngle(Math.PI - P1);
    const c1 = Math.abs(wrapAngle(Y1 - this.attY)) + Math.abs(wrapAngle(P1 - this.attP)), c2 = Math.abs(wrapAngle(Y2 - this.attY)) + Math.abs(wrapAngle(P2 - this.attP));
    const nyaw = c1 <= c2 ? Y1 : Y2, np = c1 <= c2 ? P1 : P2, level = Math.cos(np);
    const rate = (wrapAngle(nyaw - this.attY) / Math.max(dt, 1e-3)) * level;   // turn rate as the pilot sees it; near vertical a heading means little
    this.attY = nyaw; this.attP = np;
    this.yaw = nyaw;
    this.pitch += wrapAngle(-np - this.pitch) * (1 - Math.exp(-12 * dt));
    this.roll = damp(this.roll, clamp(-rate * 0.95, -1.35, 1.35), 5, dt);
    // Left alone on its back for a moment, it rolls the right way up. So does a machine whose aim and
    // attitude have ended up on different sides (after a snap turn).
    const pulling = Math.abs(I.dy) > 0 || Math.abs(I.stickY || 0) > 0.15;
    this.idleP = pulling ? 0 : this.idleP + dt;
    if ((this.inv < 0 && this.idleP > 0.9) || (ang < 0.35 && Math.abs(level) > 0.5 && Math.abs(Math.cos(this.aimPitch)) > 0.5 && (this.inv < 0) !== (level < 0))) this.upright();
    this.energy = Math.max(0, this.energy - (boost ? 5.5 : 1.35) * dt * (w.drain || 1));
    this.grounded = false;
    if (this.energy <= 0) { this.msg && this.msg('ENERGY SPENT: WALKER MODE'); this.mode = 'walk'; w.audio.ui('morph'); }
    // Touching down turns the Talon back into a walker; hitting hard hurts.
    const g = this.surface(p.x, p.z);
    if (p.y < g + 3.2) {
      // Only a steep, fast arrival hurts, and never more than a fifth of the armour. The speed over the
      // ground is kept: the walker runs it off (see walk()).
      const sink = -v.y, slam = Math.max(0, sink - 48) * 4 + Math.max(0, sp - 190);
      if (slam > 0) this.hurt(Math.min(slam, 220), null);
      p.y = g + 3.3; v.y = Math.max(v.y, 2);
      this.mode = 'walk'; w.audio.ui('morph');
      w.fx.dust(p.x, g, p.z, 6, 10); if (g < 0.3) w.fx.splash(p.x, p.z, 6);
    }
  }

  // ---- Model -----------------------------------------------------------------------------------

  pose(dt) {
    const m = smooth(this.m), fx = this.world.fx, p = this.pos;
    this.sync();
    this.wings.forEach((wg, i) => { if (!wg) return; const s = i ? -1 : 1; wg.rotation.z = s * 1.2 * (1 - m); wg.rotation.y = s * -0.35 * (1 - m); });
    if (this.grounded && this.m < 0.5) this.gait.pose(this.obj, m, JET_POSE);
    else this.gait.dangle(this.obj, 0.8, clamp(-this.vel.y * 0.02, -0.5, 0.6), Math.max(m, 0), JET_POSE);
    this.obj.updateWorldMatrix(true, true);
    // Flames.
    if (this.mode === 'jet' || this.m > 0.3) {
      const hot = this.boosting ? 1 : 0;
      for (const e of [this.mark.eL, this.mark.eR]) {
        if (!e) continue;
        e.getWorldPosition(_a);
        fx.fire.add({ x: _a.x, y: _a.y, z: _a.z, vx: this.vel.x * 0.7, vy: this.vel.y * 0.7, vz: this.vel.z * 0.7, life: 0.07 + hot * 0.07, s0: 1.5 + hot * 1.2, s1: 0.4, r: 1.2 + hot * 2.4, g: 1.9 + hot * 0.6, b: 3.4, a: 0.9, tex: 0 });
      }
    }
    if (this.jumping && this.mode === 'walk') {
      for (const e of [this.mark.jL, this.mark.jR]) {
        if (!e) continue;
        e.getWorldPosition(_a);
        fx.fire.add({ x: _a.x, y: _a.y, z: _a.z, vx: rand(-2, 2), vy: -34, vz: rand(-2, 2), life: 0.16, s0: 1.3, s1: 2.6, r: 2.6, g: 2.2, b: 3.2, a: 0.9, tex: 0 });
        if (Math.random() < 0.5) fx.smoke.add({ x: _a.x, y: _a.y - 1, z: _a.z, vx: rand(-3, 3), vy: -14, vz: rand(-3, 3), life: rand(0.6, 1.2), s0: 1.2, s1: 5, r: 0.8, g: 0.8, b: 0.8, a: 0.25, drag: 2, tex: 1 });
      }
      const g = this.surface(p.x, p.z);
      if (p.y - g < 22 && Math.random() < 0.5) { if (g < 0.3) fx.splash(p.x + rand(-3, 3), p.z + rand(-3, 3), 2); else fx.dust(p.x, g, p.z, 5, 1); }
    }
  }

  // ---- Camera and aiming -------------------------------------------------------------------------

  updateCamera(dt) {
    const cam = this.view.camera, fx = this.world.fx, m = smooth(this.m);
    const cp = Math.cos(this.aimPitch), sy = Math.sin(this.aimYaw), cy = Math.cos(this.aimYaw);
    _f.set(sy * cp, Math.sin(this.aimPitch), cy * cp);
    // Zoomed, the view moves from behind the machine to its gun sight, just ahead of the nose.
    if (!this.alive) this.zoom = 0;
    const z = this.zk = damp(this.zk, this.zoom ? 1 : 0, 12, dt);
    const back = (21 + m * 5 + (this.boosting ? 4 : 0)) * (1 - z) - (6.5 + m * 3) * z, up = (5.6 - m * 1.4) * (1 - z) + 1.2 * z, right = 3.8 * (1 - m) * (1 - z);
    // "Up" for the camera is the machine's own up in flight (so a loop is seen from behind all the way
    // round) and the world's on foot.
    const sp = Math.sin(this.aimPitch), ux = -sy * sp * m, uy = 1 - m + cp * m, uz = -cy * sp * m, ul = Math.hypot(ux, uy, uz) || 1;
    _a.copy(this.pos).addScaledVector(_f, -back);
    _a.x += (ux / ul) * up - cy * right; _a.y += (uy / ul) * up; _a.z += (uz / ul) * up + sy * right;
    const floor = Math.max(this.surface(_a.x, _a.z), 0) + 1.6;
    if (_a.y < floor) _a.y = floor;
    const k = 1 - Math.exp(-dt * (16 + m * 6));
    this.camPos.lerp(_a, this.alive ? k : 0.02);
    cam.position.copy(this.camPos);
    const sh = fx.shake + this.camKick;
    this.camKick = Math.max(0, this.camKick - dt * 0.8);
    if (sh > 0.001 && !this.zoom) { cam.position.x += rand(-1, 1) * sh * 0.5; cam.position.y += rand(-1, 1) * sh * 0.5; cam.position.z += rand(-1, 1) * sh * 0.5; }
    if (this.alive) { _b.copy(cam.position).addScaledVector(_f, 600); } else _b.copy(this.pos);
    if (this.alive) cam.up.set(-sy * sp, cp, -cy * sp); else cam.up.set(0, 1, 0);
    cam.lookAt(_b);
    cam.up.set(0, 1, 0);
    // Rolling upright after a loop: the view follows the machine round rather than jumping.
    this.camRoll = damp(this.camRoll, 0, 5, dt);
    const bank = -Math.sin(this.roll) * 0.22 * m;
    if (m > 0.01 || this.camRoll > 0.002) cam.rotateZ(bank + this.camRoll);
    const fov = this.zoom ? ZOOM[this.zoom] : 62 + m * 6 + clamp((this.speed - 120) / 100, 0, 1) * 14 * m + (this.sprinting && this.mode === 'walk' ? 7 : 0);
    this.fov = damp(this.fov, fov, this.zoom || z > 0.05 ? 11 : 4, dt);
    if (Math.abs(cam.fov - this.fov) > 0.05) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.view.grade.uBoost.value = damp(this.view.grade.uBoost.value, this.boosting && this.mode === 'jet' ? 1 : 0, 4, dt);
    this.view.grade.uHurt.value = Math.max(this.hurtT * 0.5, this.hp < 250 ? 0.35 + Math.sin(this.world.time * 6) * 0.15 : 0);
  }

  // Where the crosshair falls in the world, and what it is on.
  aimSolve() {
    const cam = this.view.camera, w = this.world;
    cam.getWorldDirection(_f);
    const start = this.camPos.distanceTo(this.pos) + 6;
    _a.copy(cam.position).addScaledVector(_f, start);
    const R = 2600;
    _b.copy(_a).addScaledVector(_f, R);
    let t = R; this.aimUnit = null;
    const g = rayGround(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 14);
    if (g) t = Math.hypot(g.x - _a.x, g.y - _a.y, g.z - _a.z);
    const h = w.sweep(_a.x, _a.y, _a.z, _a.x + _f.x * t, _a.y + _f.y * t, _a.z + _f.z * t, this.team, 1.2);
    if (h) { t = Math.hypot(h.x - _a.x, h.y - _a.y, h.z - _a.z); this.aimUnit = h.unit; }
    this.aim.copy(_a).addScaledVector(_f, t);
    this.aimDist = t;
    // The mortar drops its bomb on the ground under the crosshair, or on a ground target there, out to its
    // longest reach; aimed at the sky or beyond that, it falls at full reach along the same line.
    const M = this.mortarAt;
    if (h && !h.unit.isAir) M.set(h.x, h.y, h.z); else if (g) M.set(g.x, g.y, g.z); else M.set(this.pos.x + Math.sin(this.aimYaw) * 1e4, 0, this.pos.z + Math.cos(this.aimYaw) * 1e4);
    let mx = M.x - this.pos.x, mz = M.z - this.pos.z; const md = Math.hypot(mx, mz) || 1, mr = clamp(md, MORTAR.min, MORTAR.max);
    this.mortarFar = md > MORTAR.max; this.mortarSky = !g && !(h && !h.unit.isAir);      // aimed at the sky: the sight is not drawn
    if (mr !== md) { M.x = this.pos.x + mx / md * mr; M.z = this.pos.z + mz / md * mr; M.y = Math.max(heightAt(M.x, M.z), 0); }
    this.mortarT = clamp(1.1 + mr / 150, 1.3, 6.5);
    // Missile lock: the hostile nearest the crosshair, within a cone. Aiming ahead of a moving target
    // (at its lead circle) counts as aiming at it, so the lock holds while you lead it.
    let best = null, bestS = 0.055;
    for (const u of w.units) {
      if (!u.alive || u.team === this.team || u.def.structure) continue;
      _c.set(u.pos.x - cam.position.x, u.pos.y + u.cy - cam.position.y, u.pos.z - cam.position.z);
      const d = _c.length(); if (d > 1900 || d < 30) continue;
      let off = Math.acos(clamp(_c.dot(_f) / d, -1, 1));
      if (off < 0.45 && this.leadPoint(u, _c)) { _c.sub(cam.position); off = Math.min(off, Math.acos(clamp(_c.dot(_f) / _c.length(), -1, 1))); }
      const s = off + (u === this.lock ? -0.02 : 0);
      if (s < bestS) { bestS = s; best = u; }
    }
    if (best !== this.lock) { this.lock = best; this.lockT = 0; }
    // The lead circle: where to put the crosshair so that shots fired now meet the locked target.
    this.leadT = best ? this.leadPoint(best, this.leadAt) : 0;
    // The guns never aim themselves. With nothing under the crosshair they converge at the lead's range.
    if (this.leadT && !this.aimUnit) {
      const r = Math.min(t, this.leadAt.distanceTo(_a));
      this.aim.copy(_a).addScaledVector(_f, r); this.aimDist = r;
    }
  }

  // Where a shot fired now from the guns would meet unit `u`, if `u` holds its course: written to `out`.
  // Returns the shot's flight time, or 0 when the target is out of the guns' reach.
  leadPoint(u, out) {
    const jet = this.mode === 'jet', gun = jet ? WEAPONS.pulse : WEAPONS.autocannon;
    // Shots from the walker carry its own movement with them; shots from the jet do not.
    const vx = u.vel.x - (jet ? 0 : this.vel.x), vy = u.vel.y - (jet ? 0 : this.vel.y), vz = u.vel.z - (jet ? 0 : this.vel.z);
    const px = u.pos.x - this.pos.x, py = u.pos.y + u.cy - this.pos.y, pz = u.pos.z - this.pos.z;
    const a = vx * vx + vy * vy + vz * vz - gun.speed * gun.speed, b = 2 * (px * vx + py * vy + pz * vz), c = px * px + py * py + pz * pz;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a >= 0) return 0;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (!(t > 0) || t > gun.life) return 0;
    out.set(u.pos.x + vx * t, u.pos.y + u.cy + vy * t, u.pos.z + vz * t);
    return t;
  }

  weapons(dt) {
    const I = this.input, w = this.world, fx = w.fx, mk = this.mark, jet = this.mode === 'jet';
    this.gunT -= dt; this.heavyT -= dt; this.missT -= dt;
    if (this.lock) this.lockT += dt;
    if (this.m > 0.15 && this.m < 0.85) return;          // mid-transformation
    // Guns.
    const gun = jet ? WEAPONS.pulse : WEAPONS.autocannon;
    if (I.mouse(0) && this.gunT <= 0) {
      this.gunT = 1 / gun.rate;
      const mz = this.gunSide > 0 ? mk.mL : mk.mR; this.gunSide = -this.gunSide;
      mz.getWorldPosition(_a);
      this.dirTo(_a, this.aim, _b);
      w.shots.fire(gun, this.team, this, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, null, jet ? null : this.vel);
      fx.muzzle(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 0.8);
      w.audio.shot('gun', _a.x, _a.y, _a.z, true);
      this.camKick = Math.min(0.25, this.camKick + 0.02);
    }
    // Heavy weapon: the hammer cannon on foot, bombs in flight.
    if (I.mouse(2) && this.heavyT <= 0) {
      if (!jet && this.hammer > 0) {
        this.hammer--; this.heavyT = 1 / WEAPONS.hammer.rate;
        mk.mC.getWorldPosition(_a);
        // Lob it: the launch velocity that carries the bomb over a high arc onto the marked spot.
        const T = this.mortarT, M = this.mortarAt;
        _b.set((M.x - _a.x) / T, (M.y - _a.y) / T + 0.5 * WEAPONS.hammer.grav * T, (M.z - _a.z) / T);
        w.shots.fire(WEAPONS.hammer, this.team, this, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
        _b.normalize();
        fx.muzzle(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 2.4); fx.flashLight(_a.x, _a.y, _a.z, 500, 40);
        w.audio.shot('cannon', _a.x, _a.y, _a.z, true);
        this.camKick += 0.35; this.vel.x -= _b.x * 5; this.vel.z -= _b.z * 5;
      } else if (jet && this.bombs > 0) {
        this.bombs--; this.heavyT = 1 / WEAPONS.bombs.rate;
        w.shots.fire(WEAPONS.bombs, this.team, this, this.pos.x, this.pos.y - 1.6, this.pos.z, 0, -1, 0, null, this.vel);
        w.audio.shot('drop', this.pos.x, this.pos.y, this.pos.z, true);
      } else if (I.hit('Mouse2')) { w.audio.ui('deny'); this.msg && this.msg(jet ? 'BOMBS EMPTY: REARM ON A PAD' : 'MORTAR EMPTY: REARM ON A PAD'); }
    }
    // Seeker missiles.
    if ((I.hit('KeyF') || I.hit('Mouse1') || (I.down('KeyF') && this.missT <= 0)) && this.missT <= 0) {
      if (this.missiles > 0) {
        this.missiles--; this.missT = 1 / WEAPONS.seeker.rate;
        const r = this.rack > 0 ? mk.rL : mk.rR; this.rack = -this.rack;
        r.getWorldPosition(_a);
        const cp = Math.cos(this.aimPitch + 0.25);
        _b.set(Math.sin(this.aimYaw) * cp, Math.sin(this.aimPitch + 0.25), Math.cos(this.aimYaw) * cp);
        w.shots.fire(WEAPONS.seeker, this.team, this, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, this.lock && this.lockT > 0.35 ? this.lock : null, this.vel);
        w.audio.shot('missile', _a.x, _a.y, _a.z, true);
      } else if (I.hit('KeyF') || I.hit('Mouse1')) { w.audio.ui('deny'); this.msg && this.msg('MISSILES EMPTY: REARM ON A PAD'); }
    }
    // Where a bomb released now would land, and how long it would take: the same sums the bomb itself does.
    if (jet) {
      const B = WEAPONS.bombs, h = 0.04;
      let x = this.pos.x, y = this.pos.y - 1.6, z = this.pos.z, vy = this.vel.y - B.speed, t = 0;
      for (let i = 0; i < 250; i++) { vy -= B.grav * h; x += this.vel.x * h; y += vy * h; z += this.vel.z * h; t += h; if (y < Math.max(heightAt(x, z), 0)) break; }
      this.bombAt.set(x, Math.max(heightAt(x, z), 0), z); this.bombT = t;
    }
  }

  dirTo(from, to, out) {
    out.subVectors(to, from);
    const d = out.length();
    if (d < 12) { const cp = Math.cos(this.aimPitch); out.set(Math.sin(this.aimYaw) * cp, Math.sin(this.aimPitch), Math.cos(this.aimYaw) * cp); return out; }
    return out.multiplyScalar(1 / d);
  }
}
