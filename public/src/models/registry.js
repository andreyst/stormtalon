// Model registry. Each model is loaded from assets/models/<name>.glb when that file exists
// (made in Blender, see tools/blender/README.md); otherwise a stand-in with the same named nodes
// is assembled from primitives, so the game never depends on an asset being finished.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Builder, MAT, PAL, initMaterials } from './build.js';
import { lit } from '../world/lit.js';

const templates = new Map();
const D = Math.PI / 180;

function meshes(b, mat = MAT.hull) {
  const p = b.geometries(), out = [];
  if (p.hull) { const m = new THREE.Mesh(p.hull, mat); m.castShadow = m.receiveShadow = true; out.push(m); }
  if (p.glass) out.push(new THREE.Mesh(p.glass, MAT.glass));
  if (p.glow) out.push(new THREE.Mesh(p.glow, MAT.glow));
  return out;
}
// node(name, x, y, z, fn?, mat?) -> Group named `name`, filled by fn(builder).
function node(name, x = 0, y = 0, z = 0, fn = null, mat) {
  const g = new THREE.Group();
  g.name = name; g.position.set(x, y, z);
  if (fn) { const b = new Builder(); fn(b); for (const m of meshes(b, mat)) g.add(m); }
  return g;
}
const marker = (name, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); o.rotation.set(rx, ry, 0); return o; };

// ---- Stand-ins --------------------------------------------------------------------------------

function talon(c = PAL.player) {
  const hull = node('hull', 0, 0, 0, (b) => {
    b.tbox(2.4, 1.5, 5.8, 0.75, 0.96, 0, 0, 0.1, c.main);
    b.tbox(2.1, 3.3, 1.25, 0.2, 0.4, 0, -0.05, 4.4, c.main, [90 * D, 0, 0]);
    b.layer('glass').sph(1, 0.78, 0.62, 2.0, 0, 0.72, 1.7, c.glass).layer('hull');
    for (const s of [-1, 1]) {
      b.box(0.55, 0.95, 2.0, s * 1.4, 0.05, 0.7, c.dark);
      b.box(0.62, 0.62, 2.5, s * 1.55, -0.45, 1.5, c.mid);
      b.cylz(0.1, 0.1, 1.5, 8, s * 1.42, -0.45, 2.95, c.dark).cylz(0.1, 0.1, 1.5, 8, s * 1.68, -0.45, 2.95, c.dark);
      b.cylx(0.6, 0.6, 0.7, 12, s * 1.5, -0.35, -0.9, c.dark);
      b.cylz(0.5, 0.42, 1.0, 12, s * 0.58, 0, -3.5, c.dark);
      b.plate([[0, 0.9], [0, -0.9], [1.5, -1.4], [1.5, -0.6]], 0.14, s * 0.55, 0.85, -2.3, c.main, [0, 0, s > 0 ? 62 * D : 118 * D]);
      b.box(0.08, 0.5, 2.6, s * 1.22, 0.2, 0.3, c.accent);
      b.layer('glow').cylz(0.36, 0.36, 0.1, 12, s * 0.58, 0, -4.02, c.glow).layer('hull');
    }
    b.tbox(0.6, 0.5, 3.8, 0.6, 0.9, 0, 0.95, -1.0, c.mid);
    b.box(2.1, 1.3, 1.5, 0, 0, -2.9, c.dark);
    b.cylz(0.2, 0.24, 3.6, 10, 0, -0.9, 1.7, c.dark);
    b.box(0.5, 0.45, 1.6, 0, -0.85, 0.2, c.mid);
  });
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    hull.add(node('wing_' + side, s * 1.15, 0.35, -0.3, (b) => {
      const pts = s > 0 ? [[0, 1.3], [0, -1.9], [5.6, -2.3], [5.6, -1.2]] : [[0, -1.9], [0, 1.3], [-5.6, -1.2], [-5.6, -2.3]];
      b.plate(pts, 0.2, 0, 0, 0, c.main);
      b.box(2.6, 0.07, 0.5, s * 2.9, 0.12, -0.6, c.accent, [0, s * 13 * D, 0]);
      b.cylz(0.16, 0.12, 1.9, 8, s * 5.6, 0, -1.7, c.mid);
      for (const x of [1.6, 3.0]) { b.box(0.14, 0.2, 1.7, s * x, -0.2, -0.7, c.dark); b.cylz(0.12, 0.12, 1.6, 8, s * x, -0.42, -0.6, c.main); }
      b.layer('glow').sph(0.1, 1, 1, 1, s * 5.62, 0, -0.75, s > 0 ? [3, 0.2, 0.1] : [0.2, 3, 0.4]);
    }));
    const hip = node('hip_' + side, s * 1.75, -0.35, -0.9, (b) => {
      b.tbox(0.85, 3.2, 1.15, 0.8, 0.8, 0, -1.6, 0, c.main, [180 * D, 0, 0]);
      b.box(0.9, 1.5, 0.3, 0, -1.3, 0.6, c.accent);
      b.cyl(0.12, 0.12, 2.2, 8, 0, -1.7, -0.62, c.mid);
      b.cylx(0.52, 0.52, 1.0, 12, 0, -3.2, 0, c.dark);
    });
    const knee = node('knee_' + side, 0, -3.2, 0, (b) => {
      b.tbox(0.62, 3.4, 0.82, 0.75, 0.75, 0, -1.7, 0, c.mid, [180 * D, 0, 0]);
      b.box(0.66, 1.6, 0.26, 0, -1.2, 0.45, c.main);
      b.cyl(0.4, 0.34, 1.2, 12, 0, -2.4, -0.62, c.dark);
      b.layer('glow').cyl(0.27, 0.27, 0.06, 12, 0, -3.02, -0.62, c.glow);
    });
    knee.add(marker('jet_' + side, 0, -3.05, -0.62, 90 * D, 0));
    knee.add(node('foot_' + side, 0, -3.4, 0, (b) => {
      b.sph(0.38, 1, 1, 1, 0, 0, 0, c.dark);
      b.box(0.9, 0.34, 1.3, 0, -0.38, 0.3, c.mid);
      for (const t of [-0.3, 0.3]) b.tbox(0.34, 0.3, 1.3, 0.6, 0.7, t, -0.4, 1.3, c.dark);
      b.tbox(0.3, 0.3, 0.8, 0.6, 0.7, 0, -0.4, -0.7, c.dark);
    }));
    hip.add(knee); hull.add(hip);
    hull.add(marker('muzzle_' + side, s * 1.55, -0.45, 3.7), marker('rack_' + side, s * 0.9, 1.0, -1.2, -50 * D), marker('engine_' + side, s * 0.58, 0, -4.1, 0, 180 * D));
  }
  hull.add(marker('muzzle_C', 0, -0.9, 3.55));
  return hull;
}

