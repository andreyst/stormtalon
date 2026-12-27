// The sea: a camera-centred mesh with real swell, per-pixel wave normals, sky and cloud
// reflections, depth-tinted water over the visible sea bed, surf and whitecaps.
import * as THREE from 'three';
import { heights, GRID, WORLD, SEA_FLOOR } from './height.js';
import { shared, getNoiseTexture, getWaveTexture, FOG_GLSL, SKYMAP_GLSL, COVER_GLSL, CLOUD_SHADE_GLSL } from './sky.js';

const WAVES_GLSL = /* glsl */ `
// direction (unit), wavenumber, amplitude
const int NW = 7;
const vec4 WV[7] = vec4[7](
  vec4(0.94, 0.34, 0.0661, 0.46), vec4(0.71, 0.71, 0.1083, 0.3), vec4(0.98, -0.2, 0.1904, 0.19),
  vec4(0.5, 0.87, 0.3307, 0.11), vec4(0.87, -0.5, 0.5712, 0.065), vec4(0.26, 0.97, 0.9666, 0.036), vec4(0.97, 0.26, 1.61, 0.02));
// Height of the swell at p; sl receives its slope. n = how many waves to sum.
float swell(vec2 p, float t, int n, float dist, out vec2 sl) {
  float h = 0.0; sl = vec2(0.0);
  for (int i = 0; i < NW; i++) {
    if (i >= n) break;
    vec4 w = WV[i];
    float ph = dot(w.xy, p) * w.z + t * sqrt(9.81 * w.z) + float(i) * 1.7;
    float s = sin(ph), c = cos(ph);
    // Sharpened crests, flatter troughs.
    h += w.w * (s + 0.25 * (1.0 - c * c) - 0.125);
    sl += w.xy * (w.w * w.z * (c + 0.5 * s * c)) / (1.0 + dist * w.z * 0.0035);
  }
  return h;
}`;

