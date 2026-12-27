// Geometry builder: every machine and building is assembled from primitives in code and merged
// into a few vertex-coloured meshes (painted hull, glowing parts, glass).
import * as THREE from 'three';
import { rng } from '../util.js';

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();

function colorOf(c) {
  if (Array.isArray(c)) return c;
  _c.setHex(c);
  return [_c.r, _c.g, _c.b];
}

export class Builder {
  constructor() {
    this.layers = { hull: { p: [], n: [], c: [] }, glow: { p: [], n: [], c: [] }, glass: { p: [], n: [], c: [] } };
    this.cur = 'hull';
    this.base = new THREE.Matrix4();
  }
  layer(name) { this.cur = name; return this; }
  // Everything added until reset() is placed relative to this frame.
  frame(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.base.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1));
    return this;
  }
  reset() { this.base.identity(); return this; }

  add(geo, col, x = 0, y = 0, z = 0, rot = null, scl = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    _q.setFromEuler(rot ? _e.set(rot[0], rot[1], rot[2]) : _e.set(0, 0, 0));
    _m.compose(_p.set(x, y, z), _q, scl ? _s.set(scl[0], scl[1], scl[2]) : _s.set(1, 1, 1)).premultiply(this.base);
    _n.getNormalMatrix(_m);
    const L = this.layers[this.cur], pa = g.attributes.position, na = g.attributes.normal, c = colorOf(col);
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(_m);
      L.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(na, i).applyMatrix3(_n).normalize();
      L.n.push(_v.x, _v.y, _v.z);
      L.c.push(c[0], c[1], c[2]);
    }
    if (g !== geo) g.dispose();
    return this;
  }

  box(w, h, d, x, y, z, col, rot) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z, rot); }

  // Box whose top face is scaled (sx, sz) and shifted (ox, oz): wedges, glacis plates, tapered hulls.
  tbox(w, h, d, sx, sz, x, y, z, col, rot, ox = 0, oz = 0) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * sx + ox); p.setZ(i, p.getZ(i) * sz + oz); }
    g.computeVertexNormals();
    return this.add(g, col, x, y, z, rot);
  }

  // Cylinder along Y (r1 top, r2 bottom). Use rot to lay it down.
  cyl(r1, r2, h, seg, x, y, z, col, rot, open = false) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), col, x, y, z, rot); }
  // Cylinder along Z: r1 at the +z end.
  cylz(r1, r2, len, seg, x, y, z, col) { return this.cyl(r1, r2, len, seg, x, y, z, col, [Math.PI / 2, 0, 0]); }
  // Cylinder along X: r1 at the +x end.
  cylx(r1, r2, len, seg, x, y, z, col) { return this.cyl(r1, r2, len, seg, x, y, z, col, [0, 0, -Math.PI / 2]); }

  sph(r, sx, sy, sz, x, y, z, col, ws = 12, hs = 8, rot) { return this.add(new THREE.SphereGeometry(r, ws, hs), col, x, y, z, rot, [sx, sy, sz]); }
  dome(r, sx, sy, sz, x, y, z, col, ws = 12, hs = 5) { return this.add(new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI / 2), col, x, y, z, null, [sx, sy, sz]); }
  cone(r, h, seg, x, y, z, col, rot) { return this.add(new THREE.ConeGeometry(r, h, seg), col, x, y, z, rot); }
  torus(R, r, x, y, z, col, rot, seg = 16) { return this.add(new THREE.TorusGeometry(R, r, 6, seg), col, x, y, z, rot); }

  // Flat convex polygon (points [x, z], counter-clockwise seen from above) with thickness: wings, fins, decks.
  plate(pts, th, x, y, z, col, rot) {
    const pos = [], n = pts.length, t = th / 2;
    for (let i = 1; i < n - 1; i++) {
      pos.push(pts[0][0], t, pts[0][1], pts[i + 1][0], t, pts[i + 1][1], pts[i][0], t, pts[i][1]);
      pos.push(pts[0][0], -t, pts[0][1], pts[i][0], -t, pts[i][1], pts[i + 1][0], -t, pts[i + 1][1]);
    }
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      pos.push(a[0], t, a[1], b[0], t, b[1], b[0], -t, b[1], a[0], t, a[1], b[0], -t, b[1], a[0], -t, a[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.add(g, col, x, y, z, rot);
  }

  geometries() {
    const out = {};
    for (const k in this.layers) {
      const L = this.layers[k];
      if (!L.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3));
      g.computeBoundingSphere();
      out[k] = g;
    }
    return out;
  }
}

// ---- Materials ------------------------------------------------------------------------------