function tank(c) {
  const body = node('body', 0, 0, 0, (b) => {
    b.tbox(3.2, 1.0, 6.9, 0.86, 0.9, 0, 1.15, 0, c.main);
    b.tbox(3.1, 0.7, 1.4, 1, 0.2, 0, 1.0, 3.3, c.main, null, 0, -0.6);
    for (const s of [-1, 1]) {
      b.box(0.75, 1.0, 7.3, s * 1.55, 0.55, 0, c.dark);
      for (let i = 0; i < 6; i++) b.cylx(0.42, 0.42, 0.8, 10, s * 1.56, 0.45, -3 + i * 1.2, c.mid);
      b.box(0.9, 0.1, 7.4, s * 1.55, 1.1, 0, c.main);
      b.layer('glow').box(0.3, 0.14, 0.05, s * 1.1, 1.2, 3.47, [3, 2.6, 1.6]).layer('hull');
    }
    b.box(2.4, 0.2, 1.9, 0, 1.72, -2.3, c.dark);
    b.box(0.5, 0.06, 3.0, 1.0, 1.67, 1.0, c.accent);
  });
  const turret = node('turret', 0, 1.7, -0.2, (b) => {
    b.tbox(2.3, 0.9, 3.0, 0.78, 0.8, 0, 0.45, 0, c.main);
    b.cyl(0.4, 0.45, 0.35, 10, -0.55, 1.0, -0.5, c.dark);
    b.cyl(0.02, 0.02, 2.2, 4, 0.8, 1.9, -1.1, c.dark);
    b.box(1.2, 0.5, 0.7, 0, 0.45, 1.6, c.dark);
  });
  const barrel = node('barrel', 0, 0.45, 1.5, (b) => {
    b.cylz(0.13, 0.17, 4.0, 10, 0, 0, 2.0, c.dark);
    b.cylz(0.22, 0.22, 0.5, 10, 0, 0, 3.9, c.mid);
  });
  barrel.add(marker('muzzle', 0, 0, 4.2));
  turret.add(barrel); body.add(turret);
  return body;
}

function emplacement(c, kind) {
  const base = node('base', 0, 0, 0, (b) => {
    const r = kind === 'bastion' ? 4 : 3;
    b.cyl(r * 0.85, r, kind === 'bastion' ? 2.8 : 1.3, 10, 0, kind === 'bastion' ? 1.4 : 0.65, 0, 0x6f6e6a);
    b.cyl(r * 0.5, r * 0.6, 0.5, 10, 0, kind === 'bastion' ? 3.0 : 1.5, 0, c.dark);
  }, MAT.build);
  const ty = kind === 'bastion' ? 3.2 : 1.7;
  const turret = node('turret', 0, ty, 0, (b) => {
    if (kind === 'bastion') { b.dome(2.6, 1, 0.75, 1.15, 0, 0, 0, c.main, 12, 5); b.box(2.2, 1.2, 1.2, 0, 0.9, 2.2, c.dark); }
    else if (kind === 'sam') { b.box(1.6, 1.0, 1.8, 0, 0.5, 0, c.main); b.cyl(0.5, 0.5, 0.3, 10, 0, 1.15, -0.4, c.dark); }
    else { b.box(1.7, 1.5, 2.0, 0, 0.75, 0, c.main); b.box(0.5, 0.9, 1.1, 1.1, 0.9, 0.2, c.dark).box(0.5, 0.9, 1.1, -1.1, 0.9, 0.2, c.dark); b.dome(0.5, 1, 1, 1, 0, 1.5, -0.4, c.mid); }
  });
  const by = kind === 'bastion' ? 0.95 : kind === 'sam' ? 1.2 : 0.95, bz = kind === 'bastion' ? 2.2 : 0.3;
  const barrel = node('barrel', 0, by, bz, (b) => {
    if (kind === 'bastion') for (const s of [-1, 1]) { b.cylz(0.22, 0.3, 6, 10, s * 0.6, 0, 3, c.dark); b.cylz(0.36, 0.36, 0.7, 10, s * 0.6, 0, 5.8, c.mid); }
    else if (kind === 'sam') { b.box(2.4, 1.3, 3.6, 0, 0.3, 0.6, c.main); for (const x of [-0.6, 0.6]) for (const y of [0, 0.6]) { b.cylz(0.24, 0.24, 3.7, 8, x, y, 0.6, c.dark); b.cone(0.2, 0.5, 8, x, y, 2.5, c.accent, [90 * D, 0, 0]); } }
    else for (const s of [-1, 1]) for (const y of [-0.2, 0.2]) b.cylz(0.07, 0.09, 3.4, 6, s * 1.1, y, 2.0, c.dark);
  });
  barrel.add(marker('muzzle', 0, kind === 'sam' ? 0.3 : 0, kind === 'bastion' ? 6.2 : kind === 'sam' ? 2.6 : 3.8));
  turret.add(barrel); base.add(turret);
  return base;
}

