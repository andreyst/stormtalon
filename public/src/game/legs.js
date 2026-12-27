// Walking machines: two-bone leg IK and a stepping gait that plants feet on the real ground.
import * as THREE from 'three';
import { clamp, smooth } from '../util.js';

const _v = new THREE.Vector3();

// One leg: hip -> knee -> foot nodes as in tools/blender/README.md (bones hang straight down at rest).
export class Leg {
  constructor(hip, knee, foot, dir = 1, sole = 0.55) {
    this.hip = hip; this.knee = knee; this.foot = foot;
    this.l1 = -knee.position.y; this.l2 = -foot.position.y;
    this.dir = dir;            // +1: knee points forward (bird leg); -1: knee points back
    this.sole = sole;          // ankle height above the sole
    hip.rotation.order = 'ZYX';
    this.hx = 0; this.kx = 0; this.roll = 0;
  }

  // Angles that put the ankle at (x, y, z) in the frame of the hip's parent.
  solve(x, y, z) {
    const dx = x - this.hip.position.x, dy = y - this.hip.position.y, dz = z - this.hip.position.z;
    const { l1, l2 } = this;
    this.roll = Math.atan2(dx, -dy);
    const D = Math.hypot(dx, dy);
    const L = clamp(Math.hypot(D, dz), Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.02);
    const alpha = Math.atan2(dz, D);
    const A = Math.acos(clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1));
    const B = Math.acos(clamp((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1));
    this.hx = -(alpha + A * this.dir);
    this.kx = (Math.PI - B) * this.dir;
  }

  // Apply the solved pose, blended toward a fixed pose (hx, kx, fx, roll) by m (0 = IK, 1 = fixed).
  apply(m = 0, pose = null) {
    let hx = this.hx, kx = this.kx, roll = this.roll, fx = -(this.hx + this.kx);
    if (pose && m > 0) {
      hx += (pose.hx - hx) * m; kx += (pose.kx - kx) * m; roll += (pose.roll - roll) * m; fx += (pose.fx - fx) * m;
    }
    this.hip.rotation.z = roll; this.hip.rotation.x = hx;
    this.knee.rotation.x = kx;
    this.foot.rotation.x = fx;
    this.foot.rotation.z = -roll;
  }
}

// Decides when each foot lifts and where it lands. Feet stay planted in the world while the body
// moves over them, which is what makes a walker look heavy.
export class Gait {
  // legs: [{ leg, hx, hz, group }]: home position of the foot under the body, and which legs move together.
  constructor(legs, o = {}) {
    this.legs = legs.map((l) => ({ ...l, pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: -1, air: false }));
    this.stride = o.stride ?? 2.4;
    this.stepTime = o.stepTime ?? 0.32;
    this.lift = o.lift ?? 1.3;
    this.stand = o.stand ?? 5.25;         // height of the body origin above the feet
    this.period = o.period ?? 0.8;        // seconds for a full stride cycle at a walk
    this.swing = o.swing ?? 0.5;          // part of the cycle each foot spends in the air
    this.lead = o.lead ?? 0.5;            // how far ahead a foot lands, as a part of the ground covered while it is down
    this.phase = 0; this.wasRunning = false;
    this.height = 0;                      // smoothed height of the ground under the feet
    this.ready = false;
    this.idle = 0;
    this.bob = 0;
  }

