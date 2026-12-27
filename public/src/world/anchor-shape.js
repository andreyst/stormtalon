// The shape of an Anchor, shared by what is drawn (anchor.js) and what is solid (AnchorSolid):
// a list of tapering tubes (the wound strands of the trunk, the roots, the arms of the crown and
// their branches), in metres from the foot of the Anchor.
import * as THREE from 'three';
import { heightAt } from './height.js';
import { rng } from '../util.js';

// A walker's body is held this far clear of the Anchor, and its footing on the Anchor is worked out for a
// ball of this size, so the two always agree (see AnchorSolid.top).
export const FOOT = 2;

const TAPER = 0.8;   // a tube's radius goes from r0 to r1 as (distance along it) ^ TAPER

export function anchorTubes(def) {
  const R = rng(Math.round(def.x * 3 + def.z * 7 + def.h)), h = def.h, dead = !!def.dead;
  const base = Math.min(heightAt(def.x, def.z), 60) - 25;
  const tubes = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const tube = (pts, r0, r1, seg, radial) => tubes.push({ pts, r0, r1, seg, radial });
  // Trunk: several strands wound round each other.
  const top = dead ? h * 0.62 : h * 0.8, strands = 5;
  for (let s = 0; s < strands; s++) {
    const pts = [], a0 = (s / strands) * 6.283, tw = R.range(1.6, 2.6) * (s % 2 ? 1 : -0.6);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, y = t * top, r = h * (0.085 * Math.pow(1 - t, 2.2) + 0.022) * (i === 0 ? 2.1 : 1), a = a0 + t * tw;
      pts.push(V(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    tube(pts, h * 0.05, h * (dead ? 0.02 : 0.028), 40, 10);
  }
  // Roots running out along the ground.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + R.range(-0.25, 0.25), L = h * R.range(0.2, 0.34);
    tube([V(Math.cos(a) * h * 0.05, h * 0.12, Math.sin(a) * h * 0.05), V(Math.cos(a) * L * 0.4, h * 0.035, Math.sin(a) * L * 0.4), V(Math.cos(a + 0.2) * L * 0.75, h * 0.01, Math.sin(a + 0.2) * L * 0.75), V(Math.cos(a + 0.35) * L, -h * 0.03, Math.sin(a + 0.35) * L)], h * 0.036, h * 0.006, 18, 8);
  }
  // Crown: arms that lift, spread and curl back in.
  const arms = dead ? 4 : 11;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283 + R.range(-0.2, 0.2), out = h * R.range(0.2, 0.36) * (dead ? 0.5 : 1), up = h * R.range(0.12, 0.24) * (dead ? 0.4 : 1), c = Math.cos(a), s = Math.sin(a);
    const curl = R.range(0.3, 0.7);
    tube([V(c * h * 0.02, top * 0.94, s * h * 0.02), V(c * out * 0.45, top + up * 0.35, s * out * 0.45), V(c * out * 0.9, top + up * 0.8, s * out * 0.9), V(Math.cos(a + curl) * out, top + up, Math.sin(a + curl) * out), V(Math.cos(a + curl * 1.8) * out * 0.82, top + up * (dead ? 0.7 : 1.08), Math.sin(a + curl * 1.8) * out * 0.82)], h * 0.024, h * 0.003, 26, 8);
    // Finer branches off each arm.
    if (!dead) for (let k = 0; k < 2; k++) {
      const b = a + R.range(-0.5, 0.5), o2 = out * R.range(0.5, 0.8), u2 = up * R.range(0.5, 0.9);
      tube([V(c * out * 0.45, top + up * 0.35, s * out * 0.45), V(Math.cos(b) * o2, top + u2 + h * 0.03, Math.sin(b) * o2), V(Math.cos(b + 0.4) * o2 * 1.15, top + u2 + h * 0.08, Math.sin(b + 0.4) * o2 * 1.15)], h * 0.011, h * 0.002, 14, 6);
    }
  }
  return { base, tubes };
}

export const tubeRadius = (t, u) => t.r0 + (t.r1 - t.r0) * Math.pow(u, TAPER);