function strider(c) {
  const body = node('body', 0, 0, 0, (b) => {
    b.tbox(5.2, 2.4, 8.6, 0.8, 0.86, 0, 0, 0, c.main);
    b.tbox(4.6, 1.2, 2.2, 0.9, 0.3, 0, -0.3, 4.9, c.dark, null, 0, -0.8);
    b.box(4.0, 1.0, 2.0, 0, 0.2, -4.6, c.dark);
    for (const s of [-1, 1]) {
      b.box(1.0, 1.4, 2.6, s * 3.0, 0.6, 0, c.mid);
      for (const z of [-3, 3]) b.cylx(0.8, 0.8, 1.3, 12, s * 3.0, -0.6, z, c.dark);
      b.layer('glow').box(0.5, 0.2, 0.06, s * 1.4, -0.2, 5.95, c.glow).layer('hull');
    }
    b.box(1.6, 0.12, 4, 0, 1.22, 0.5, c.accent);
  });
  const turret = node('turret', 0, 1.3, 0.4, (b) => { b.tbox(3.0, 1.3, 3.4, 0.75, 0.8, 0, 0.65, 0, c.main); b.box(2.2, 0.8, 0.8, 0, 0.6, 1.9, c.dark); });
  const barrel = node('barrel', 0, 0.65, 1.8, (b) => { for (const s of [-1, 1]) { b.cylz(0.2, 0.26, 5, 10, s * 0.7, 0, 2.5, c.dark); b.cylz(0.32, 0.32, 0.6, 10, s * 0.7, 0, 4.9, c.mid); } });
  barrel.add(marker('muzzle', 0, 0, 5.3));
  turret.add(barrel); body.add(turret);
  for (const [n, x, z] of [['FL', 3.2, 3], ['FR', -3.2, 3], ['RL', 3.2, -3], ['RR', -3.2, -3]]) {
    const hip = node('hip_' + n, x, -0.6, z, (b) => { b.box(0.9, 4.2, 1.1, 0, -2.1, 0, c.main); b.cylx(0.6, 0.6, 1.1, 10, 0, -4.2, 0, c.dark); });
    const knee = node('knee_' + n, 0, -4.2, 0, (b) => { b.tbox(0.7, 4.6, 0.9, 0.7, 0.7, 0, -2.3, 0, c.mid, [180 * D, 0, 0]); b.box(0.74, 2, 0.3, 0, -1.6, 0.5, c.accent); });
    knee.add(node('foot_' + n, 0, -4.6, 0, (b) => { b.cyl(0.9, 1.2, 0.4, 10, 0, -0.2, 0, c.dark); }));
    hip.add(knee); body.add(hip);
  }
  return body;
}

function fighter(c, ally) {
  const g = node('body', 0, 0, 0, (b) => {
    b.tbox(1.5, 1.1, 8, 0.7, 0.95, 0, 0, -0.5, c.main);
    b.tbox(1.3, 3, 0.9, 0.15, 0.3, 0, 0, 4.9, c.main, [90 * D, 0, 0]);
    b.layer('glass').sph(0.6, 0.8, 0.7, 2.2, 0, 0.55, 1.6, c.glass).layer('hull');
    for (const s of [-1, 1]) {
      const w = ally ? [[0, 0.5], [0, -2.2], [4.4, 0.2], [4.4, 1.0]] : [[0, 1.6], [0, -3.2], [4.5, -3.4], [4.5, -2.4]];
      b.plate(s > 0 ? w : w.map(([x, z]) => [-x, z]).reverse(), 0.16, s * 0.6, -0.05, -0.6, c.main);
      b.plate([[0, 0.8], [0, -0.8], [1.6, -1.2], [1.6, -0.5]], 0.1, s * 0.5, 0.5, -3.6, c.accent, [0, 0, s > 0 ? 70 * D : 110 * D]);
      b.cylz(0.07, 0.07, 1.6, 6, s * 1.0, -0.2, 2.2, c.dark);
    }
    b.cylz(0.55, 0.45, 1.2, 12, 0, 0, -4.9, c.dark);
    b.layer('glow').cylz(0.4, 0.4, 0.08, 12, 0, 0, -5.5, c.glow);
  });
  g.add(marker('muzzle', 0, -0.2, 3.4), marker('engine', 0, 0, -5.6, 0, 180 * D));
  return g;
}

function gunship(c) {
  const body = node('body', 0, 0, 0, (b) => {
    b.tbox(2.4, 2.0, 7, 0.7, 0.9, 0, 0, 1, c.main);
    b.layer('glass').sph(1, 1.0, 0.8, 1.6, 0, 0.3, 3.8, c.glass).layer('hull');
    b.tbox(1.0, 0.9, 6, 0.5, 0.7, 0, 0.3, -4.8, c.main);
    b.plate([[0, 0.9], [0, -0.9], [2, -1.3], [2, -0.3]], 0.12, 0, 0.6, -7, c.accent, [0, 0, 90 * D]);
    for (const s of [-1, 1]) { b.box(2.6, 0.3, 1.6, s * 2.4, 0.5, 0.6, c.mid); b.box(0.7, 0.7, 2.2, s * 1.9, -0.5, 1.2, c.dark); }
    b.cylz(0.12, 0.12, 1.8, 6, 0, -1.0, 4.6, c.dark);
  });
  for (const s of [1, -1]) {
    const r = node('rotor_' + (s > 0 ? 'L' : 'R'), s * 4.2, 0.7, 0.6, (b) => {
      b.torus(1.7, 0.22, 0, 0, 0, c.dark, [90 * D, 0, 0], 18);
      for (let i = 0; i < 4; i++) b.box(3.2, 0.05, 0.3, 0, 0, 0, c.mid, [0, i * 45 * D, 0]);
      b.cyl(0.3, 0.3, 0.5, 8, 0, 0, 0, c.dark);
    });
    body.add(r);
  }
  body.add(marker('muzzle', 0, -1.0, 5.6));
  return body;
}

