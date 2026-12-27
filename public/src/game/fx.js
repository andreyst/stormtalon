// Effects: pooled particles (fire, smoke, dust, spray, sparks), tracer streaks, explosion lights,
// and long-lived emitters (burning wrecks, chimneys).
import * as THREE from 'three';
import { shared, FOG_GLSL, COVER_GLSL, CLOUD_SHADE_GLSL } from '../world/sky.js';
import { rng, rand, clamp } from '../util.js';

function atlas() {
  // 2x2: soft blob, ragged smoke puff, hot spark, shock ring.
  const S = 512, H = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d'), r = rng(31337);
  let gr = g.createRadialGradient(128, 128, 0, 128, 128, 126);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.62)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, H, H);
  g.save(); g.beginPath(); g.rect(H, 0, H, H); g.clip();
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.8) * 78, x = H + 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 22 + r() * 40 * (1 - d / 110);
    const v = 150 + Math.floor(r() * 105);
    gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.34)`); gr.addColorStop(0.6, `rgba(${v},${v},${v},0.14)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, 6.3); g.fill();
  }
  g.restore();
  gr = g.createRadialGradient(128, H + 128, 0, 128, H + 128, 120);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, H, H, H);
  gr = g.createRadialGradient(H + 128, H + 128, 60, H + 128, H + 128, 124);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.72, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.9, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(H, H, H, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;      // tile 0 is the canvas's top-left quarter
  return t;
}