// The Anchor as something solid: every tube as a close row of spheres, in world coordinates.
// Machines are pushed out of it, can stand on top of any part of it, and shots stop at it.
export class AnchorSolid {
  constructor(def) {
    const { base, tubes } = anchorTubes(def), S = [], c = new THREE.Vector3();
    this.x = def.x; this.z = def.z; this.tubes = [];
    const B = this.box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const t of tubes) {
      const curve = new THREE.CatmullRomCurve3(t.pts), len = curve.getLength();
      const b = { a: S.length / 4, b: 0, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
      for (let u = 0; ;) {
        const r = tubeRadius(t, u);
        curve.getPointAt(u, c);
        const x = def.x + c.x, y = base + c.y, z = def.z + c.z;
        S.push(x, y, z, r);
        b.x0 = Math.min(b.x0, x - r); b.x1 = Math.max(b.x1, x + r); b.y0 = Math.min(b.y0, y - r); b.y1 = Math.max(b.y1, y + r); b.z0 = Math.min(b.z0, z - r); b.z1 = Math.max(b.z1, z + r);
        if (u >= 1) break;
        u = Math.min(1, u + Math.max(1.2, r * 0.4) / len);   // close enough together that the row reads as a smooth tube
      }
      b.b = S.length / 4;
      this.tubes.push(b);
      B.x0 = Math.min(B.x0, b.x0); B.x1 = Math.max(B.x1, b.x1); B.y0 = Math.min(B.y0, b.y0); B.y1 = Math.max(B.y1, b.y1); B.z0 = Math.min(B.z0, b.z0); B.z1 = Math.max(B.z1, b.z1);
    }
    this.s = new Float32Array(S);
    // How far the Anchor reaches from its axis at each height, for aircraft steering round it.
    this.bands = new Float32Array(32); this.bandH = (B.y1 - B.y0) / 32;
    for (let i = 0; i < S.length; i += 4) {
      const reach = Math.hypot(S[i] - def.x, S[i + 2] - def.z) + S[i + 3];
      for (let k = Math.max(0, Math.floor((S[i + 1] - S[i + 3] - B.y0) / this.bandH)); k <= Math.min(31, Math.floor((S[i + 1] + S[i + 3] - B.y0) / this.bandH)); k++) this.bands[k] = Math.max(this.bands[k], reach);
    }
    this.ny = 0;
  }

  // The highest point of the Anchor above (x, z) that is no higher than yMax, or -Infinity.
  // With `pad`, it is where the bottom of a ball of that radius would rest instead: the same on the crest
  // of a branch, and reaching a little past its sides, so a machine whose body is kept `pad` clear of the
  // Anchor (see push) always has footing wherever it can come to rest.
  top(x, z, yMax, pad = 0) {
    const B = this.box, s = this.s;
    let best = -Infinity;
    if (x < B.x0 - pad || x > B.x1 + pad || z < B.z0 - pad || z > B.z1 + pad || yMax < B.y0) return best;
    for (const t of this.tubes) {
      if (x < t.x0 - pad || x > t.x1 + pad || z < t.z0 - pad || z > t.z1 + pad || yMax < t.y0) continue;
      for (let i = t.a * 4, e = t.b * 4; i < e; i += 4) {
        const dx = x - s[i], dz = z - s[i + 2], r = s[i + 3] + pad, d2 = r * r - dx * dx - dz * dz;
        if (d2 <= 0) continue;
        const y = s[i + 1] + Math.sqrt(d2) - pad;
        if (y > best && y <= yMax) best = y;
      }
    }
    return best;
  }

  // Push a ball of radius r at p out of the Anchor. Returns true if it was touching; this.ny is then how
  // much the surface it touched faces upward (1 = standing on top of it, 0 = against its side).
  push(p, r) {
    const B = this.box, s = this.s;
    if (p.x < B.x0 - r || p.x > B.x1 + r || p.z < B.z0 - r || p.z > B.z1 + r || p.y < B.y0 - r || p.y > B.y1 + r) return false;
    let hit = false;
    for (const t of this.tubes) {
      if (p.x < t.x0 - r || p.x > t.x1 + r || p.z < t.z0 - r || p.z > t.z1 + r || p.y < t.y0 - r || p.y > t.y1 + r) continue;
      for (let i = t.a * 4, e = t.b * 4; i < e; i += 4) {
        const dx = p.x - s[i], dy = p.y - s[i + 1], dz = p.z - s[i + 2], rr = s[i + 3] + r, dd = dx * dx + dy * dy + dz * dz;
        if (dd >= rr * rr || dd < 1e-4) continue;
        const l = Math.sqrt(dd);
        p.x = s[i] + (dx / l) * rr; p.y = s[i + 1] + (dy / l) * rr; p.z = s[i + 2] + (dz / l) * rr;
        this.ny = dy / l; hit = true;
      }
    }
    return hit;
  }

  // Is this point inside the Anchor? (Shots.)
  inside(x, y, z) {
    const B = this.box, s = this.s;
    if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1 || y < B.y0 || y > B.y1) return false;
    for (const t of this.tubes) {
      if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1 || y < t.y0 || y > t.y1) continue;
      for (let i = t.a * 4, e = t.b * 4; i < e; i += 4) {
        const dx = x - s[i], dy = y - s[i + 1], dz = z - s[i + 2];
        if (dx * dx + dy * dy + dz * dz < s[i + 3] * s[i + 3]) return true;
      }
    }
    return false;
  }

  // How far the Anchor reaches from its axis at height y (0 above and below it).
  reach(y) {
    const k = Math.floor((y - this.box.y0) / this.bandH);
    return k < 0 || k > 31 ? 0 : this.bands[k];
  }
}