function bomber(c) {
  const g = node('body', 0, 0, 0, (b) => {
    b.tbox(4, 2.2, 12, 0.6, 0.85, 0, 0, 0, c.main);
    for (const s of [-1, 1]) {
      const w = [[0, 4.5], [0, -4.5], [12, -5.5], [12, -2.5]];
      b.plate(s > 0 ? w : w.map(([x, z]) => [-x, z]).reverse(), 0.5, s * 1.6, 0, 0, c.main);
      for (const x of [3.2, 6.4]) { b.cylz(0.7, 0.6, 3.4, 10, s * x, -0.5, -2.6, c.dark); b.layer('glow').cylz(0.45, 0.45, 0.08, 10, s * x, -0.5, -4.33, c.glow).layer('hull'); }
      b.box(8, 0.1, 0.6, s * 7, 0.3, -1.6, c.accent, [0, s * 9 * D, 0]);
    }
    b.layer('glass').sph(1.2, 1, 0.6, 1.6, 0, 0.9, 4, c.glass);
  });
  g.add(marker('bay', 0, -1.4, 0));
  return g;
}

function airship(c, len, enemy) {
  const g = node('body', 0, 0, 0, (b) => {
    const r = len * 0.118;
    b.sph(1, r, r, len / 2, 0, 0, 0, c.main, 20, 14);
    for (let i = -2; i <= 2; i++) b.torus(r * Math.sqrt(1 - (i * 0.19) ** 2) * 1.01, 0.5, 0, 0, i * len * 0.19 * 0.5, c.dark, null, 24);
    b.tbox(r * 0.7, r * 0.42, len * 0.3, 0.8, 0.9, 0, -r * 1.05, len * 0.05, c.dark, [180 * D, 0, 0]);
    for (const a of [45, 135, 225, 315]) b.plate([[0, len * 0.09], [0, -len * 0.09], [r * 0.9, -len * 0.12], [r * 0.9, -len * 0.02]], 0.8, Math.cos(a * D) * r * 0.5, Math.sin(a * D) * r * 0.5, -len * 0.4, c.accent, [0, 0, a * D]);
    for (const s of [-1, 1]) for (const z of [-0.18, 0.12]) {
      b.cylz(r * 0.16, r * 0.14, len * 0.08, 10, s * r * 1.05, -r * 0.35, len * z, c.dark);
      b.layer('glow').cylz(r * 0.1, r * 0.1, 0.2, 10, s * r * 1.05, -r * 0.35, len * z - len * 0.041, c.glow).layer('hull');
    }
    if (enemy) for (const [x, y, z] of [[0, r * 0.98, len * 0.2], [0, r * 0.98, -len * 0.2], [r * 0.7, -r * 0.7, len * 0.25], [-r * 0.7, -r * 0.7, len * 0.25]]) b.dome(3, 1, 0.8, 1, x, y, z, c.dark);
  }, MAT.big);
  if (enemy) { const r = len * 0.118; [[0, r, len * 0.2], [0, r, -len * 0.2], [r * 0.7, -r * 0.7, len * 0.25], [-r * 0.7, -r * 0.7, len * 0.25]].forEach(([x, y, z], i) => g.add(marker('muzzle_' + (i + 1), x * 1.15, y * 1.15, z))); }
  return g;
}

function dreadnought(c) {
  const hull = node('hull', 0, 0, 0, (b) => {
    b.tbox(54, 26, 250, 0.6, 0.9, 0, 0, 0, c.main);
    b.tbox(48, 24, 60, 0.3, 0.2, 0, 0, 150, c.main, [90 * D, 0, 0]);
    b.tbox(30, 22, 34, 0.6, 0.7, 0, 24, -40, c.dark);
    b.box(10, 16, 10, 0, 42, -44, c.mid);
    for (const s of [-1, 1]) {
      b.tbox(26, 14, 190, 0.7, 0.9, s * 40, -4, -10, c.mid);
      b.box(100, 3, 40, 0, 2, -70, c.dark);
      b.box(1.2, 4, 150, s * 27.2, 6, 0, c.accent);
      for (let i = 0; i < 8; i++) b.layer('glow').box(0.3, 1.2, 4, s * 27.4, 2, -80 + i * 22, c.glow).layer('hull');
    }
  }, MAT.big);
  [[-40, -8, -112], [40, -8, -112], [-16, 4, -130], [16, 4, -130]].forEach(([x, y, z], i) => {
    hull.add(node('engine_' + (i + 1), x, y, z, (b) => { b.cylz(9, 7.5, 24, 14, 0, 0, 0, c.dark); b.layer('glow').cylz(6.5, 6.5, 0.4, 14, 0, 0, -12.2, c.glow); }, MAT.big));
  });
  hull.add(node('core', 0, -20, 20, (b) => { b.cyl(9, 12, 12, 14, 0, 0, 0, c.dark); b.layer('glow').sph(8, 1, 0.9, 1, 0, -7, 0, c.glow, 16, 10); }, MAT.big));
  [[0, 13.2, 90], [0, 13.2, 40], [-14, 13.2, -5], [14, 13.2, -5], [-40, 3.2, 50], [40, 3.2, 50], [-40, 3.2, -60], [40, 3.2, -60]].forEach(([x, y, z], i) => hull.add(marker('turret_' + (i + 1), x, y, z)));
  return hull;
}

