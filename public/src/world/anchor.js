// An Anchor: the living tower that holds the storm away from a region. Grown, not built:
// a twisting trunk on flared roots, opening into a crown of arms, with light moving in its veins.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit } from './lit.js';
import { heightAt } from './height.js';
import { rng } from '../util.js';

function taperedTube(points, r0, r1, seg = 28, radial = 9) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * Math.pow(i / seg, 0.8);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return geo;
}

export function createAnchor(def) {
  const R = rng(Math.round(def.x * 3 + def.z * 7 + def.h)), h = def.h, dead = !!def.dead;
  const base = Math.min(heightAt(def.x, def.z), 60) - 25;
  const parts = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Trunk: several strands wound round each other.
  const top = dead ? h * 0.62 : h * 0.8, strands = 5;
  for (let s = 0; s < strands; s++) {
    const pts = [], a0 = (s / strands) * 6.283, tw = R.range(1.6, 2.6) * (s % 2 ? 1 : -0.6);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, y = t * top, r = h * (0.085 * Math.pow(1 - t, 2.2) + 0.022) * (i === 0 ? 2.1 : 1), a = a0 + t * tw;
      pts.push(V(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    parts.push(taperedTube(pts, h * 0.05, h * (dead ? 0.02 : 0.028), 40, 10));
  }
  // Roots running out along the ground.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + R.range(-0.25, 0.25), L = h * R.range(0.2, 0.34);
    parts.push(taperedTube([V(Math.cos(a) * h * 0.05, h * 0.12, Math.sin(a) * h * 0.05), V(Math.cos(a) * L * 0.4, h * 0.035, Math.sin(a) * L * 0.4), V(Math.cos(a + 0.2) * L * 0.75, h * 0.01, Math.sin(a + 0.2) * L * 0.75), V(Math.cos(a + 0.35) * L, -h * 0.03, Math.sin(a + 0.35) * L)], h * 0.036, h * 0.006, 18, 8));
  }
  // Crown: arms that lift, spread and curl back in.
  const arms = dead ? 4 : 11;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283 + R.range(-0.2, 0.2), out = h * R.range(0.2, 0.36) * (dead ? 0.5 : 1), up = h * R.range(0.12, 0.24) * (dead ? 0.4 : 1), c = Math.cos(a), s = Math.sin(a);
    const curl = R.range(0.3, 0.7);
    parts.push(taperedTube([V(c * h * 0.02, top * 0.94, s * h * 0.02), V(c * out * 0.45, top + up * 0.35, s * out * 0.45), V(c * out * 0.9, top + up * 0.8, s * out * 0.9), V(Math.cos(a + curl) * out, top + up, Math.sin(a + curl) * out), V(Math.cos(a + curl * 1.8) * out * 0.82, top + up * (dead ? 0.7 : 1.08), Math.sin(a + curl * 1.8) * out * 0.82)], h * 0.024, h * 0.003, 26, 8));
    // Finer branches off each arm.
    if (!dead) for (let k = 0; k < 2; k++) {
      const b = a + R.range(-0.5, 0.5), o2 = out * R.range(0.5, 0.8), u2 = up * R.range(0.5, 0.9);
      parts.push(taperedTube([V(c * out * 0.45, top + up * 0.35, s * out * 0.45), V(Math.cos(b) * o2, top + u2 + h * 0.03, Math.sin(b) * o2), V(Math.cos(b + 0.4) * o2 * 1.15, top + u2 + h * 0.08, Math.sin(b + 0.4) * o2 * 1.15)], h * 0.011, h * 0.002, 14, 6));
    }
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const glow = new THREE.Vector3(...(def.glow || [0.5, 1.5, 1.3])).multiplyScalar(dead ? 0.12 : 1);
  const mat = new THREE.MeshStandardMaterial({ color: dead ? 0x3a3532 : 0x9c9a8c, roughness: 0.82, metalness: 0.0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = { value: glow }; sh.uniforms.uAnchor = { value: new THREE.Vector3(def.x, base, def.z) }; sh.uniforms.uTall = { value: h };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow, uAnchor; uniform float uTall;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          vec3 q = vWPos - uAnchor; float hy = q.y / uTall;
          float ang = atan(q.z, q.x);
          float n = texture2D(uNoise, vec2(ang * 0.48 + hy * 1.3, hy * 2.2)).r;
          float n2 = texture2D(uNoise, vec2(ang * 1.9, hy * 9.0)).g;
          // Pale bark, darker in the grooves and toward the roots.
          diffuseColor.rgb *= mix(0.5, 1.12, n2) * mix(0.6, 1.0, smoothstep(0.0, 0.25, hy));
          anchorVein = smoothstep(0.05, 0.0, abs(n - 0.5)) * (0.45 + 0.55 * sin(hy * 26.0 - uTime * 1.3 + n2 * 4.0));
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow * max(anchorVein, 0.0) * 2.2;')
      .replace('void main() {', 'float anchorVein = 0.0;\nvoid main() {');
  };
  mat.customProgramCacheKey = () => 'anchor' + def.x + def.z;
  lit(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(def.x, base, def.z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.name = 'anchor';
  return mesh;
}
