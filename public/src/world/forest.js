// Forests and boulders. Trees are impostors: each is one quad showing the scanned tree as
// photographed from the nearest of 64 directions, with a matching normal atlas so it takes the
// sun, cloud shadow and fog like everything else. Rocks are instanced scanned meshes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { shared, COVER_GLSL, CLOUD_SHADE_GLSL, FOG_GLSL, SUN_COLOR } from './sky.js';
import { lit } from './lit.js';
import { heightAt, forestAt, padAt, normalAt, sunShade, HALF, CELL, GRID } from './height.js';
import { rng } from '../util.js';

const VERT = /* glsl */ `
attribute vec3 aPos; attribute vec3 aSYS;       // scale, yaw, hill shade
uniform float uN, uSize, uCenterY;
varying vec2 vUv; varying vec3 vWPos; varying vec3 vRot;
void main() {
  float c = cos(aSYS.y), s = sin(aSYS.y);
  vec3 centre = aPos + vec3(0.0, uCenterY * aSYS.x, 0.0);
  vec3 toCam = cameraPosition - centre;
  vec3 d = normalize(vec3(c * toCam.x - s * toCam.z, toCam.y, s * toCam.x + c * toCam.z));
  d.y = max(d.y, 0.04); d = normalize(d);
  vec2 t = d.xz / (abs(d.x) + abs(d.y) + abs(d.z));
  vec2 f = vec2(t.x + t.y, t.x - t.y);
  vec2 cell = clamp(floor((f * 0.5 + 0.5) * uN), 0.0, uN - 1.0);
  vec2 ff = (cell + 0.5) / uN * 2.0 - 1.0;
  vec2 tt = vec2(ff.x + ff.y, ff.x - ff.y) * 0.5;
  vec3 fd = normalize(vec3(tt.x, 1.0 - abs(tt.x) - abs(tt.y), tt.y));
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fd));
  vec3 up = cross(fd, right);
  vec3 l = (right * position.x + up * position.y) * uSize * aSYS.x;
  vWPos = centre + vec3(c * l.x + s * l.z, l.y, -s * l.x + c * l.z);
  vUv = vec2((cell.x + uv.x) / uN, 1.0 - (cell.y + 1.0 - uv.y) / uN);
  vRot = vec3(c, s, aSYS.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWPos, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uColor, uNormal;
uniform vec3 uSunDir, uSunColor, uTint, uAmbSky, uAmbGround;
uniform float uSunPower;
varying vec2 vUv; varying vec3 vWPos; varying vec3 vRot;
${COVER_GLSL}
${CLOUD_SHADE_GLSL}
${FOG_GLSL}
void main() {
  vec4 col = texture2D(uColor, vUv);
  if (col.a < 0.42) discard;
  vec3 n = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
  n = normalize(vec3(vRot.x * n.x + vRot.y * n.z, n.y, -vRot.y * n.x + vRot.x * n.z));
  vec3 view = normalize(vWPos - cameraPosition);
  float ndl = dot(n, uSunDir);
  float shade = cloudShade(vWPos) * vRot.z;
  // Leaves wrap the light and glow a little when the sun is behind them.
  float direct = clamp(ndl * 0.62 + 0.38, 0.0, 1.0) + pow(clamp(dot(view, uSunDir), 0.0, 1.0), 3.0) * 0.35;
  vec3 light = uSunColor * (uSunPower * 0.3183) * direct * shade + mix(uAmbGround, uAmbSky, n.y * 0.5 + 0.5);
  vec3 c = col.rgb * uTint * light;
  gl_FragColor = vec4(applyFog(c, vWPos - cameraPosition), 1.0);
}`;