function carrier(c) {
  const hull = node('hull', 0, 0, 0, (b) => {
    const deck = [[-21, -110], [21, -110], [21, 70], [12, 108], [0, 116], [-12, 108], [-21, 70]].reverse();
    b.plate(deck, 1.2, 0, 13.4, 0, 0x3a3f45);
    b.tbox(34, 20, 200, 1.18, 1.06, 0, 3, -5, c.main);
    b.tbox(30, 20, 30, 1.2, 0.2, 0, 3, 100, c.main, null, 0, 10);
    b.box(8, 16, 34, -15, 22, -30, c.main).box(6, 8, 14, -15, 34, -30, c.mid).cyl(0.3, 0.3, 14, 6, -15, 44, -34, c.dark);
    b.box(1.2, 0.1, 150, 6, 14.06, -10, 0xd8d8d0).box(0.6, 0.1, 150, -6, 14.06, -10, 0xe8c020);
    b.cyl(11, 11, 0.12, 24, 4, 14.06, 60, 0x55595e).torus(9, 0.4, 4, 14.1, 60, 0xe8c020, [90 * D, 0, 0], 24);
    b.box(40, 2, 1, 0, 1, -105, c.accent);
    b.layer('glow'); for (let i = 0; i < 12; i++) { b.box(0.4, 0.2, 0.4, 20, 14.2, -100 + i * 15, [0.4, 2.2, 3]); b.box(0.4, 0.2, 0.4, -20, 14.2, -100 + i * 15, [0.4, 2.2, 3]); }
  }, MAT.big);
  hull.add(node('radar', -15, 39, -26, (b) => { b.box(7, 2.6, 0.5, 0, 1.6, 0, c.dark); b.cyl(0.4, 0.4, 1.4, 6, 0, 0.4, 0, c.mid); }));
  hull.add(marker('pad', 4, 14.1, 60), marker('spawn', 4, 14.1, 20));
  [[17, 14, 95], [-17, 14, 95], [17, 14, -95], [-17, 14, -95]].forEach(([x, y, z], i) => hull.add(marker('flak_' + (i + 1), x, y, z)));
  return hull;
}

const CONC = 0x77766f, CONC_D = 0x55544f;
const building = {
  hq: (c) => node('body', 0, 0, 0, (b) => {
    b.tbox(40, 9, 40, 0.86, 0.86, 0, 4.5, 0, CONC).tbox(26, 7, 26, 0.85, 0.85, 0, 12.5, 0, CONC_D).box(9, 10, 9, 6, 21, -6, CONC);
    b.box(11, 2.2, 11, 6, 25, -6, c.dark).cyl(0.25, 0.25, 12, 6, -8, 22, 8, c.dark).box(8, 5, 0.6, 0, 3, 20.1, c.dark).box(16, 0.8, 0.5, 0, 8.4, 20.2, c.accent);
    b.layer('glow'); for (let i = -2; i <= 2; i++) b.box(3, 0.8, 0.2, i * 4.6, 13.5, 11.2, [2.6, 1.9, 0.9]); b.box(9.2, 0.7, 0.2, 6, 25.2, -0.4, [2.6, 1.9, 0.9]);
  }, MAT.build),
  generator: (c) => node('body', 0, 0, 0, (b) => {
    b.box(18, 3, 18, 0, 1.5, 0, CONC).cyl(6, 7, 11, 16, 0, 8.5, 0, c.main).dome(6, 1, 0.5, 1, 0, 14, 0, c.dark);
    for (let i = 0; i < 8; i++) b.box(0.5, 9, 3.2, Math.cos(i * 45 * D) * 7.6, 8, Math.sin(i * 45 * D) * 7.6, c.dark, [0, -i * 45 * D, 0]);
    b.cylx(0.7, 0.7, 10, 8, 7, 2.6, 6, c.mid);
    b.layer('glow').torus(6.7, 0.35, 0, 7, 0, c.glow, [90 * D, 0, 0], 24).torus(6.4, 0.3, 0, 11, 0, c.glow, [90 * D, 0, 0], 24);
  }, MAT.build),
  radar: (c) => {
    const g = node('base', 0, 0, 0, (b) => { b.box(14, 2.4, 14, 0, 1.2, 0, CONC).tbox(6, 13, 6, 0.6, 0.6, 0, 8.9, 0, c.main).box(4.2, 1.2, 4.2, 0, 15.6, 0, c.dark); }, MAT.build);
    g.add(node('dish', 0, 16.2, 0, (b) => { b.cyl(0.6, 0.6, 2, 8, 0, 1, 0, c.dark); b.add(new THREE.SphereGeometry(6.5, 16, 6, 0, Math.PI * 2, 0, 0.75), c.main, 0, 5.4, -3.2, [100 * D, 0, 0], [1, 0.45, 1]); b.cylz(0.15, 0.15, 5, 6, 0, 5.4, 1, c.dark); }));
    return g;
  },
  factory: (c) => {
    const g = node('body', 0, 0, 0, (b) => {
      b.box(46, 11, 30, 0, 5.5, 0, CONC);
      for (let i = 0; i < 5; i++) b.tbox(9.2, 4, 30, 0.02, 1, -18.4 + i * 9.2, 13, 0, c.dark, null, -4.5, 0);
      b.box(12, 8, 0.6, -6, 4, 15.1, c.dark).box(13, 0.8, 0.7, -6, 8.4, 15.2, c.accent);
      for (const x of [12, 18]) { b.cyl(1.3, 1.7, 17, 10, x, 8.5, -8, CONC_D); b.torus(1.5, 0.2, x, 15.5, -8, c.accent, [90 * D, 0, 0], 12); }
      b.cylx(0.8, 0.8, 20, 8, 8, 12.4, 12, c.mid);
      b.layer('glow'); for (let i = 0; i < 6; i++) b.box(2.4, 0.9, 0.2, 4 + i * 3.4, 6, 15.1, [2.4, 1.7, 0.8]);
    }, MAT.build);
    g.add(marker('door', -6, 0, 20), marker('smoke_1', 12, 17.4, -8), marker('smoke_2', 18, 17.4, -8));
    return g;
  },
  hangar: (c) => {
    const g = node('body', 0, 0, 0, (b) => {
      b.add(new THREE.CylinderGeometry(17, 17, 40, 20, 1, false, 0, Math.PI), c.main, 0, 0, 0, [0, 0, 90 * D], [0.94, 1, 1]);
      b.box(40, 1, 34, 0, 0.5, 0, CONC_D).box(34, 14, 0.5, 0, 7, -19.6, c.dark).box(36, 1.2, 1, 0, 16.4, 20, c.accent);
    }, MAT.build);
    g.rotation.y = 0;
    g.add(marker('door', 0, 0, 26));
    return g;
  },
  fueltank: (c) => node('body', 0, 0, 0, (b) => {
    b.cyl(6, 6, 10, 20, 0, 5, 0, 0xc9c7bd).dome(6, 1, 0.33, 1, 0, 10, 0, 0xb9b7ad, 20, 4).torus(6.05, 0.3, 0, 7.5, 0, c.accent, [90 * D, 0, 0], 24);
    b.box(1, 10, 0.2, 6.2, 5, 0, c.dark).cylx(0.4, 0.4, 5, 8, -7.5, 1, 2, c.mid).box(14, 0.6, 14, 0, 0.3, 0, CONC_D);
  }, MAT.build),
  tower: (c) => node('body', 0, 0, 0, (b) => {
    for (const [x, z] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) b.cyl(0.14, 0.2, 38, 5, x * 0.55, 19, z * 0.55, c.dark, [x * -0.03, 0, z * 0.03]);
    for (let y = 4; y < 38; y += 5) b.box(2.4 - y * 0.03, 0.14, 2.4 - y * 0.03, 0, y, 0, c.mid);
    b.box(5, 3, 4, 3, 1.5, 3, CONC).cyl(0.06, 0.06, 4, 4, 0, 40, 0, c.dark);
    b.layer('glow').sph(0.35, 1, 1, 1, 0, 38.4, 0, [4, 0.3, 0.2]);
  }, MAT.build),
  depot: (c) => node('body', 0, 0, 0, (b) => { b.tbox(16, 6, 12, 0.8, 0.75, 0, 3, 0, CONC).box(5, 4, 0.5, 0, 2, 5.6, c.dark).box(16.2, 0.6, 0.4, 0, 5.2, 4.9, c.accent); }, MAT.build),
  pad: (c) => node('body', 0, 0, 0, (b) => {
    b.cyl(12, 12, 0.4, 8, 0, 0.2, 0, 0x4a4d50).torus(8.5, 0.3, 0, 0.42, 0, 0xe2c21c, [90 * D, 0, 0], 28).box(1, 0.06, 9, 0, 0.42, 0, 0xe8e8e0).box(6, 0.06, 1, 0, 0.42, 0, 0xe8e8e0);
    b.layer('glow'); for (let i = 0; i < 8; i++) b.box(0.4, 0.2, 0.4, Math.cos((i + 0.5) * 45 * D) * 11.4, 0.5, Math.sin((i + 0.5) * 45 * D) * 11.4, c.glow);
  }, MAT.build),
  floodlight: () => node('body', 0, 0, 0, (b) => { b.cyl(0.14, 0.2, 14, 6, 0, 7, 0, 0x555a60).box(2.6, 0.9, 0.5, 0, 14, 0, 0x33373b); b.layer('glow').box(2.2, 0.6, 0.1, 0, 14, 0.3, [3, 2.8, 2.2]); }, MAT.build),
  barrier: () => node('body', 0, 0, 0, (b) => { b.tbox(6, 1, 1.2, 1, 0.35, 0, 0.5, 0, 0x8a8880); }, MAT.build),
};
const container = (col) => () => node('body', 0, 0, 0, (b) => { b.box(2.6, 2.9, 12, 0, 1.45, 0, col); for (let i = -5; i <= 5; i++) b.box(2.66, 2.7, 0.12, 0, 1.45, i, 0x222222); }, MAT.build);