class Particles {
  constructor(max, additive, tex) {
    this.max = max; this.n = 0; this.cursor = 0;
    const f = (k) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.life = f(1); this.maxLife = f(1); this.s0 = f(1); this.s1 = f(1);
    this.c0 = f(4); this.c1 = f(3); this.drag = f(1); this.grav = f(1); this.rot = f(1); this.rv = f(1); this.tex = new Uint8Array(max);
    const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);   // xyz + size
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);  // rotation, texture
    geo.setAttribute('aPos', this.aPos); geo.setAttribute('aCol', this.aCol); geo.setAttribute('aMisc', this.aMisc);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uTex: { value: tex } },
      defines: additive ? { ADD: 1 } : {},
      transparent: true, depthWrite: false, fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aPos; attribute vec4 aCol; attribute vec2 aMisc;
        varying vec2 vUv; varying vec4 vCol; varying vec3 vW;
        void main() {
          float c = cos(aMisc.x), s = sin(aMisc.x);
          vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aPos.w;
          vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
          mv.xy += q;
          vW = aPos.xyz;
          vUv = uv * 0.5 + vec2(mod(aMisc.y, 2.0), floor(aMisc.y * 0.5)) * 0.5;
          vCol = aCol;
          // Fade out right in front of the lens instead of filling the screen.
          vCol.a *= smoothstep(1.5, 6.0 + aPos.w * 0.5, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex; uniform vec3 uSunDir;
        varying vec2 vUv; varying vec4 vCol; varying vec3 vW;
        ${COVER_GLSL}
        ${CLOUD_SHADE_GLSL}
        ${FOG_GLSL}
        void main() {
          vec4 t = texture2D(uTex, vUv);
          float a = t.a * vCol.a;
          if (a < 0.003) discard;
          #ifdef ADD
            gl_FragColor = vec4(vCol.rgb * a * (1.0 - fogAmount(length(vW - cameraPosition), cameraPosition.y, 0.0)), 1.0);
          #else
            vec3 c = vCol.rgb * t.rgb * (0.45 + 0.55 * cloudShade(vW));
            gl_FragColor = vec4(applyFog(c, vW - cameraPosition), a);
          #endif
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 21 : 20;
  }

  // o: {x,y,z, vx,vy,vz, life, s0,s1, r,g,b,a, r1,g1,b1 (end colour), drag, grav, rot, rv, tex}
  add(o) {
    let i;
    if (this.n < this.max) i = this.n++; else { i = this.cursor; this.cursor = (this.cursor + 1) % this.max; }
    const p = this.p, v = this.v, c0 = this.c0, c1 = this.c1;
    p[i * 3] = o.x; p[i * 3 + 1] = o.y; p[i * 3 + 2] = o.z;
    v[i * 3] = o.vx || 0; v[i * 3 + 1] = o.vy || 0; v[i * 3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life || 1;
    this.s0[i] = o.s0 || 1; this.s1[i] = o.s1 ?? this.s0[i];
    c0[i * 4] = o.r ?? 1; c0[i * 4 + 1] = o.g ?? 1; c0[i * 4 + 2] = o.b ?? 1; c0[i * 4 + 3] = o.a ?? 1;
    c1[i * 3] = o.r1 ?? c0[i * 4]; c1[i * 3 + 1] = o.g1 ?? c0[i * 4 + 1]; c1[i * 3 + 2] = o.b1 ?? c0[i * 4 + 2];
    this.drag[i] = o.drag || 0; this.grav[i] = o.grav || 0;
    this.rot[i] = o.rot ?? Math.random() * 6.283; this.rv[i] = o.rv || 0; this.tex[i] = o.tex || 0;
  }

  update(dt) {
    const { p, v, life, maxLife, s0, s1, c0, c1, drag, grav, rot, rv, tex } = this;
    const P = this.aPos.array, C = this.aCol.array, M = this.aMisc.array;
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      life[i] -= dt;
      if (life[i] <= 0) {
        // Swap the last live particle into this slot.
        const l = --this.n;
        if (i < l) {
          p[i * 3] = p[l * 3]; p[i * 3 + 1] = p[l * 3 + 1]; p[i * 3 + 2] = p[l * 3 + 2];
          v[i * 3] = v[l * 3]; v[i * 3 + 1] = v[l * 3 + 1]; v[i * 3 + 2] = v[l * 3 + 2];
          life[i] = life[l]; maxLife[i] = maxLife[l]; s0[i] = s0[l]; s1[i] = s1[l];
          c0[i * 4] = c0[l * 4]; c0[i * 4 + 1] = c0[l * 4 + 1]; c0[i * 4 + 2] = c0[l * 4 + 2]; c0[i * 4 + 3] = c0[l * 4 + 3];
          c1[i * 3] = c1[l * 3]; c1[i * 3 + 1] = c1[l * 3 + 1]; c1[i * 3 + 2] = c1[l * 3 + 2];
          drag[i] = drag[l]; grav[i] = grav[l]; rot[i] = rot[l]; rv[i] = rv[l]; tex[i] = tex[l];
          i--;
        }
        continue;
      }
      const k = 1 - life[i] / maxLife[i];
      const d = Math.max(0, 1 - drag[i] * dt);
      v[i * 3] *= d; v[i * 3 + 1] = v[i * 3 + 1] * d - grav[i] * dt; v[i * 3 + 2] *= d;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      rot[i] += rv[i] * dt;
      P[w * 4] = p[i * 3]; P[w * 4 + 1] = p[i * 3 + 1]; P[w * 4 + 2] = p[i * 3 + 2];
      P[w * 4 + 3] = s0[i] + (s1[i] - s0[i]) * (1 - (1 - k) * (1 - k));
      C[w * 4] = c0[i * 4] + (c1[i * 3] - c0[i * 4]) * k;
      C[w * 4 + 1] = c0[i * 4 + 1] + (c1[i * 3 + 1] - c0[i * 4 + 1]) * k;
      C[w * 4 + 2] = c0[i * 4 + 2] + (c1[i * 3 + 2] - c0[i * 4 + 2]) * k;
      // Quick fade in, long fade out.
      C[w * 4 + 3] = c0[i * 4 + 3] * Math.min(1, k * 12) * (1 - k) * (1 - k * k * 0.5) * 1.35;
      M[w * 2] = rot[i]; M[w * 2 + 1] = tex[i];
      w++;
    }
    this.cursor = 0;
    this.geo.instanceCount = w;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aMisc.needsUpdate = true;
    if (w) { this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, w * 4); this.aCol.clearUpdateRanges(); this.aCol.addUpdateRange(0, w * 4); this.aMisc.clearUpdateRanges(); this.aMisc.addUpdateRange(0, w * 2); }
  }
}

