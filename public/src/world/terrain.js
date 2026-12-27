// Terrain mesh: photo-scanned ground layers blended per pixel by height, slope, tree cover and
// noise, lit with detail normals, hill shadows baked from the sun and moving cloud shadows.
import * as THREE from 'three';
import { heights, padWeight, forest, sunShade, GRID, CELL, HALF, WORLD } from './height.js';
import { getNoiseTexture } from './sky.js';
import { patchLit } from './lit.js';

const LAYERS = ['grass', 'forest', 'rock', 'crag', 'sand', 'concrete', 'dirt'];

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + url)); i.src = url; });
}

// All ground layers in two array textures (colour, normal), so the shader needs only two samplers.
export async function loadGroundTextures(size = 1024) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const make = async (kind, srgb) => {
    const data = new Uint8Array(size * size * 4 * LAYERS.length);
    const imgs = await Promise.all(LAYERS.map((n) => loadImage(`assets/tex/${n}_${kind}_${size}.jpg`)));
    imgs.forEach((img, i) => { g.drawImage(img, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); });
    const t = new THREE.DataArrayTexture(data, size, size, LAYERS.length);
    t.format = THREE.RGBAFormat;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { color: await make('c', true), normal: await make('n', false) };
}

export function createTerrain(tex, region) {
  const N = GRID + 1;
  const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), aux = new Float32Array(N * N * 3);
  const H = (i, j) => heights[Math.min(GRID, Math.max(0, j)) * N + Math.min(GRID, Math.max(0, i))];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    pos[k * 3] = -HALF + i * CELL; pos[k * 3 + 1] = heights[k]; pos[k * 3 + 2] = -HALF + j * CELL;
    const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), ny = 2 * CELL;
    const l = Math.hypot(nx, ny, nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
    aux[k * 3] = padWeight[k]; aux[k * 3 + 1] = forest[k]; aux[k * 3 + 2] = sunShade[k] / 255;
  }
  const idx = new Uint32Array(GRID * GRID * 6);
  let q = 0;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
    if (heights[a] < -55 && heights[b] < -55 && heights[c] < -55 && heights[d] < -55) continue;   // deep sea floor: never seen
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aAux', new THREE.BufferAttribute(aux, 3));
  geo.setIndex(new THREE.BufferAttribute(idx.subarray(0, q), 1));
  geo.computeBoundingSphere();

  const tint = region.tint || {};
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uTexC: { value: tex.color }, uTexN: { value: tex.normal },
      uGrassTint: { value: new THREE.Vector3(...(tint.grass || [1, 1, 1])) },
      uRockTint: { value: new THREE.Vector3(...(tint.rock || [1, 1, 1])) },
      uSandTint: { value: new THREE.Vector3(...(tint.sand || [1, 1, 1])) },
      uSnowLine: { value: region.snowLine ?? 400 },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aAux;\nvarying vec3 vWN; varying vec3 vAux;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWN = normal; vAux = aAux;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uTexC, uTexN;
        uniform vec3 uGrassTint, uRockTint, uSandTint;
        uniform float uSnowLine;
        varying vec3 vWN; varying vec3 vAux;
        vec3 terrN; float terrRough;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          vec3 wp = vWPos;
          vec3 Ng = normalize(vWN);
          float dist = length(cameraPosition - wp);
          vec4 nA = texture2D(uNoise, wp.xz * 0.0031) * 0.6 + texture2D(uNoise, vec2(wp.x * 0.6 + wp.z * 0.8, wp.z * 0.6 - wp.x * 0.8) * 0.0113).gbar * 0.4;
          vec4 nB = texture2D(uNoise, wp.xz * 0.027);
          float slope = 1.0 - Ng.y;
          float h = wp.y + (nB.r - 0.5) * 4.0;
          float farMix = smoothstep(25.0, 240.0, dist);
          float nearFade = 1.0 - smoothstep(120.0, 420.0, dist);
          vec2 uvN = wp.xz * 0.19, uvF = vec2(wp.x * 0.8 + wp.z * 0.6, wp.z * 0.8 - wp.x * 0.6) * 0.021;

          // Layer weights.
          float wRock = smoothstep(0.17, 0.33, slope + (nB.a - 0.5) * 0.12);
          float wSand = (1.0 - smoothstep(2.4, 6.2, h)) * (1.0 - wRock * 0.7);
          float wForest = smoothstep(0.15, 0.6, vAux.y + (nB.g - 0.5) * 0.35) * (1.0 - wRock);
          float wPad = smoothstep(0.4, 0.62, vAux.x + (nB.g - 0.5) * 0.25);
          float wDirt = max(smoothstep(0.04, 0.3, vAux.x) * 0.85, smoothstep(0.68, 0.82, nA.a) * 0.5) * (1.0 - wRock);

          // Grass: two scales so it neither tiles from the air nor blurs underfoot.
          vec3 grass = mix(texture(uTexC, vec3(uvN, 0.0)).rgb, texture(uTexC, vec3(uvF, 0.0)).rgb, farMix * 0.85);
          grass *= uGrassTint * mix(vec3(0.72, 0.82, 0.62), vec3(1.18, 1.12, 0.9), nA.r);
          grass = mix(grass, grass * vec3(1.25, 1.12, 0.7), smoothstep(0.55, 0.85, nA.g) * 0.55);
          vec3 leaf = texture(uTexC, vec3(wp.xz * 0.11, 1.0)).rgb * vec3(0.62, 0.8, 0.5);
          vec3 dirt = texture(uTexC, vec3(wp.xz * 0.16, 6.0)).rgb;
          vec3 ground = mix(grass, leaf, wForest * 0.85);
          ground = mix(ground, dirt, wDirt);

          // Rock: projected from the sides on steep faces, with an aerial-scale layer for the distance.
          vec3 bw = Ng * Ng;
          vec3 rockN = (texture(uTexC, vec3(wp.zy * 0.085, 2.0)).rgb * bw.x + texture(uTexC, vec3(wp.xy * 0.085, 2.0)).rgb * bw.z + texture(uTexC, vec3(wp.xz * 0.085, 2.0)).rgb * bw.y) / (bw.x + bw.y + bw.z);
          vec3 crag = texture(uTexC, vec3(wp.xz * 0.0071, 3.0)).rgb;
          vec3 rock = mix(rockN, crag * 1.05, 0.25 + 0.6 * farMix) * uRockTint * mix(0.8, 1.15, nA.b);
          // Moss creeps over the gentler rock.
          rock = mix(rock, rock * vec3(0.62, 0.8, 0.42), smoothstep(0.5, 0.2, slope) * smoothstep(0.4, 0.7, nB.b) * 0.6);

          vec3 sand = mix(texture(uTexC, vec3(uvN * 0.7, 4.0)).rgb, texture(uTexC, vec3(uvF, 4.0)).rgb, farMix * 0.8) * uSandTint * vec3(1.06, 1.0, 0.9);
          vec3 conc = texture(uTexC, vec3(wp.xz * 0.09, 5.0)).rgb * mix(1.25, 1.75, nB.r);
          vec2 slab = abs(fract(wp.xz / 12.0) - 0.5);
          conc *= 1.0 - 0.5 * smoothstep(0.488, 0.498, max(slab.x, slab.y)) * nearFade;

          vec3 c = mix(ground, sand, wSand);
          c = mix(c, rock, wRock);
          c = mix(c, conc, wPad);
          float snow = smoothstep(uSnowLine, uSnowLine + 45.0, h) * (1.0 - smoothstep(0.35, 0.6, slope));
          c = mix(c, vec3(0.86, 0.9, 0.95), snow);
          // Wet sand at the waterline, then sea-bed tones under water.
          float wet = smoothstep(1.4, 0.1, wp.y);
          c *= mix(vec3(1.0), vec3(0.55, 0.52, 0.5), wet * 0.8);
          c = mix(c, vec3(0.2, 0.3, 0.26) * (0.5 + nB.r), smoothstep(-1.0, -14.0, wp.y) * 0.8);
          diffuseColor.rgb = c;

          // Detail normals, tangent frame of a top-down projection.
          vec3 dn = texture(uTexN, vec3(uvN, 0.0)).xyz * 2.0 - 1.0;
          vec3 dnF = texture(uTexN, vec3(uvF, 0.0)).xyz * 2.0 - 1.0;
          vec3 dr = texture(uTexN, vec3(wp.xz * 0.085, 2.0)).xyz * 2.0 - 1.0;
          vec3 dc = texture(uTexN, vec3(wp.xz * 0.0071, 3.0)).xyz * 2.0 - 1.0;
          vec3 ds = texture(uTexN, vec3(uvN * 0.7, 4.0)).xyz * 2.0 - 1.0;
          vec3 dp = texture(uTexN, vec3(wp.xz * 0.09, 5.0)).xyz * 2.0 - 1.0;
          vec2 bump = mix(dn.xy * nearFade + dnF.xy * 0.6, ds.xy * 0.7 * nearFade, wSand);
          bump = mix(bump, dr.xy * 1.1 * nearFade + dc.xy * 1.4, wRock);
          bump = mix(bump, dp.xy * 0.6 * nearFade, wPad);
          terrN = normalize(Ng + vec3(bump.x, 0.0, -bump.y) * 0.75);
          terrRough = mix(0.93, 0.55, wet * (1.0 - wRock));
          terrRough = mix(terrRough, 0.8, wPad);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = terrRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(terrN, 0.0)).xyz);');
    patchLit(sh, ' * vAux.z');
  };
  mat.customProgramCacheKey = () => 'terrain';
  getNoiseTexture();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

export { WORLD };