const town = {
  house_a: () => node('body', 0, 0, 0, (b) => { b.box(9, 5.4, 7, 0, 2.7, 0, 0xe9e2d0).tbox(9.8, 2.6, 7.8, 1, 0.05, 0, 6.7, 0, 0xa5512f).box(1.2, 2.2, 0.2, 1, 1.1, 3.55, 0x4b3524).box(0.9, 1.6, 0.9, -2.5, 7.6, -1, 0xd9d2c0); for (const x of [-2.6, 2.9]) b.box(1.1, 1.2, 0.15, x, 3.4, 3.55, 0x2d5d77); }, MAT.build),
  house_b: () => node('body', 0, 0, 0, (b) => { b.box(7, 8.6, 8, 0, 4.3, 0, 0xe4d9c4).tbox(7.8, 2.4, 8.8, 0.05, 1, 0, 9.8, 0, 0x9c4a2a).box(3, 0.3, 1.4, 0, 5.4, 4.6, 0x7a6a55); for (const y of [2.4, 6.2]) for (const x of [-2, 2]) b.box(1.1, 1.4, 0.15, x, y, 4.05, 0x356a4a); }, MAT.build),
  house_c: () => node('body', 0, 0, 0, (b) => { b.box(13, 4.6, 8, 0, 2.3, 0, 0xefe9da).box(6, 3.6, 6, -3, 6.4, 0, 0xe6dfcc).tbox(6.6, 1.8, 6.6, 0.05, 0.05, -3, 9.1, 0, 0xab5a33).box(7, 0.3, 8, 3.2, 4.75, 0, 0xcfc7b4); for (const x of [-4.5, -1.5, 2, 5]) b.box(1.2, 1.5, 0.15, x, 2.5, 4.05, 0x2d5d77); }, MAT.build),
  lighthouse: () => { const g = node('tower', 0, 0, 0, (b) => { b.cyl(2.6, 4, 24, 16, 0, 12, 0, 0xeeeae0).cyl(2.7, 3.1, 4, 16, 0, 14, 0, 0xb5372a).cyl(3.4, 3.4, 0.4, 16, 0, 24.2, 0, 0x33373b).cyl(1.9, 1.9, 3, 12, 0, 25.9, 0, 0x2a2d31, null, true).cone(2.5, 2.4, 12, 0, 28.6, 0, 0xb5372a).box(7, 4, 6, 4, 2, 2, 0xe6e0d2); }, MAT.build); g.add(node('lamp', 0, 25.9, 0, (b) => { b.layer('glow').box(0.8, 1.6, 3.2, 0, 0, 0, [6, 5.4, 3.6]); })); return g; },
  windturbine: () => { const g = node('mast', 0, 0, 0, (b) => { b.cyl(0.9, 1.8, 40, 12, 0, 20, 0, 0xe8e8e4).box(2, 2, 5, 0, 40.6, 0.6, 0xe0e0dc); }, MAT.build); g.add(node('rotor', 0, 40.6, 3.4, (b) => { b.cone(0.9, 2, 10, 0, 0, 0.4, 0xdadad6, [90 * D, 0, 0]); for (let i = 0; i < 3; i++) b.tbox(1.6, 17, 0.3, 0.2, 1, Math.sin(i * 120 * D) * -8.5, Math.cos(i * 120 * D) * 8.5, 0, 0xf0f0ec, [0, 0, i * 120 * D]); })); return g; },
  ally_hq: (c) => { const g = node('body', 0, 0, 0, (b) => { b.box(30, 8, 24, 0, 4, 0, 0xd8d6cc).box(18, 5, 14, -4, 10.5, 0, 0xcfcdc3).cyl(0.2, 0.2, 9, 6, 8, 12.5, -6, PAL.ally.dark).box(31, 0.8, 25, 0, 7.8, 0, PAL.ally.accent); b.layer('glow'); for (let i = 0; i < 7; i++) b.box(2.4, 1, 0.2, -11 + i * 3.6, 4.6, 12.1, [0.9, 2.2, 3]); }, MAT.build); g.add(marker('pad', 34, 0, 0)); return g; },
  pier: () => node('body', 0, 0, 0, (b) => { b.box(8, 0.5, 60, 0, 2.2, 0, 0x7a6248); for (let z = -28; z <= 28; z += 7) for (const x of [-3.6, 3.6]) b.cyl(0.3, 0.3, 7, 6, x, -0.6, z, 0x4c3c2c); }, MAT.plain),
  boat: () => node('body', 0, 0, 0, (b) => { b.tbox(3.6, 1.8, 12, 1.25, 1.1, 0, 0.5, 0, 0x2b5f86, [0, 0, 0]).box(2.6, 2.2, 3.4, 0, 2.4, -2, 0xe9e5d8).cyl(0.08, 0.08, 5, 5, 0, 4, 1.5, 0x4c3c2c); }, MAT.build),
  freighter: () => node('body', 0, 0, 0, (b) => { b.tbox(18, 12, 120, 1.15, 1.04, 0, 2, 0, 0x7a2a22).box(16, 14, 14, 0, 15, -46, 0xe6e2d6).cyl(1.6, 1.8, 7, 10, 0, 25, -50, 0x222222); for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) b.box(15.6, 2.9, 5.8, 0, 9.5 + k * 3, -30 + i * 9.4, [0x2f6f8f, 0xb5522f, 0x6f8f3f, 0xc9a43a][(i + k) % 4]); }, MAT.big),
};

