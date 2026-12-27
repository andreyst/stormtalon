// The edge of the calm: a wall of storm standing all round the horizon, flickering with lightning.
// Everything the campaign is fought over lies inside it.
import * as THREE from 'three';
import { shared, FOG_GLSL } from './sky.js';

export function createStormWall(region) {
  const R = 9200, H = 3600;
  const geo = new THREE.CylinderGeometry(R, R, H, 96, 1, true);
  geo.translate(0, H / 2 - 150, 0);
  const tint = new THREE.Vector3(...(region.sky?.tint || [1, 1, 1]));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uSunDir: shared.uSunDir, uSunColor: shared.uSunColor, uFogTex: shared.uFogTex, uTint: { value: tint }, uH: { value: H } },
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise; uniform float uTime, uH; uniform vec3 uSunDir, uSunColor, uTint;
      varying vec3 vP; varying vec2 vUv;
      ${FOG_GLSL}
      float field(vec2 p) { return texture2D(uNoise, p).r * 0.6 + texture2D(uNoise, p * vec2(3.0, 3.1) + 0.37).g * 0.4; }   // whole repeats round the circle: no seam
      void main() {
        float a = vUv.x, y = (vP.y + 150.0) / uH;
        float t = uTime * 0.0022;
        vec2 p = vec2(a * 4.0 + t, y * 0.62 - t * 0.5);
        float n = field(p);
        // Towers and saddles along the top, with a crisp billowing edge.
        float ridge = texture2D(uNoise, vec2(a * 3.0 + t * 0.3, 0.21)).a;
        float top = 0.36 + ridge * 0.42 + (texture2D(uNoise, vec2(a * 13.0 - t, 0.63)).r - 0.5) * 0.2 + (n - 0.5) * 0.07;
        float dens = smoothstep(top, top - 0.05, y);
        if (dens < 0.004) discard;
        // Relief: treat the noise as bulges of cloud and light them from the sun.
        const float e = 0.022;
        vec2 g = vec2(field(p + vec2(e, 0.0)) - n, field(p + vec2(0.0, e)) - n) / e * 0.2;
        vec3 r = normalize(vec3(vP.x, 0.0, vP.z));
        vec3 nrm = normalize(-r - vec3(r.z, 0.0, -r.x) * g.x - vec3(0.0, 1.0, 0.0) * g.y + vec3(0.0, 0.35, 0.0));
        float sun = pow(clamp(dot(nrm, uSunDir) * 0.55 + 0.45, 0.0, 1.0), 1.6);
        float rise = clamp(y / max(top, 0.05), 0.0, 1.0);
        vec3 dark = vec3(0.05, 0.062, 0.085), lit = uSunColor * vec3(0.6, 0.63, 0.69);
        vec3 c = mix(dark, lit, sun * (0.1 + 0.9 * smoothstep(0.3, 1.0, rise)));
        c += vec3(0.05, 0.065, 0.09) * smoothstep(0.3, 1.0, rise);          // sky light on the crowns
        // Rain hanging from the base.
        float streak = texture2D(uNoise, vec2(a * 70.0, y * 0.5 + t * 6.0)).b;
        c = mix(c, dark * (0.6 + streak * 0.5), smoothstep(0.26, 0.02, y) * 0.85);
        // Lightning inside the wall: a stretch of it glows for an instant.
        float sector = floor(a * 40.0), fa = fract(a * 40.0) - 0.5, tick = floor(uTime * 9.0);
        float h = fract(sin(sector * 91.7 + tick * 13.3) * 43758.5453);
        float h2 = fract(sin(sector * 17.3 + tick * 7.1) * 24634.6345);
        float flash = step(0.988, h) * exp(-fa * fa * 30.0) * exp(-pow((rise - 0.25 - h2 * 0.4) * 3.6, 2.0));
        c += vec3(0.7, 0.8, 1.0) * flash * n * n * 2.6;
        c *= uTint;
        vec3 fc = fogColorFor(normalize(vP - cameraPosition));
        c = mix(c, fc, 0.32 * smoothstep(0.4, 0.0, y));
        gl_FragColor = vec4(c, dens * 0.985);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  mesh.name = 'stormwall';
  return mesh;
}
