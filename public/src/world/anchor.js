// An Anchor: the living tower that holds the storm away from a region. Grown, not built:
// a twisting trunk on flared roots, opening into a crown of arms, with light moving in its veins.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit } from './lit.js';
import { anchorTubes, tubeRadius } from './anchor-shape.js';

function taperedTube(points, r0, r1, seg = 28, radial = 9) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = tubeRadius({ r0, r1 }, i / seg);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return geo;
}

export function createAnchor(def) {
  const h = def.h, dead = !!def.dead;
  const { base, tubes } = anchorTubes(def);
  const parts = tubes.map((t) => taperedTube(t.pts, t.r0, t.r1, t.seg, t.radial));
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
