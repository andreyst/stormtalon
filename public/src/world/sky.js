// Sky: scattering atmosphere and raymarched volumetric clouds, rendered every frame into a small
// "sky map" (direction -> radiance) that the dome, the sea's reflections, the fog and the
// image-based lighting all read. Also the shader pieces other materials share.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { rng } from '../util.js';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.58, 0.42).normalize();
export const SUN_COLOR = new THREE.Color().setRGB(1.0, 0.94, 0.84);

// Shared uniforms: one object each, so a single update reaches every custom material.
export const shared = {
  uTime: { value: 0 },
  uSunDir: { value: SUN_DIR },
  uSunColor: { value: SUN_COLOR },
  uSkyMap: { value: null },
  uFogTex: { value: null },
  uNoise: { value: null },
  uCover: { value: 0.5 },      // 0 clear .. 1 overcast
};

// Direction <-> sky map coordinates. Rows are packed toward the horizon, where detail matters.
export const SKYMAP_GLSL = /* glsl */ `
vec2 skyUv(vec3 d) {
  float el = asin(clamp(d.y, 0.0, 1.0));
  return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, sqrt(el * 0.63661977));
}
vec3 skyDir(vec2 uv) {
  float el = uv.y * uv.y * 1.5707963, az = (uv.x - 0.5) * 6.2831853, c = cos(el);
  return vec3(c * cos(az), sin(el), c * sin(az));
}`;