export function createWater(region) {
  const N = GRID + 1;
  const hd = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) hd[i] = THREE.DataUtils.toHalfFloat(heights[i]);
  const htex = new THREE.DataTexture(hd, N, N, THREE.RedFormat, THREE.HalfFloatType);
  htex.magFilter = htex.minFilter = THREE.LinearFilter;
  htex.wrapS = htex.wrapT = THREE.ClampToEdgeWrapping;
  htex.needsUpdate = true;

  // Rings that grow with distance: dense underfoot, sparse at the horizon.
  const RINGS = 150, SEG = 180, pos = [], idx = [];
  for (let i = 0; i <= RINGS; i++) {
    const r = i === 0 ? 0 : 2.6 * (Math.pow(1.067, i) - 1) + i * 0.6;
    for (let s = 0; s < SEG; s++) { const a = (s / SEG) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  }
  for (let i = 0; i < RINGS; i++) for (let s = 0; s < SEG; s++) {
    const a = i * SEG + s, b = i * SEG + ((s + 1) % SEG), c = a + SEG, d = b + SEG;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);

  const w = region.water || {};
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uHeight: { value: htex }, uWave: { value: getWaveTexture() },
      uWorld: { value: WORLD }, uFloor: { value: SEA_FLOOR }, uCenter: { value: new THREE.Vector2() },
      uShallow: { value: new THREE.Vector3(...(w.shallow || [0.1, 0.62, 0.56])) },
      uDeep: { value: new THREE.Vector3(...(w.deep || [0.012, 0.09, 0.2])) },
    },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */ `
      uniform float uTime, uWorld, uFloor;
      uniform vec2 uCenter;
      uniform sampler2D uHeight;
      varying vec3 vW; varying float vH;
      ${WAVES_GLSL}
      void main() {
        vec2 p = position.xz + uCenter;
        vec2 huv = p / uWorld + 0.5;
        float gh = (huv.x < 0.0 || huv.x > 1.0 || huv.y < 0.0 || huv.y > 1.0) ? uFloor : texture2D(uHeight, huv).r;
        float calm = smoothstep(0.3, 7.0, -gh) * (1.0 - smoothstep(900.0, 2600.0, length(position.xz)));
        vec2 sl;
        float h = swell(p, uTime, 4, 0.0, sl) * calm;
        vH = h;
        vW = vec3(p.x, h, p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uWorld, uFloor;
      uniform sampler2D uHeight, uWave, uSkyMap;
      uniform vec3 uSunDir, uSunColor, uShallow, uDeep;
      varying vec3 vW; varying float vH;
      ${SKYMAP_GLSL}
      ${COVER_GLSL}
      ${CLOUD_SHADE_GLSL}
      ${FOG_GLSL}
      ${WAVES_GLSL}
      void main() {
        vec3 toCam = cameraPosition - vW;
        float dist = length(toCam);
        vec3 V = toCam / dist;
        vec2 p = vW.xz;
        float t = uTime;

        vec2 huv = p / uWorld + 0.5;
        float gh = (huv.x < 0.0 || huv.x > 1.0 || huv.y < 0.0 || huv.y > 1.0) ? uFloor : texture2D(uHeight, huv).r;
        float depth = max(vH - gh, 0.0);
        float calm = smoothstep(0.3, 7.0, -gh);

        // Slopes: the swell analytically, ripples from two scrolling layers; both ease off with distance.
        vec2 sl;
        swell(p, t, 7, dist, sl);
        float lod = 1.0 / (1.0 + dist * 0.0012);
        sl *= calm;
        vec2 rp = (texture2D(uWave, p * 0.021 + vec2(t * 0.02, t * 0.013)).xy - 0.5) * 0.42
                + (texture2D(uWave, p * 0.083 + vec2(-t * 0.041, t * 0.03)).xy - 0.5) * 0.3 * lod * lod
                + (texture2D(uWave, p * 0.0047 + vec2(t * 0.005, -t * 0.003)).xy - 0.5) * 0.5;
        sl += rp * mix(0.25, 1.0, lod) * (0.35 + 0.65 * calm);
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));

        float ndv = max(dot(N, V), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
        vec3 R = reflect(-V, N);
        R.y = abs(R.y) + 0.015;
        vec3 refl = texture2D(uSkyMap, skyUv(normalize(R))).rgb;

        float shade = cloudShade(vW);
        // Light scattered back out of the water: turquoise over sand, deep blue offshore.
        float sunIn = max(dot(N, uSunDir), 0.0);
        vec3 body = mix(uShallow, uDeep, 1.0 - exp(-depth * 0.085));
        body *= (0.22 + 0.5 * sunIn * shade) * 1.25;
        body += uShallow * 0.22 * smoothstep(0.15, 0.9, vH) * shade;       // light through wave crests
        vec3 col = mix(body, refl, fres);

        // The sun's reflection: a tight glitter and a broader sheen.
        float rs = max(dot(normalize(R), uSunDir), 0.0);
        col += uSunColor * shade * (pow(rs, 700.0) * 9.0 + pow(rs, 80.0) * 0.3) * mix(0.3, 1.0, fres * 3.0 + 0.2);

        // Foam: surf rolling up the beach, and whitecaps on the tallest crests. Broken up by noise.
        float fa = texture2D(uNoise, p * 0.052 + vec2(t * 0.011, -t * 0.008)).r;
        float fb = texture2D(uNoise, p * 0.23 + vec2(-t * 0.028, t * 0.02)).g;
        float fc = texture2D(uNoise, p * 0.9 + vec2(t * 0.05, t * 0.03)).b;
        float breakup = fa * 0.45 + fb * 0.35 + fc * 0.3;
        float shore = 1.0 - smoothstep(0.0, 2.8, depth);
        float band = sin(depth * 2.4 + t * 1.3 + fa * 5.0) * 0.5 + 0.5;
        float foam = smoothstep(0.62, 0.9, shore * 0.8 + band * shore * 0.5 + (breakup - 0.55) * shore);
        foam = max(foam, smoothstep(0.3, 0.0, depth));
        // Whitecaps: short streaks lying along the crests, not round patches.
        float cs = texture2D(uNoise, vec2(dot(p, vec2(-0.6, 0.8)) * 0.021, dot(p, vec2(0.8, 0.6)) * 0.19 + t * 0.045)).g;
        foam = max(foam, smoothstep(0.62, 0.9, vH * 0.9 + (fa - 0.5) * 0.45) * smoothstep(0.66, 0.8, cs) * (0.35 + 0.5 * fc) * calm);
        foam *= smoothstep(0.25, 0.6, breakup + shore * 0.5);
        col = mix(col, vec3(0.9, 0.93, 0.95) * (0.35 + 0.65 * shade) , foam);

        float alpha = clamp(1.0 - exp(-depth * 0.42) + fres * 0.6 + foam, 0.0, 1.0);
        col = applyFog(col, -toCam);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, s, camera) => { mat.uniforms.uCenter.value.set(Math.round(camera.position.x), Math.round(camera.position.z)); };
  getNoiseTexture();
  return mesh;
}