const DEPTH_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D uColor; varying vec2 vUv;
void main() { if (texture2D(uColor, vUv).a < 0.42) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }`;

const shadeAt = (x, z) => sunShade[Math.round((z + HALF) / CELL) * (GRID + 1) + Math.round((x + HALF) / CELL)] / 255;

// Scatter trees over the region's forest cover. density: 0..1 from the quality setting.
export async function createForest(region, quality, sunPower) {
  const group = new THREE.Group();
  group.name = 'forest';
  const dir = quality.small ? 'assets/nature/s/' : 'assets/nature/';   // half-size pictures on phones
  let info;
  try { info = await (await fetch('assets/nature/nature.json')).json(); } catch { return group; }
  const species = (region.trees || []).map((n) => info.trees.find((t) => t.name === n)).filter(Boolean);
  if (!species.length) return group;
  const R = rng(region.seed * 977 + 5), k = quality.trees ?? 1;
  const lists = species.map(() => []);
  const big = species.filter((s) => s.kind === 'tree' || s.kind === 'conifer'), bushes = species.filter((s) => s.kind === 'bush'), palms = species.filter((s) => s.kind === 'palm');
  const idx = (s) => species.indexOf(s);
  const _n = { x: 0, y: 1, z: 0 };
  const put = (sp, x, z, y, scale) => lists[idx(sp)].push(x - sp.trunk[0] * scale, y - 0.25 * scale, z - sp.trunk[1] * scale, scale, R() * 6.283, 0.35 + 0.65 * shadeAt(x, z));
  // Jittered grid: one candidate per cell, kept with the local forest density.
  const step = 9.5 / Math.sqrt(k);
  for (let z = -HALF + 20; z < HALF - 20; z += step) for (let x = -HALF + 20; x < HALF - 20; x += step) {
    const px = x + R() * step, pz = z + R() * step, r = R(), r2 = R();
    const h = heightAt(px, pz);
    if (h < 2.2) continue;
    if (padAt(px, pz) > 0.03) continue;
    const f = forestAt(px, pz), slope = normalAt(px, pz, _n);
    if (slope > 0.42) continue;
    if (palms.length && h < 9 && slope < 0.12 && r < 0.05) { const sp = palms[0]; put(sp, px, pz, h, sp.scale[0] + r2 * (sp.scale[1] - sp.scale[0])); continue; }
    if (r < f * 0.85 && big.length) {
      // The first species in the list is the commonest; tall ones are rare.
      let sp = big[Math.min(big.length - 1, Math.floor(r2 * r2 * big.length * 1.2))];
      if (sp.size > 22 && R() < 0.75) sp = big[0];
      put(sp, px, pz, h, (sp.scale[0] + R() * (sp.scale[1] - sp.scale[0])) * (0.85 + f * 0.3));
    } else if (bushes.length && r > 0.93 - f * 0.1 && h < (region.treeLine ?? 150) * 1.2) {
      const sp = bushes[0]; put(sp, px, pz, h, sp.scale[0] + r2 * (sp.scale[1] - sp.scale[0]));
    }
  }
  const loader = new THREE.TextureLoader();
  const load = (file, srgb) => loader.loadAsync(dir + file).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
  const quad = new THREE.PlaneGeometry(1, 1);
  const tint = region.tint?.grass || [1, 1, 1];
  let total = 0;
  await Promise.all(species.map(async (sp, i) => {
    const data = lists[i], n = data.length / 6;
    if (!n) return;
    total += n;
    const [color, normal] = await Promise.all([load(sp.color, true), load(sp.normal, false)]);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(data), 6);
    geo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    geo.setAttribute('aSYS', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    geo.instanceCount = n;
    const uniforms = {
      uColor: { value: color }, uNormal: { value: normal }, uN: { value: sp.frames }, uSize: { value: sp.size }, uCenterY: { value: sp.centerY },
      uSunDir: shared.uSunDir, uSunColor: { value: SUN_COLOR }, uSunPower: { value: sunPower }, uNoise: shared.uNoise, uTime: shared.uTime, uCover: shared.uCover, uFogTex: shared.uFogTex,
      // Scanned leaves are pale; pull them toward the region's vegetation colour.
      uTint: { value: new THREE.Vector3(0.55 + 0.45 * tint[0], 0.6 + 0.4 * tint[1], 0.5 + 0.5 * tint[2]).multiplyScalar(0.82) },
      uAmbSky: { value: new THREE.Vector3(0.25, 0.33, 0.44).multiply(new THREE.Vector3(...(region.sky?.amb || [1, 1, 1]))) }, uAmbGround: { value: new THREE.Vector3(0.1, 0.11, 0.08) },
    };
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: quality.msaa > 0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = quality.shadow > 0;
    mesh.customDepthMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
    group.add(mesh);
  }));
  group.userData.count = total;

  // Boulders on steep and high ground, sea stacks off rocky shores.
  try {
    const gl = new GLTFLoader(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), Pv = new THREE.Vector3();
    const rockTint = new THREE.Color().setRGB(...(region.tint?.rock || [1, 1, 1]));
    const place = { rock_a: [], rock_b: [], rock_cluster: [], stack_a: [], stack_b: [] };
    const RR = rng(region.seed * 31 + 9), stepR = 46 / Math.sqrt(k);
    for (let z = -HALF + 30; z < HALF - 30; z += stepR) for (let x = -HALF + 30; x < HALF - 30; x += stepR) {
      const px = x + RR() * stepR, pz = z + RR() * stepR, h = heightAt(px, pz), r = RR();
      if (padAt(px, pz) > 0.03) continue;
      const slope = h > 1 ? normalAt(px, pz, _n) : 0;
      if (h > 3 && (slope > 0.12 || h > 90) && r < 0.07) place[r < 0.025 ? 'rock_a' : r < 0.048 ? 'rock_b' : 'rock_cluster'].push([px, h - 0.6, pz, 2.5 + RR() * 6]);
      else if (h < -1.5 && h > -9 && r < 0.03) place[r < 0.015 ? 'stack_a' : 'stack_b'].push([px, h - 1, pz, 2.2 + RR() * 3.2]);
    }
    await Promise.all(Object.keys(place).map(async (name) => {
      const list = place[name]; if (!list.length) return;
      const src = (await gl.loadAsync(`${dir}${name}.glb`)).scene;
      let m0 = null; src.traverse((o) => { if (o.isMesh && !m0) m0 = o; });
      if (!m0) return;
      m0.updateWorldMatrix(true, false);
      const g = m0.geometry.clone().applyMatrix4(m0.matrixWorld);
      const mat = lit(m0.material); mat.color.multiply(rockTint); mat.roughness = 0.95; mat.metalness = 0;
      const im = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach(([x, y, z, s], i) => { E.set(RR() * 0.3 - 0.15, RR() * 6.283, RR() * 0.3 - 0.15); M.compose(Pv.set(x, y, z), Q.setFromEuler(E), S.set(s, s * (0.8 + RR() * 0.5), s)); im.setMatrixAt(i, M); });
      im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
      group.add(im);
    }));
  } catch (e) { console.warn('rocks', e.message); }
  return group;
}