// Bright streaks for bullets and beams: a camera-facing ribbon from tail to head.
class Streaks {
  constructor(max) {
    this.max = max;
    const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);   // head xyz + width
    this.aB = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);   // tail xyz
    this.aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aA', this.aA); geo.setAttribute('aB', this.aB); geo.setAttribute('aC', this.aC);
    geo.instanceCount = 0;
    this.geo = geo; this.n = 0;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */ `
        attribute vec4 aA; attribute vec3 aB; attribute vec3 aC;
        varying vec2 vUv; varying vec3 vC;
        void main() {
          vec3 axis = aA.xyz - aB;
          vec3 mid = mix(aB, aA.xyz, uv.y);
          vec3 side = normalize(cross(axis, cameraPosition - mid));
          // Never thinner than a pixel or so, so distant fire stays visible.
          float w = max(aA.w, length(cameraPosition - mid) * 0.0011);
          vec3 p = mid + side * position.x * w;
          vUv = uv; vC = aC;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vC;
        void main() {
          float x = abs(vUv.x - 0.5) * 2.0;
          float core = (1.0 - x * x) * smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);
          gl_FragColor = vec4(vC * core + vec3(1.0) * pow(1.0 - x, 6.0) * vUv.y * 0.6, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22;
  }
  begin() { this.n = 0; }
  add(hx, hy, hz, tx, ty, tz, w, r, g, b) {
    if (this.n >= this.max) return;
    const i = this.n++, A = this.aA.array, B = this.aB.array, C = this.aC.array;
    A[i * 4] = hx; A[i * 4 + 1] = hy; A[i * 4 + 2] = hz; A[i * 4 + 3] = w;
    B[i * 3] = tx; B[i * 3 + 1] = ty; B[i * 3 + 2] = tz;
    C[i * 3] = r; C[i * 3 + 1] = g; C[i * 3 + 2] = b;
  }
  end() { this.geo.instanceCount = this.n; this.aA.needsUpdate = this.aB.needsUpdate = this.aC.needsUpdate = true; }
}

export class FX {
  constructor(scene, quality) {
    const tex = atlas();
    const k = quality.trees < 0.5 ? 0.4 : 1;
    this.k = k;
    this.fire = new Particles(Math.round(5000 * k), true, tex);
    this.smoke = new Particles(Math.round(5000 * k), false, tex);
    this.streaks = new Streaks(1400);
    scene.add(this.smoke.mesh, this.fire.mesh, this.streaks.mesh);
    this.lights = [];
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffaa55, 0, 0, 2); l.userData.t = 0; scene.add(l); this.lights.push(l); }
    this.emitters = [];
    this.shake = 0;
    this.cam = new THREE.Vector3();
  }

  flashLight(x, y, z, power, range, r = 1, g = 0.62, b = 0.3) {
    let best = this.lights[0];
    for (const l of this.lights) if (l.userData.t < best.userData.t) best = l;
    best.position.set(x, y, z); best.color.setRGB(r, g, b);
    best.userData.t = 1; best.userData.p = power; best.distance = range;
  }

  // How much the camera should feel a blast at this distance.
  kick(x, y, z, power) {
    const d = Math.hypot(x - this.cam.x, y - this.cam.y, z - this.cam.z);
    this.shake = Math.min(1.6, this.shake + power * 30 / (30 + d));
  }

  spark(x, y, z, n = 6, r = 3, g = 1.8, b = 0.7, speed = 28) {
    for (let i = 0; i < n * this.k + 1; i++) {
      this.fire.add({ x, y, z, vx: rand(-1, 1) * speed, vy: rand(-0.3, 1) * speed, vz: rand(-1, 1) * speed, life: rand(0.15, 0.5), s0: rand(0.35, 0.8), s1: 0.1, r, g, b, a: 1, grav: 30, drag: 1.5, tex: 2 });
    }
  }

  puff(x, y, z, size, grey = 0.5, life = 1.6, up = 3) {
    this.smoke.add({ x, y, z, vx: rand(-1, 1) * 2, vy: up + rand(0, 2), vz: rand(-1, 1) * 2, life: life * rand(0.7, 1.3), s0: size * 0.5, s1: size * 2.2, r: grey, g: grey, b: grey, a: 0.5, drag: 0.8, rv: rand(-0.5, 0.5), tex: 1 });
  }

  dust(x, y, z, size, n = 4) {
    for (let i = 0; i < n; i++) {
      this.smoke.add({ x: x + rand(-1, 1) * size * 0.5, y: y + rand(0, 0.5), z: z + rand(-1, 1) * size * 0.5, vx: rand(-1, 1) * size, vy: rand(1, 3.5), vz: rand(-1, 1) * size, life: rand(1.2, 2.6), s0: size * 0.6, s1: size * 3, r: 0.62, g: 0.54, b: 0.42, a: 0.38, drag: 1.6, rv: rand(-0.4, 0.4), tex: 1 });
    }
  }

  splash(x, z, size) {
    const n = Math.ceil(6 * this.k);
    for (let i = 0; i < n; i++) {
      this.smoke.add({ x: x + rand(-1, 1) * size * 0.3, y: 0.2, z: z + rand(-1, 1) * size * 0.3, vx: rand(-1, 1) * size * 1.2, vy: rand(4, 9) * Math.sqrt(size), vz: rand(-1, 1) * size * 1.2, life: rand(0.7, 1.4), s0: size * 0.5, s1: size * 2.4, r: 0.92, g: 0.95, b: 0.97, a: 0.6, grav: 12, drag: 0.6, tex: 1 });
    }
    this.smoke.add({ x, y: 0.15, z, life: 1.6, s0: size, s1: size * 7, r: 0.95, g: 0.97, b: 1, a: 0.35, tex: 3, rv: 0 });
  }

  muzzle(x, y, z, dx, dy, dz, size, r = 3.2, g = 2.0, b = 0.8) {
    this.fire.add({ x: x + dx * size * 0.6, y: y + dy * size * 0.6, z: z + dz * size * 0.6, vx: dx * 12, vy: dy * 12, vz: dz * 12, life: 0.07, s0: size * 2.2, s1: size * 3.2, r, g, b, a: 1, tex: 2 });
    this.fire.add({ x: x + dx * size * 1.6, y: y + dy * size * 1.6, z: z + dz * size * 1.6, vx: dx * 30, vy: dy * 30, vz: dz * 30, life: 0.06, s0: size * 1.3, s1: size * 2, r, g, b, a: 0.8, tex: 0 });
  }

  // size: about the blast radius in metres. kind: 'ground' | 'air' | 'water'.
  explode(x, y, z, size, kind = 'ground') {
    const k = this.k, F = this.fire, S = this.smoke;
    // A burst right in front of the camera would white out the whole view: draw the close ones smaller.
    const dc = Math.hypot(x - this.cam.x, y - this.cam.y, z - this.cam.z);
    if (dc < size * 8) size *= Math.max(0.3, dc / (size * 8));
    F.add({ x, y, z, life: 0.16, s0: size * 3, s1: size * 7, r: 4, g: 3, b: 1.9, a: 1, tex: 0 });
    F.add({ x, y, z, life: 0.5, s0: size * 0.8, s1: size * 7, r: 1.6, g: 1.2, b: 0.8, a: 0.55, tex: 3 });
    const nf = Math.ceil((5 + size * 0.9) * k);
    for (let i = 0; i < nf; i++) {
      const a = rand(6.283), e = rand(-0.2, 1), sp = rand(0.3, 1) * size * 2.2;
      F.add({ x: x + rand(-1, 1) * size * 0.3, y: y + rand(0, 1) * size * 0.3, z: z + rand(-1, 1) * size * 0.3, vx: Math.cos(a) * sp, vy: e * sp + size * 0.5, vz: Math.sin(a) * sp, life: rand(0.45, 1.0), s0: size * rand(0.6, 1.1), s1: size * rand(1.6, 2.6), r: 3.4, g: 1.5, b: 0.42, r1: 0.5, g1: 0.1, b1: 0.02, a: 0.95, drag: 2.4, rv: rand(-1, 1), tex: 1 });
    }
    const ns = Math.ceil((4 + size * 0.6) * k);
    for (let i = 0; i < ns; i++) {
      const a = rand(6.283), sp = rand(0.2, 1) * size * 1.2, g0 = rand(0.06, 0.2);
      S.add({ x: x + rand(-1, 1) * size * 0.4, y: y + rand(0, 1) * size * 0.5, z: z + rand(-1, 1) * size * 0.4, vx: Math.cos(a) * sp, vy: rand(1.5, 5) + size * 0.25, vz: Math.sin(a) * sp, life: rand(2.2, 5) * (0.7 + size * 0.04), s0: size * 0.9, s1: size * rand(3, 4.6), r: g0, g: g0, b: g0, r1: 0.42, g1: 0.42, b1: 0.44, a: 0.78, drag: 0.9, grav: -0.6, rv: rand(-0.3, 0.3), tex: 1 });
    }
    const nk = Math.ceil((6 + size) * k);
    for (let i = 0; i < nk; i++) {
      const a = rand(6.283), e = rand(0.1, 1), sp = rand(0.5, 1) * (18 + size * 3);
      F.add({ x, y, z, vx: Math.cos(a) * sp, vy: e * sp, vz: Math.sin(a) * sp, life: rand(0.5, 1.3), s0: rand(0.3, 0.7) + size * 0.04, s1: 0.08, r: 3.5, g: 1.9, b: 0.6, a: 1, grav: 26, drag: 0.7, tex: 2 });
    }
    if (kind === 'ground') this.dust(x, y, z, size * 0.9, Math.ceil(5 * k));
    if (kind === 'water') this.splash(x, z, size * 0.9);
    this.flashLight(x, y + size * 0.3, z, 160 * size, 30 + size * 12);
    this.kick(x, y, z, size * 0.09);
  }

  // A burning or smoking spot that keeps producing particles. Returns a handle with .dead to stop it.
  emitter(o) { const e = { t: 0, acc: 0, dead: false, life: Infinity, rate: 6, size: 3, fire: true, smoke: true, ...o }; this.emitters.push(e); return e; }

  update(dt, camPos) {
    this.cam.copy(camPos);
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const e = this.emitters[i];
      e.t += dt;
      if (e.dead || e.t > e.life) { this.emitters.splice(i, 1); continue; }
      if (e.follow) { e.x = e.follow.x; e.y = e.follow.y + (e.dy || 0); e.z = e.follow.z; }
      const d2 = (e.x - camPos.x) ** 2 + (e.z - camPos.z) ** 2;
      if (d2 > 2600 * 2600) continue;
      e.acc += dt * e.rate * (d2 > 900 * 900 ? 0.4 : 1) * this.k;
      const fade = e.life === Infinity ? 1 : clamp((e.life - e.t) / (e.life * 0.4), 0, 1);
      while (e.acc >= 1) {
        e.acc -= 1;
        const s = e.size;
        if (e.fire && fade > 0.3) this.fire.add({ x: e.x + rand(-1, 1) * s * 0.4, y: e.y + rand(0, s * 0.3), z: e.z + rand(-1, 1) * s * 0.4, vx: rand(-1, 1), vy: rand(2, 5) + s * 0.4, vz: rand(-1, 1), life: rand(0.5, 1.1), s0: s * rand(0.7, 1.2), s1: s * 0.4, r: 3, g: 1.25, b: 0.3, r1: 0.6, g1: 0.1, b1: 0.02, a: 0.8 * fade, drag: 0.5, rv: rand(-1, 1), tex: 1 });
        if (e.smoke) {
          const g = e.grey ?? rand(0.05, 0.16);
          this.smoke.add({ x: e.x + rand(-1, 1) * s * 0.3, y: e.y + s * 0.5, z: e.z + rand(-1, 1) * s * 0.3, vx: rand(-0.5, 0.5) + 2.2, vy: rand(3, 6) + s * 0.3, vz: rand(-0.5, 0.5) + 0.8, life: rand(3, 6) * (e.tall || 1), s0: s * 0.9, s1: s * rand(3.5, 6), r: g, g: g, b: g, r1: 0.4, g1: 0.4, b1: 0.42, a: (e.alpha ?? 0.6) * fade, drag: 0.25, rv: rand(-0.25, 0.25), tex: 1 });
        }
      }
    }
    this.fire.update(dt);
    this.smoke.update(dt);
    for (const l of this.lights) {
      if (l.userData.t > 0) { l.userData.t -= dt * 4.5; l.intensity = Math.max(0, l.userData.t) ** 2 * l.userData.p; } else l.intensity = 0;
    }
    this.shake = Math.max(0, this.shake - dt * (1.6 + this.shake * 2));
  }
}