// Tessera's own: a gliding ray the size of a fighter, and the far larger matriarch.
const WILD = { main: 0x2c3a44, dark: 0x161d24, mid: 0x3c5560, accent: 0x6fb7c0, glow: [0.5, 2.6, 3.2] };
function ray(k) {
  const c = WILD;
  const g = node('body', 0, 0, 0, (b) => {
    b.sph(1, 1.5 * k, 0.55 * k, 3.6 * k, 0, 0, 0, c.main, 14, 10);
    b.cone(0.28 * k, 5.5 * k, 6, 0, 0, -6 * k, c.dark, [-90 * D, 0, 0]);
    b.sph(1, 0.5 * k, 0.3 * k, 0.9 * k, 0, 0.3 * k, 2.4 * k, c.mid);
    b.layer('glow');
    for (const s of [-1, 1]) { b.sph(0.14 * k, 1, 1, 1, s * 0.55 * k, 0.28 * k, 2.9 * k, c.glow); for (let i = 0; i < 4; i++) b.sph(0.1 * k, 1, 1, 1, s * 0.7 * k, 0.42 * k, (1.2 - i * 1.1) * k, c.glow); }
  });
  for (const s of [1, -1]) {
    g.add(node('wing_' + (s > 0 ? 'L' : 'R'), s * 1.1 * k, 0, 0, (b) => {
      const pts = [[0, 3 * k], [0, -2.6 * k], [5.2 * k, -3.4 * k], [6.4 * k, -1.8 * k], [3.4 * k, 1.6 * k]];
      b.plate(s > 0 ? pts : pts.map(([x, z]) => [-x, z]).reverse(), 0.16 * k, 0, 0, 0, c.main);
      b.layer('glow').box(4.2 * k, 0.04, 0.12 * k, s * 2.8 * k, 0.1 * k, -1.2 * k, c.glow, [0, s * 0.3, 0]);
    }));
  }
  g.add(marker('muzzle', 0, 0, 3.6 * k));
  return g;
}

const PROXY = {
  talon,
  warden: () => talon(PAL.enemy),
  ray: () => ray(1), matriarch: () => ray(5.5),
  none: () => new THREE.Group(),
  tank_enemy: () => tank(PAL.enemy), tank_ally: () => tank(PAL.ally),
  flak_enemy: () => emplacement(PAL.enemy, 'flak'), flak_ally: () => emplacement(PAL.ally, 'flak'),
  bastion: () => emplacement(PAL.enemy, 'bastion'), sam: () => emplacement(PAL.enemy, 'sam'),
  strider: () => strider(PAL.enemy),
  fighter_enemy: () => fighter(PAL.enemy, false), fighter_ally: () => fighter(PAL.ally, true),
  gunship: () => gunship(PAL.enemy), bomber: () => bomber(PAL.enemy),
  frigate: () => airship(PAL.enemy, 110, true), airship_ally: () => airship(PAL.ally, 90, false),
  dreadnought: () => dreadnought(PAL.enemy), carrier: () => carrier(PAL.ally),
  container_a: container(0x2f6f8f), container_b: container(0xa3482a), container_c: container(0x5d7a3a),
};
for (const k in building) PROXY[k] = () => building[k](PAL.enemy);
for (const k in town) PROXY[k] = () => town[k](PAL.ally);

