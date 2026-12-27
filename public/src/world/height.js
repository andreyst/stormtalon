// The archipelago: island shapes, flattened building sites, and the sampled heightfield.
// Pure maths (no three.js) so it can be checked from node.
import { clamp, lerp, smoothstep, fbm, ridged, noise2 } from '../util.js';

export const WORLD = 6400;          // metres across; x east, z south, centred on 0
export const HALF = WORLD / 2;
export const GRID = 512;            // cells per side
export const CELL = WORLD / GRID;
export const SEA_FLOOR = -70;

// A region supplies these (see game/worlds.js). Island: rx/rz half-extents, h hill height,
// mtn how mountainous (0..1), seed. Site: levelled ground of radius r for a base or town.
export let ISLANDS = [];
export let SITES = [];
export let SEED = 0;

function islandHeight(isl, x, z, wx, wz) {
  const dx = (wx - isl.x) / isl.rx, dz = (wz - isl.z) / isl.rz;
  const f = 1 - Math.sqrt(dx * dx + dz * dz);
  if (f <= 0) return Math.max(SEA_FLOOR, -2.5 + f * 26 - f * f * 210);
  // Coast: a beach shelf, then rolling hills, then ridged peaks toward the middle.
  // Some shores are beaches, others rise straight out of the sea as cliffs.
  const cn = fbm(x * 0.0017 + isl.seed * 1.7, z * 0.0017, 3, isl.seed + 40);
  const cliff = smoothstep(0.52, 0.64, cn) * (isl.cliff ?? 1);
  const beach = lerp(smoothstep(0, 0.1, f) * 5.5, smoothstep(0, 0.03, f) * (16 + 34 * cn), cliff);
  const hills = fbm(x * 0.0021 + isl.seed, z * 0.0021 - isl.seed, 5, isl.seed);
  // Winding valleys cut between the hills.
  const vn = Math.abs(noise2(x * 0.0011 - isl.seed, z * 0.0011 + isl.seed * 0.5, isl.seed + 77) * 2 - 1);
  const valley = 0.3 + 0.7 * smoothstep(0.0, 0.16, vn);
  const inland = smoothstep(0.06, 0.55, f);
  let h = beach + inland * isl.h * (0.18 + 0.55 * hills) * valley;
  if (isl.mtn > 0) {
    const m = ridged(x * 0.0016 - isl.seed, z * 0.0016 + isl.seed, 4, isl.seed + 5);
    const core = smoothstep(0.3, 0.85, f);
    h += core * isl.mtn * isl.h * 1.9 * m * m * (0.5 + 0.5 * valley);
  }
  // Small bumps so the ground is never dead flat.
  h += (noise2(x * 0.02, z * 0.02, isl.seed + 9) - 0.5) * 2.2 * inland;
  return h - 2.5 + f * 2.5;
}

function rawHeight(x, z) {
  const wx = x + (fbm(x * 0.0011 + 7.1, z * 0.0011 + 1.3, 3, 101) - 0.5) * 520;
  const wz = z + (fbm(x * 0.0011 - 4.2, z * 0.0011 + 9.7, 3, 202) - 0.5) * 520;
  let h = SEA_FLOOR;
  for (let i = 0; i < ISLANDS.length; i++) {
    const v = islandHeight(ISLANDS[i], x, z, wx, wz);
    if (v > h) h = v;
  }
  return h;
}

const N = GRID + 1;
export const heights = new Float32Array(N * N);
export const padWeight = new Float32Array(N * N);   // 0..1, how much a cell is levelled site ground
export const forest = new Float32Array(N * N);      // 0..1, tree cover
export const sunShade = new Uint8Array(N * N);      // 255 = in sun, 0 = in the shadow of a hill