  home(l, bx, bz, yaw, out) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    out.x = bx + l.hx * c + l.hz * s;
    out.z = bz - l.hx * s + l.hz * c;
    return out;
  }

  // Put every foot down under the body (after landing or spawning).
  plant(bx, bz, yaw, ground) {
    for (const l of this.legs) { this.home(l, bx, bz, yaw, l.pos); l.pos.y = ground(l.pos.x, l.pos.z); l.t = -1; l.air = false; }
    this.wasRunning = false;
    this.ready = true;
    this.height = this.legs.reduce((a, l) => a + l.pos.y, 0) / this.legs.length;
  }

  // Advance the gait. Returns the height the body origin should sit at.
  // Moving, the legs run on a clock: each swings forward for part of the cycle and lands ahead of
  // the body by half of what the body will cover while that foot is down, so it never trails far.
  // Standing or shuffling, a foot only moves when it has ended up too far from where it belongs.
  update(dt, bx, bz, yaw, vx, vz, ground, onStep) {
    if (!this.ready) this.plant(bx, bz, yaw, ground);
    const speed = Math.hypot(vx, vz);
    const running = speed > 1.6;
    if (running) {
      const T = clamp(this.period * (1.12 - speed * 0.016), this.period * 0.55, this.period), sw = this.swing;
      if (!this.wasRunning) { this.phase = 0; for (const l of this.legs) l.air = false; }
      this.phase = (this.phase + dt / T) % 1;
      for (const l of this.legs) {
        const ph = (this.phase + l.group * 0.5) % 1;
        if (ph < sw) {
          if (!l.air) { l.air = true; l.from.copy(l.pos); }
          const k = ph / sw, e = smooth(k), ahead = (1 - k) * sw * T + (1 - sw) * T * this.lead;
          this.home(l, bx + vx * ahead, bz + vz * ahead, yaw, l.to);
          l.to.y = ground(l.to.x, l.to.z);
          l.pos.x = l.from.x + (l.to.x - l.from.x) * e;
          l.pos.z = l.from.z + (l.to.z - l.from.z) * e;
          l.pos.y = l.from.y + (l.to.y - l.from.y) * e + Math.sin(k * Math.PI) * this.lift * (0.7 + Math.min(1, speed / 16) * 0.5);
          l.t = k;
        } else {
          if (l.air) { l.air = false; l.pos.copy(l.to); l.pos.y = ground(l.pos.x, l.pos.z); onStep && onStep(l); }
          l.t = -1;
        }
      }
    } else {
      this.idle = speed < 0.4 ? this.idle + dt : 0;
      const time = this.stepTime;
      let anyUp = -1;
      for (const l of this.legs) { if (l.air) { l.air = false; l.t = Math.max(l.t, 0); l.from.copy(l.pos); } if (l.t >= 0) anyUp = l.group; }
      let worst = null, worstD = 0;
      for (const l of this.legs) {
        this.home(l, bx + vx * 0.2, bz + vz * 0.2, yaw, _v);
        if (l.t >= 0) {
          l.t += dt / time;
          const k = Math.min(1, l.t), e = smooth(k);
          l.to.set(_v.x, ground(_v.x, _v.z), _v.z);
          l.pos.x = l.from.x + (l.to.x - l.from.x) * e;
          l.pos.z = l.from.z + (l.to.z - l.from.z) * e;
          l.pos.y = l.from.y + (l.to.y - l.from.y) * e + Math.sin(k * Math.PI) * this.lift * 0.55;
          if (k >= 1) { l.t = -1; l.pos.copy(l.to); onStep && onStep(l); }
        } else {
          const d = Math.hypot(l.pos.x - _v.x, l.pos.z - _v.z);
          const need = d > this.stride * 0.5 || (this.idle > 0.3 && d > 0.4);
          if (need && d > worstD && (anyUp < 0 || anyUp === l.group)) { worst = l; worstD = d; }
        }
      }
      if (worst && anyUp < 0) { worst.from.copy(worst.pos); worst.t = 0; }
    }
    this.wasRunning = running;
    let sum = 0, up = 0;
    for (const l of this.legs) { sum += l.t >= 0 ? Math.min(l.to.y, l.from.y) : l.pos.y; if (l.t >= 0) up++; }
    const target = sum / this.legs.length;
    this.height += (target - this.height) * Math.min(1, dt * 9);
    // The body rises and falls once per footfall.
    const bob = running ? -Math.cos(this.phase * Math.PI * 4) * 0.11 * Math.min(1, speed / 10) : up ? -0.12 : 0;
    this.bob += (bob - this.bob) * Math.min(1, dt * 12);
    return this.height + this.stand + this.bob;
  }

  // Solve every leg for the current foot positions. `body` is the node the hips hang from.
  pose(body, m = 0, jetPose = null) {
    body.updateWorldMatrix(true, false);
    for (const l of this.legs) {
      _v.set(l.pos.x, l.pos.y + l.leg.sole, l.pos.z);
      body.worldToLocal(_v);
      l.leg.solve(_v.x, _v.y, _v.z);
      l.leg.apply(m, jetPose);
    }
  }

  // Legs hanging under the body in the air: tucked a little, swinging with motion.
  dangle(body, tuck = 0.78, swing = 0, m = 0, jetPose = null) {
    for (const l of this.legs) {
      const h = l.leg.hip.position;
      l.leg.solve(h.x + Math.sign(l.hx) * 0.25, h.y - (l.leg.l1 + l.leg.l2) * tuck, h.z + 0.4 + swing);
      l.leg.apply(m, jetPose);
    }
    this.ready = false;
  }
}