// Panel lines, plates, rivets and grime, laid over every painted surface by projection.
function panelTexture() {
  const S = 512, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d'), r = rng(4242), C = 8, cs = S / C;
  g.fillStyle = 'rgb(214,150,0)';
  g.fillRect(0, 0, S, S);
  // Plates of slightly different tone; green channel carries roughness variation.
  const used = new Uint8Array(C * C);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    if (used[j * C + i]) continue;
    let w = 1 + (r() < 0.5 ? 1 : 0) + (r() < 0.15 ? 1 : 0), h = 1 + (r() < 0.4 ? 1 : 0);
    w = Math.min(w, C - i); h = Math.min(h, C - j);
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[(j + b) * C + i + a] = 1;
    const v = 196 + Math.floor(r() * 40), ro = 100 + Math.floor(r() * 110);
    g.fillStyle = `rgb(${v},${ro},0)`;
    g.fillRect(i * cs, j * cs, w * cs, h * cs);
    g.strokeStyle = 'rgba(40,60,0,0.85)';
    g.lineWidth = 2;
    g.strokeRect(i * cs + 1, j * cs + 1, w * cs - 2, h * cs - 2);
    g.strokeStyle = 'rgba(255,200,0,0.25)';
    g.lineWidth = 1;
    g.strokeRect(i * cs + 3.5, j * cs + 3.5, w * cs - 7, h * cs - 7);
    g.fillStyle = 'rgba(60,90,0,0.8)';
    for (const [rx, ry] of [[7, 7], [w * cs - 7, 7], [7, h * cs - 7], [w * cs - 7, h * cs - 7]]) { g.beginPath(); g.arc(i * cs + rx, j * cs + ry, 1.6, 0, 7); g.fill(); }
    if (r() < 0.22) {   // a vent
      g.fillStyle = 'rgba(50,70,0,0.75)';
      for (let k = 0; k < 4; k++) g.fillRect(i * cs + 12, j * cs + 14 + k * 8, Math.min(w * cs - 24, 36), 3);
    }
  }
  // Grime streaks and chips.
  for (let i = 0; i < 260; i++) {
    const x = r() * S, y = r() * S;
    g.fillStyle = `rgba(${r() < 0.5 ? 70 : 250},${Math.floor(r() * 255)},0,${0.05 + r() * 0.1})`;
    g.fillRect(x, y, 1 + r() * 3, 4 + r() * 26);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

let panelTex = null;
function paneled(mat, scale) {
  mat.onBeforeCompile = (sh) => {
    if (!panelTex) panelTex = panelTexture();
    sh.uniforms.uPanel = { value: panelTex };
    sh.uniforms.uPS = { value: scale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uPanel; uniform float uPS;\nvarying vec3 vOP; varying vec3 vON; float panelR = 0.5;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          vec3 bw = abs(vON); bw /= (bw.x + bw.y + bw.z);
          vec2 pan = texture2D(uPanel, vOP.zy * uPS).rg * bw.x + texture2D(uPanel, vOP.xz * uPS).rg * bw.y + texture2D(uPanel, vOP.xy * uPS).rg * bw.z;
          diffuseColor.rgb *= pan.r * 1.2;
          panelR = pan.g;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (panelR - 0.6) * 0.5, 0.08, 1.0);');
  };
  mat.customProgramCacheKey = () => 'panel' + scale;
  return mat;
}

export const MAT = {};
export function initMaterials() {
  MAT.hull = paneled(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.46 }), 1 / 5);
  MAT.build = paneled(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.78 }), 1 / 16);
  MAT.big = paneled(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.5 }), 1 / 26);
  MAT.plain = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.9 });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  MAT.glass = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1.0, roughness: 0.06, envMapIntensity: 2.2 });
  MAT.wreck = new THREE.MeshStandardMaterial({ color: 0x1a1816, vertexColors: true, metalness: 0.3, roughness: 0.95 });
  MAT.flame = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.5, 1.6, 3.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  MAT.flameHot = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 1.3, 0.35), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
}

// ---- Parts cache ------------------------------------------------------------------------------

const parts = new Map();
// Builds a part once (fn receives a fresh Builder) and remembers its geometries.
export function definePart(key, fn) {
  let p = parts.get(key);
  if (!p) { const b = new Builder(); fn(b); p = b.geometries(); parts.set(key, p); }
  return p;
}

// A Group of meshes for a part: painted hull (+ glow, + glass). `mat` picks the hull material.
export function instance(key, fn, mat = MAT.hull, shadow = true) {
  const p = definePart(key, fn), g = new THREE.Group();
  if (p.hull) { const m = new THREE.Mesh(p.hull, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
  if (p.glass) { const m = new THREE.Mesh(p.glass, MAT.glass); g.add(m); }
  if (p.glow) { const m = new THREE.Mesh(p.glow, MAT.glow); m.userData.glow = true; g.add(m); }
  return g;
}

// Faction paints (sRGB hex) and HDR glow colours (linear, >1 so they bloom).
export const PAL = {
  player: { main: 0xe9e6dc, dark: 0x27303a, mid: 0x7d8792, accent: 0xf2620f, trim: 0x1f9bd6, glow: [0.35, 1.9, 3.6], glass: 0x16405c },
  ally:   { main: 0xd9dde0, dark: 0x2b3a4c, mid: 0x6f8296, accent: 0x1c6fb8, trim: 0xf0b323, glow: [0.3, 1.6, 3.2], glass: 0x14384f },
  enemy:  { main: 0x4a4f57, dark: 0x1b1d22, mid: 0x2f333a, accent: 0xa81f17, trim: 0xd9861a, glow: [3.6, 0.55, 0.12], glass: 0x4a0d08 },
};
export const palOf = (team) => (team === 0 ? PAL.ally : PAL.enemy);