export function buildHeights(def) {
  ISLANDS = def.islands; SITES = def.sites; SEED = def.seed || 0;
  for (const s of SITES) {
    // Level each site a little above its natural ground, never at sea level.
    let sum = 0, n = 0;
    for (let a = 0; a < 12; a++) {
      for (const rr of [0.3, 0.7]) {
        sum += rawHeight(s.x + Math.cos(a * 0.5236) * s.r * rr, s.z + Math.sin(a * 0.5236) * s.r * rr); n++;
      }
    }
    s.y = Math.max(9, Math.round(sum / n));
  }
  for (let j = 0; j < N; j++) {
    const z = -HALF + j * CELL;
    for (let i = 0; i < N; i++) {
      const x = -HALF + i * CELL;
      let h = rawHeight(x, z), pad = 0;
      for (const s of SITES) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < s.r * 1.9) {
          const w = smoothstep(s.r * 1.9, s.r * 1.02, d);
          h = lerp(h, s.y, w);
          // Bases are paved; towns stand on trodden earth.
          if (!s.idle) pad = Math.max(pad, s.kind === 'town' ? smoothstep(s.r * 1.0, s.r * 0.86, d) * 0.2 : Math.max(smoothstep(s.r * 0.7, s.r * 0.58, d), smoothstep(s.r * 1.0, s.r * 0.86, d) * 0.22));
        }
      }
      heights[j * N + i] = h;
      padWeight[j * N + i] = pad;
    }
  }
  // Tree cover: patchy woodland on gentle ground above the beaches, thinning with height.
  const dens = def.forest ?? 1, treeLine = def.treeLine ?? 150;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -HALF + i * CELL, z = -HALF + j * CELL, h = heights[k];
    const slope = normalAt(x, z);
    const n = fbm(x * 0.0026 + 31.7, z * 0.0026 - 12.3, 4, SEED + 300);
    let f = smoothstep(0.4, 0.62, n + dens * 0.14) * smoothstep(5, 11, h) * (1 - smoothstep(treeLine * 0.7, treeLine, h));
    f *= (1 - smoothstep(0.1, 0.24, slope)) * (1 - smoothstep(0.0, 0.25, padWeight[k]));
    for (const s of SITES) { if (s.idle) continue; const d = Math.hypot(x - s.x, z - s.z); if (d < s.r * 1.35) f *= smoothstep(s.r * 1.05, s.r * 1.35, d); }
    forest[k] = f * Math.min(1, dens);
  }
}

// Which ground the hills shade from the sun (soft-edged), baked once per region.
export function bakeSunShade(sx, sy, sz) {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -HALF + i * CELL, z = -HALF + j * CELL, y = Math.max(heights[k], 0) + 1.5;
    let lit = 1, t = 14;
    for (let s = 0; s < 34 && lit > 0; s++) {
      const c = (y + sy * t - heightAt(x + sx * t, z + sz * t)) / (t * 0.09);
      if (c < lit) lit = c;
      t *= 1.14;
    }
    sunShade[k] = lit <= 0 ? 0 : Math.round(Math.min(1, lit) * 255);
  }
}

export function forestAt(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, GRID - 0.001), fz = clamp((z + HALF) / CELL, 0, GRID - 0.001);
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, k = iz * N + ix;
  const a = forest[k], b = forest[k + 1], c = forest[k + N], d = forest[k + N + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

// Bilinear ground height. Outside the map it is open sea.
export function heightAt(x, z) {
  const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
  if (fx < 0 || fz < 0 || fx >= GRID || fz >= GRID) return SEA_FLOOR;
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
  const k = iz * N + ix;
  const a = heights[k], b = heights[k + 1], c = heights[k + N], d = heights[k + N + 1];
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

// Height a walker or tank stands on: the sea surface never counts as ground.
export const groundAt = (x, z) => heightAt(x, z);

export function padAt(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, GRID - 0.001), fz = clamp((z + HALF) / CELL, 0, GRID - 0.001);
  return padWeight[(fz | 0) * N + (fx | 0)];
}

// Ground normal into `out` ({x,y,z}); returns the slope as 1 - normal.y.
export function normalAt(x, z, out) {
  const e = 4;
  const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  let nx = -hx, ny = 2 * e, nz = -hz;
  const l = Math.hypot(nx, ny, nz);
  nx /= l; ny /= l; nz /= l;
  if (out) { out.x = nx; out.y = ny; out.z = nz; }
  return 1 - ny;
}

// First point where the segment a->b goes under the ground or the sea, or null. Coarse march.
export function rayGround(ax, ay, az, bx, by, bz, step = 12) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  const n = Math.max(1, Math.ceil(len / step));
  let px = ax, py = ay, pz = az;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
    const g = Math.max(0, heightAt(x, z));
    if (y < g) {
      // Refine between the last clear point and this one.
      let lo = (i - 1) / n, hi = t;
      for (let k = 0; k < 6; k++) {
        const m = (lo + hi) / 2;
        if (ay + dy * m < Math.max(0, heightAt(ax + dx * m, az + dz * m))) hi = m; else lo = m;
      }
      return { x: ax + dx * hi, y: ay + dy * hi, z: az + dz * hi, t: hi * len, water: heightAt(ax + dx * hi, az + dz * hi) < 0 };
    }
    px = x; py = y; pz = z;
  }
  return null;
}

// True when nothing but air lies between two points (for AI line of sight).
export function clearLine(ax, ay, az, bx, by, bz) {
  const n = 8;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (ay + (by - ay) * t < heightAt(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}
