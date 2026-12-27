// Renderer, lights, shadows and post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SUN_DIR, SUN_COLOR, shared, SkySystem, SKY } from './world/sky.js';

// px: the most pixels to draw (0: no limit). small: 1 uses the half-size model textures.
export const QUALITY = {
  low:    { ratio: 1,    shadow: 0,    bloom: false, msaa: 0, trees: 0.4,  sky: 256,  steps: 0,  tex: 512,  far: 12000, px: 0,     small: 1 },
  phone:  { ratio: 2,    shadow: 2048, bloom: true,  msaa: 0, trees: 0.55, sky: 512,  steps: 12, tex: 512,  far: 30000, px: 1.5e6, small: 1 },
  medium: { ratio: 1.25, shadow: 2048, bloom: true,  msaa: 2, trees: 0.7,  sky: 512,  steps: 12, tex: 512,  far: 30000, px: 0,     small: 0 },
  high:   { ratio: 1.5,  shadow: 4096, bloom: true,  msaa: 4, trees: 1,    sky: 1024, steps: 16, tex: 1024, far: 40000, px: 0,     small: 0 },
};

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uHurt: { value: 0 }, uFlash: { value: 0 }, uBoost: { value: 0 }, uSat: { value: 1.06 }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uHurt, uFlash, uBoost, uSat, uTime;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      // A little lens fringing, more when boosting.
      float ab = 0.0006 + uBoost * 0.006;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv - d * ab * r2 * 4.0).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv + d * ab * r2 * 4.0).b;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c *= 1.0 - r2 * 0.42;
      // Fine grain hides banding in the sky.
      c += (fract(sin(dot(gl_FragCoord.xy + uTime * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012 * (0.3 + l);
      c = mix(c, vec3(0.9, 0.05, 0.02) * (0.4 + l), uHurt * smoothstep(0.05, 0.5, r2) * 0.85);
      c += vec3(1.0, 0.95, 0.85) * uFlash;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createView(canvas, qualityName, region) {
  const q = { ...(QUALITY[qualityName] || QUALITY.high) };
  // Any single setting can be overridden from the address bar for testing, e.g. ?quality=high&sky=512.
  { const P = new URLSearchParams(location.search); for (const k in q) if (typeof q[k] === 'number' && P.has(k)) q[k] = Number(P.get(k)); }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  const ratio = () => Math.min(window.devicePixelRatio || 1, q.ratio, q.px ? Math.sqrt(q.px / (window.innerWidth * window.innerHeight)) : 9);
  renderer.setPixelRatio(ratio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = region.exposure ?? 1.0;
  renderer.shadowMap.enabled = q.shadow > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;      // count a whole frame, not just its last pass

  SUN_DIR.set(...region.sun).normalize();
  SUN_COLOR.setRGB(...region.sunColor);
  shared.uCover.value = region.cover ?? 0.5;
  Object.assign(SKY, { rayleigh: 2.5, turbidity: 2.4, mie: 0.004, tint: [1, 1, 1], amb: [1, 1, 1] }, region.sky || {});

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.7, q.far);
  camera.position.set(0, 80, 2600);

  const sky = new SkySystem(renderer, { width: q.sky, steps: q.steps });
  scene.add(sky.dome);
  for (let i = 0; i < 24; i++) sky.update(camera.position, i === 0 ? 1 : 0.25);
  scene.environment = sky.environment();
  scene.environmentIntensity = 0.9;
  // Plain three.js fog for the few materials that do not use the shared height fog.
  scene.fog = new THREE.FogExp2(sky.fogColor, 0.00012);

  const sun = new THREE.DirectionalLight(SUN_COLOR, region.sunPower ?? 3.4);
  sun.position.copy(SUN_DIR).multiplyScalar(600);
  scene.add(sun, sun.target);

  let SH = 230;
  if (q.shadow) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    const c = sun.shadow.camera;
    c.left = -SH; c.right = SH; c.top = SH; c.bottom = -SH; c.near = 50; c.far = 3000;
    c.updateProjectionMatrix();
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.5;
  }

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (q.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.6, 1.0);
    composer.addPass(bloom);
  }
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  // Resolution scale, lowered at run time when frames come too slowly (see main.js).
  let scale = 1;
  function setScale(k) { if (Math.abs(k - scale) > 0.01) { scale = k; resize(); } }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(ratio() * scale);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Keep the shadow box around the action, moving in whole texels so shadows do not crawl.
  const lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize();
  const lightUp = new THREE.Vector3().crossVectors(SUN_DIR, lightRight).normalize();
  const f = new THREE.Vector3();
  // `half` is the half-width of the shadowed box: small on foot for crisp shadows, wide in flight.
  function focusShadow(point, half = 230) {
    if (!q.shadow) return;
    if (Math.abs(half - SH) > SH * 0.04) {
      SH = half;
      const c = sun.shadow.camera;
      c.left = -SH; c.right = SH; c.top = SH; c.bottom = -SH;
      c.updateProjectionMatrix();
    }
    const texel = (SH * 2) / q.shadow;
    const r = Math.round(point.dot(lightRight) / texel) * texel, u = Math.round(point.dot(lightUp) / texel) * texel, d = point.dot(SUN_DIR);
    f.set(0, 0, 0).addScaledVector(lightRight, r).addScaledVector(lightUp, u).addScaledVector(SUN_DIR, d);
    sun.target.position.copy(f);
    sun.position.copy(f).addScaledVector(SUN_DIR, 1500);
    sun.target.updateMatrixWorld();
  }

  return {
    renderer, scene, camera, composer, grade: grade.uniforms, sun, sky, quality: q, focusShadow, resize, setScale, get scale() { return scale; },
    render(time) {
      renderer.info.reset();
      shared.uTime.value = time;
      grade.uniforms.uTime.value = time % 10;
      sky.update(camera.position);
      composer.render();
    },
  };
}