// Where the clouds are, as seen from above: shared by the cloud march and the cloud shadows.
export const COVER_GLSL = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime, uCover;
float cloudCover(vec2 xz) {
  vec2 w = xz * 0.000021 + vec2(uTime * 0.00011, uTime * 0.00004);
  float c = textureLod(uNoise, w, 0.0).r * 0.62 + textureLod(uNoise, w * 2.7 + 0.37, 0.0).g * 0.38;
  return smoothstep(0.93 - uCover * 0.62, 1.2 - uCover * 0.62, c + 0.25);
}`;

// Cloud shadow on the ground: 1 in sunshine.
export const CLOUD_SHADE_GLSL = /* glsl */ `
float cloudShade(vec3 wp) {
  vec2 q = wp.xz + uSunDir.xz * ((2000.0 - wp.y) / uSunDir.y);
  return 1.0 - 0.72 * smoothstep(0.08, 0.6, cloudCover(q));
}`;

// Height fog whose colour follows the sky along the horizon (brighter toward the sun).
export const FOG_GLSL = /* glsl */ `
uniform sampler2D uFogTex;
vec3 fogColorFor(vec3 rd) { return texture2D(uFogTex, vec2(atan(rd.z, rd.x) * 0.15915494 + 0.5, 0.5)).rgb; }
float fogAmount(float dist, float camY, float rdY) {
  const float b = 0.0016;
  float k = rdY * b;
  float f = abs(k) > 1e-5 ? (1.0 - exp(-dist * k)) / k : dist;
  return 1.0 - exp(-0.000042 * exp(-max(camY, 0.0) * b) * f - dist * 0.00001);
}
vec3 applyFog(vec3 c, vec3 camToP) {
  float d = length(camToP);
  vec3 rd = camToP / d;
  return mix(c, fogColorFor(rd), fogAmount(d, cameraPosition.y, rd.y));
}`;

// ---- Noise textures ---------------------------------------------------------------------------

function tileNoise(period, seed) {
  const r = rng(seed);
  const lat = new Float32Array(period * period);
  for (let i = 0; i < lat.length; i++) lat[i] = r();
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % period) + period) % period, y0 = ((iy % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = lat[y0 * period + x0], b = lat[y0 * period + x1], c = lat[y1 * period + x0], d = lat[y1 * period + x1];
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
}

function tileFbm(size, base, oct, seed) {
  const out = new Float32Array(size * size);
  let amp = 0.5, norm = 0;
  for (let o = 0; o < oct; o++) {
    const p = base << o, n = tileNoise(p, seed + o * 13);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) out[y * size + x] += amp * n((x / size) * p, (y / size) * p);
    norm += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

function repeating(tex, aniso = 4) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

let noiseTex = null, waveTex = null, volTex = null;
// 256 px tiling value noise: R, G, B, A hold four different patterns.
export function getNoiseTexture() {
  if (noiseTex) return noiseTex;
  const S = 256;
  const ch = [tileFbm(S, 4, 5, 1), tileFbm(S, 8, 4, 2), tileFbm(S, 16, 3, 3), tileFbm(S, 2, 6, 4)];
  const data = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round((ch[c][i] - 0.5) * 1.7 * 255 + 127.5)));
  noiseTex = repeating(new THREE.DataTexture(data, S, S, THREE.RGBAFormat));
  shared.uNoise.value = noiseTex;
  return noiseTex;
}

// Tiling ripple slopes for the sea: RG = d/dx, d/dy of a height pattern, B = the height.
export function getWaveTexture() {
  if (waveTex) return waveTex;
  const S = 256, hgt = tileFbm(S, 6, 5, 77);
  const data = new Uint8Array(S * S * 4);
  const at = (x, y) => hgt[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9;
    const i = (y * S + x) * 4;
    data[i] = Math.max(0, Math.min(255, Math.round(dx * 127.5 + 127.5)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(dy * 127.5 + 127.5)));
    data[i + 2] = Math.round(at(x, y) * 255);
    data[i + 3] = 255;
  }
  waveTex = repeating(new THREE.DataTexture(data, S, S, THREE.RGBAFormat), 8);
  return waveTex;
}

// Tiling 3D cloud noise: R = billowy low-frequency shape, G = fine cellular detail for erosion.
function getVolumeTexture() {
  if (volTex) return volTex;
  const S = 64, S3 = S * S * S;
  const worley = (F, seed) => {
    const r = rng(seed), pts = new Float32Array(F * F * F * 3), out = new Float32Array(S3);
    for (let i = 0; i < pts.length; i++) pts[i] = r();
    const w = (v) => ((v % F) + F) % F;
    let k = 0;
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = ((x + 0.5) / S) * F, py = ((y + 0.5) / S) * F, pz = ((z + 0.5) / S) * F;
      const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      let best = 9;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const c = (w(cz + dz) * F * F + w(cy + dy) * F + w(cx + dx)) * 3;
        const ex = cx + dx + pts[c] - px, ey = cy + dy + pts[c + 1] - py, ez = cz + dz + pts[c + 2] - pz;
        const d = ex * ex + ey * ey + ez * ez;
        if (d < best) best = d;
      }
      out[k++] = Math.max(0, 1 - Math.sqrt(best));
    }
    return out;
  };
  const value = (P, seed) => {
    const r = rng(seed), lat = new Float32Array(P * P * P), out = new Float32Array(S3);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const L = (x, y, z) => lat[((z % P) * P + (y % P)) * P + (x % P)];
    let k = 0;
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = (x / S) * P, py = (y / S) * P, pz = (z / S) * P;
      const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
      let fx = px - ix, fy = py - iy, fz = pz - iz;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
      const a = L(ix, iy, iz) + (L(ix + 1, iy, iz) - L(ix, iy, iz)) * fx, b = L(ix, iy + 1, iz) + (L(ix + 1, iy + 1, iz) - L(ix, iy + 1, iz)) * fx;
      const c = L(ix, iy, iz + 1) + (L(ix + 1, iy, iz + 1) - L(ix, iy, iz + 1)) * fx, d = L(ix, iy + 1, iz + 1) + (L(ix + 1, iy + 1, iz + 1) - L(ix, iy + 1, iz + 1)) * fx;
      const ab = a + (b - a) * fy, cd = c + (d - c) * fy;
      out[k++] = ab + (cd - ab) * fz;
    }
    return out;
  };
  const w4 = worley(4, 11), w8 = worley(8, 12), w16 = worley(16, 13), w32 = worley(32, 14);
  const v4 = value(4, 21), v8 = value(8, 22), v16 = value(16, 23);
  const data = new Uint8Array(S3 * 2);
  for (let i = 0; i < S3; i++) {
    const perlin = v4[i] * 0.55 + v8[i] * 0.3 + v16[i] * 0.15;
    const wl = w4[i] * 0.625 + w8[i] * 0.25 + w16[i] * 0.125;
    const shape = Math.max(0, Math.min(1, wl + (1 - wl) * perlin * 0.9 - 0.12));   // billows where the cells are full
    const detail = w8[i] * 0.5 + w16[i] * 0.3 + w32[i] * 0.2;
    data[i * 2] = Math.round(shape * 255);
    data[i * 2 + 1] = Math.round(detail * 255);
  }
  volTex = new THREE.Data3DTexture(data, S, S, S);
  volTex.format = THREE.RGFormat;
  volTex.type = THREE.UnsignedByteType;
  volTex.wrapS = volTex.wrapT = volTex.wrapR = THREE.RepeatWrapping;
  volTex.magFilter = volTex.minFilter = THREE.LinearFilter;
  volTex.unpackAlignment = 1;
  volTex.needsUpdate = true;
  return volTex;
}

// ---- The sky map ------------------------------------------------------------------------------

// Per-region sky: set these before a SkySystem is created.
export const SKY = { rayleigh: 2.5, turbidity: 2.4, mie: 0.004, tint: [1, 1, 1], amb: [1, 1, 1] };
const f3 = (n) => n.toFixed(4);
const atmosphereGLSL = () => /* glsl */ `
// Analytic daylight after Preetham et al., as used by the three.js Sky object.
vec3 atmosphere(vec3 dir) {
  const float rayleigh = ${f3(SKY.rayleigh)}, turbidity = ${f3(SKY.turbidity)}, mieCoef = ${f3(SKY.mie)}, mieG = 0.8;
  const vec3 R0 = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
  const vec3 MK = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
  float sunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6110731556870734 - acos(uSunDir.y)) / 1.5)));
  vec3 betaR = R0 * rayleigh;
  vec3 betaM = 0.434 * (0.2 * turbidity * 10E-18) * MK * mieCoef;
  float zen = acos(max(0.0, dir.y));
  float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - zen * 57.29578, -1.253));
  vec3 Fex = exp(-(betaR * 8.4E3 * inv + betaM * 1.25E3 * inv));
  float ct = dot(dir, uSunDir);
  float c2 = ct * 0.5 + 0.5;
  vec3 bRT = betaR * 0.05968310365946075 * (1.0 + c2 * c2);
  float g2 = mieG * mieG;
  vec3 bMT = betaM * 0.07957747154594767 * (1.0 - g2) / pow(1.0 - 2.0 * mieG * ct + g2, 1.5);
  vec3 sc = sunE * ((bRT + bMT) / (betaR + betaM));
  vec3 Lin = pow(sc * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(sc * Fex, vec3(0.5)), clamp(pow(1.0 - uSunDir.y, 5.0), 0.0, 1.0));
  vec3 tex = (Lin + vec3(0.1) * Fex) * 0.04 + vec3(0.0, 0.0003, 0.00075);
  vec3 c = pow(tex, vec3(1.0 / 2.4));
  // Deeper, more saturated blue overhead than the raw model gives through a filmic tone curve.
  return pow(c, vec3(1.45)) * 0.235 * vec3(${SKY.tint.map(f3).join(', ')});
}`;

function skyMapMaterial(steps) {
  return new THREE.ShaderMaterial({
    defines: { STEPS: steps },
    uniforms: {
      ...shared, uPrev: { value: null }, uVol: { value: getVolumeTexture() }, uCam: { value: new THREE.Vector3() },
      uBlend: { value: 1 }, uFrame: { value: 0 },
    },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      precision highp float; precision highp sampler3D;
      uniform sampler2D uPrev; uniform sampler3D uVol;
      uniform vec3 uSunDir, uSunColor, uCam;
      uniform float uBlend, uFrame;
      varying vec2 vUv;
      ${SKYMAP_GLSL}
      ${COVER_GLSL}
      ${atmosphereGLSL()}
      const float RP = 600000.0;         // radius of the cloud layer's curve; small, so clouds dip to the horizon
      const float CB = 1500.0, CT = 3300.0;
      float shell(vec3 ro, vec3 rd, float r) {
        vec3 oc = ro + vec3(0.0, RP, 0.0);
        float b = dot(oc, rd), c = dot(oc, oc) - r * r;
        return -b + sqrt(max(b * b - c, 0.0));
      }
      float density(vec3 p, bool fine) {
        float alt = length(p + vec3(0.0, RP, 0.0)) - RP;
        float h = (alt - CB) / (CT - CB);
        if (h < 0.0 || h > 1.0) return 0.0;
        float cov = cloudCover(p.xz);
        if (cov < 0.01) return 0.0;
        // Flat bases, domed tops that are taller where the cover is thick.
        float prof = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.25 + 0.6 * cov, 0.45 + 0.6 * cov, h));
        vec3 q = p * 0.00037 + vec3(uTime * 0.0021, 0.0, uTime * 0.0008);
        float sh = texture(uVol, q).r;
        float d = sh * prof * (0.55 + 0.7 * cov) - (1.0 - cov) * 0.42 - 0.16;
        if (d <= 0.0) return 0.0;
        if (fine) {
          float e = (1.0 - texture(uVol, q * 4.7 + vec3(0.0, uTime * 0.002, 0.0)).g) * 0.6 + (1.0 - texture(uVol, q * 13.1).g) * 0.4;
          d -= e * 0.34 * (1.0 - smoothstep(0.0, 0.55, d));
        }
        return max(d, 0.0) * 3.4;
      }
      float hg(float mu, float g) { float g2 = g * g; return 0.0795775 * (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * mu, 1.5); }
      float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        vec3 rd = skyDir(vUv);
        vec3 atm = atmosphere(rd);
        vec3 col = atm;
        float trans = 1.0;
        #if STEPS > 0
        vec3 ro = vec3(uCam.x, clamp(uCam.y, 0.0, CB - 50.0), uCam.z);
        float t0 = shell(ro, rd, RP + CB), t1 = min(shell(ro, rd, RP + CT), 90000.0);
        if (t1 > t0) {
          float mu = dot(rd, uSunDir);
          float dt = (t1 - t0) / float(STEPS);
          // Golden-ratio steps through the frames, so a few frames together sample the ray evenly.
          float t = t0 + dt * fract(hash(gl_FragCoord.xy) + uFrame * 0.61803398875);
          vec3 scat = vec3(0.0);
          float wsum = 0.0, wdist = 0.0;
          vec3 sunL = uSunColor * 13.0;
          for (int i = 0; i < STEPS; i++) {
            vec3 p = ro + rd * t;
            float d = density(p, true);
            if (d > 0.001) {
              // Light reaching this point: a short march toward the sun.
              float od = 0.0, ls = 70.0;
              vec3 lp = p;
              for (int j = 0; j < 5; j++) { lp += uSunDir * ls; od += density(lp, false) * ls; ls *= 1.75; }
              od *= 0.015;
              // Beer's law with a cheap stand-in for multiple scattering, so thick cloud stays bright.
              float direct = exp(-od) * (hg(mu, 0.8) * 0.5 + hg(mu, -0.25) * 0.5);
              float multi = exp(-od * 0.3) * 0.07 + exp(-od * 0.06) * 0.014;
              float alt = (length(p + vec3(0.0, RP, 0.0)) - RP - CB) / (CT - CB);
              vec3 amb = mix(vec3(0.3, 0.38, 0.52), vec3(0.6, 0.74, 1.0), clamp(alt * 1.6, 0.0, 1.0)) * 0.26 * vec3(${SKY.amb.map(f3).join(', ')});
              vec3 lum = sunL * (direct + multi) + amb;
              float a = 1.0 - exp(-d * dt * 0.013);
              scat += trans * a * lum;
              wsum += trans * a; wdist += trans * a * t;
              trans *= 1.0 - a;
              if (trans < 0.02) { trans = 0.0; break; }
            }
            t += dt;
          }
          // Distant clouds sink into the haze.
          float far = wsum > 0.0 ? wdist / wsum : 0.0;
          float haze = exp(-far * 0.000038);
          col = atm * trans + mix(atm * (1.0 - trans), scat, haze);
        }
        #else
        // Cheap flat cloud deck for slow machines.
        float tc = (2200.0 - uCam.y) / max(rd.y, 0.02);
        float cv = cloudCover(uCam.xz + rd.xz * tc) * smoothstep(0.0, 0.12, rd.y);
        trans = 1.0 - cv * 0.85;
        col = mix(atm, mix(atm, vec3(0.95, 0.96, 1.0), exp(-tc * 0.00004)), cv * 0.85);
        #endif
        vec4 prev = texture2D(uPrev, vUv);
        gl_FragColor = mix(prev, vec4(col, trans), uBlend);
      }`,
  });
}