// ---- Loading ----------------------------------------------------------------------------------

function prepare(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.name === 'glow') { m.toneMapped = false; m.fog = false; }
      else { lit(m); m.envMapIntensity = m.name === 'glass' ? 2 : 1; }
    }
    const glow = mats.every((m) => m.name === 'glow');
    o.castShadow = !glow; o.receiveShadow = !glow;
  });
  return root;
}

export const MODEL_NAMES = Object.keys(PROXY);
export const modelSource = {};     // name -> 'glb' | 'proxy', for the debug overlay

// Every model asked for since the page loaded, and those asked for that had not been loaded
// (tools/mission-models.mjs reads these to work out what each mission needs).
export const usedModels = new Set(), missingModels = new Set();
let loader = null, folder = 'assets/models/', have = [];

// Once a texture is on the graphics card its decoded picture is only taking up memory: let it go.
function release(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
      const t = m[k];
      if (t && t.image && t.image.close && !t.onUpdate) t.onUpdate = () => { try { t.image.close(); } catch {} t.onUpdate = null; };
    }
  });
}

async function loadOne(name) {
  let root = null;
  try {
    if (have.includes(name)) { root = (await loader.loadAsync(`${folder}${name}.glb`)).scene; release(root); }
  } catch (e) { console.warn('model', name, e.message); }
  modelSource[name] = root ? 'glb' : 'proxy';
  templates.set(name, prepare(root || PROXY[name]()));
}

// opt.proxiesOnly: stand-in shapes only. opt.small: the half-size texture set (phones, low setting).
// opt.only: the names this mission uses; the rest are fetched if and when something asks for them.
export async function loadModels(onProgress, opt = {}) {
  initMaterials();
  for (const k of ['hull', 'build', 'big', 'plain', 'glass', 'wreck']) lit(MAT[k]);
  loader = new GLTFLoader();
  folder = opt.small ? 'assets/models/s/' : 'assets/models/';
  // index.json lists the models that exist as files (tools/models-index.mjs writes it).
  try { have = await (await fetch('assets/models/index.json', { cache: 'no-cache' })).json(); } catch { have = []; }
  if (opt.proxiesOnly) have = [];
  const names = opt.only ? MODEL_NAMES.filter((n) => opt.only.includes(n)) : MODEL_NAMES;
  // A few at a time: decoding every picture at once is what runs a phone out of memory.
  let done = 0; const queue = [...names];
  await Promise.all(Array.from({ length: opt.small ? 3 : 8 }, async () => {
    while (queue.length) { await loadOne(queue.shift()); onProgress && onProgress(++done / names.length); }
  }));
}

// Send every loaded model's textures to the graphics card now, so nothing hitches in the first fight
// and the decoded pictures can be dropped.
export function uploadModels(renderer) {
  const seen = new Set();
  for (const t of templates.values()) t.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
      const x = m[k]; if (!x || seen.has(x.source)) continue;
      seen.add(x.source); try { renderer.initTexture(x); } catch (e) { console.warn(e); }
    }
  });
}

// A fresh copy of a model (geometry and materials are shared between copies).
// tint: [r, g, b] multiplied into every painted surface, for a faction that flies captured machines.
const tinted = new Map();
export function getModel(name, tint = null) {
  let t = templates.get(name);
  if (!PROXY[name]) throw new Error('unknown model ' + name);
  usedModels.add(name);
  if (!t) {
    // Not loaded for this mission: use the stand-in shape now and fetch the real one for next time.
    missingModels.add(name); console.warn('model not preloaded:', name);
    t = prepare(PROXY[name]()); templates.set(name, t);
    if (have.includes(name)) loadOne(name);
  }
  const o = t.clone(true);
  if (tint) o.traverse((m) => {
    if (!m.isMesh || !m.material || m.material.name === 'glow' || m.material.name === 'glass') return;
    const key = m.material.uuid + tint.join();
    let c = tinted.get(key);
    if (!c) { c = m.material.clone(); c.color.multiply(new THREE.Color().setRGB(...tint)); c.roughness = Math.min(1, c.roughness + 0.15); c.onBeforeCompile = m.material.onBeforeCompile; c.customProgramCacheKey = m.material.customProgramCacheKey; tinted.set(key, c); }
    m.material = c;
  });
  return o;
}

// Darkened versions of a model's materials, for wrecks.
const wrecked = new WeakMap();
export function wreckMaterial(m) {
  if (m.name === 'glow') return MAT.wreck;
  let w = wrecked.get(m);
  if (!w) { w = m.clone(); w.color.multiplyScalar(0.12); w.metalness = 0.2; w.roughness = 1; w.onBeforeCompile = m.onBeforeCompile; w.customProgramCacheKey = m.customProgramCacheKey; wrecked.set(m, w); }
  return w;
}

// One of everything that can appear later in a mission, added to the scene so its shaders get
// compiled up front. The caller removes them again.
export function warmModels(scene) {
  const out = [], used = new Set(usedModels);
  for (const name of templates.keys()) {
    const o = getModel(name); o.position.set(0, -500, 0); scene.add(o); out.push(o);
  }
  if (templates.has('fighter_enemy')) { const t = getModel('fighter_enemy', [0.78, 0.5, 0.34]); t.position.set(0, -500, 0); scene.add(t); out.push(t); }
  usedModels.clear(); for (const n of used) usedModels.add(n);
  return out;
}