export class SkySystem {
  constructor(renderer, opts = {}) {
    this.renderer = renderer;
    const w = opts.width || 1024, h = w / 2;
    const mk = () => {
      const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      t.texture.wrapS = THREE.RepeatWrapping; t.texture.wrapT = THREE.ClampToEdgeWrapping;
      t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter;
      return t;
    };
    this.a = mk(); this.b = mk();
    getNoiseTexture();
    this.mat = skyMapMaterial(opts.steps ?? 16);
    this.quad = new FullScreenQuad(this.mat);
    this.frame = 0;

    // Horizon colours by compass direction, clear of cloud: the fog reads these.
    this.fogRT = new THREE.WebGLRenderTarget(64, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.fogRT.texture.wrapS = THREE.RepeatWrapping;
    this.fogRT.texture.minFilter = this.fogRT.texture.magFilter = THREE.LinearFilter;
    const fogQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { uSunDir: shared.uSunDir },
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform vec3 uSunDir; varying vec2 vUv; ${atmosphereGLSL()}
        void main(){ float az = (vUv.x - 0.5) * 6.2831853; gl_FragColor = vec4(atmosphere(normalize(vec3(cos(az), 0.11, sin(az)))) * 0.92, 1.0); }`,
    }));
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(this.fogRT);
    fogQuad.render(renderer);
    const px = new Uint16Array(64 * 4);
    renderer.readRenderTargetPixels(this.fogRT, 0, 0, 64, 1, px);
    renderer.setRenderTarget(prevRT);
    this.fogColor = new THREE.Color();
    let r = 0, g = 0, b = 0;
    const hf = THREE.DataUtils.fromHalfFloat;
    for (let i = 0; i < 64; i++) { r += hf(px[i * 4]); g += hf(px[i * 4 + 1]); b += hf(px[i * 4 + 2]); }
    this.fogColor.setRGB(r / 64, g / 64, b / 64);
    fogQuad.dispose();
    shared.uFogTex.value = this.fogRT.texture;
    shared.uSkyMap.value = this.a.texture;

    const domeMat = new THREE.ShaderMaterial({
      uniforms: { ...shared },
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
          gl_Position = p.xyww;      // on the far plane: only pixels nothing else covered get shaded
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSkyMap; uniform vec3 uSunDir, uSunColor;
        varying vec3 vDir;
        ${SKYMAP_GLSL}
        ${FOG_GLSL}
        void main() {
          vec3 d = normalize(vDir);
          vec4 s = texture2D(uSkyMap, skyUv(d));
          vec3 c = s.rgb;
          // The sun's disc, dimmed by whatever cloud is in front of it. Bright enough to bloom.
          float mu = dot(d, uSunDir);
          float occ = texture2D(uSkyMap, skyUv(uSunDir)).a;
          c += uSunColor * smoothstep(0.99992, 0.99997, mu) * 60.0 * occ * occ;
          if (d.y < 0.0) c = mix(c, fogColorFor(d) * 0.9, smoothstep(0.0, -0.06, d.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 1000;     // after the opaque scene, so the depth test skips hidden sky
  }

  // Renders the next sky map. `blend` near 1 replaces history (use it to warm up).
  update(camPos, blend = 0.1) {
    const r = this.renderer, prev = r.getRenderTarget();
    const src = this.a, dst = this.b;
    this.mat.uniforms.uPrev.value = src.texture;
    this.mat.uniforms.uCam.value.copy(camPos);
    this.mat.uniforms.uBlend.value = blend;
    this.mat.uniforms.uFrame.value = this.frame++ % 987;
    r.setRenderTarget(dst);
    this.quad.render(r);
    r.setRenderTarget(prev);
    this.a = dst; this.b = src;
    shared.uSkyMap.value = dst.texture;
  }

  // Image-based light from the current sky, for reflections on metal, glass and water.
  environment() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(this.dome.geometry, this.dome.material));
    const pm = new THREE.PMREMGenerator(this.renderer);
    const env = pm.fromScene(s, 0, 0.1, 10).texture;
    pm.dispose();
    return env;
  }
}
