// Makes three.js's standard lit materials take part in the world: moving cloud shadows on
// sunlight, and the same height fog (coloured by the sky) that the terrain and sea use.
import * as THREE from 'three';
import { shared, COVER_GLSL, CLOUD_SHADE_GLSL, FOG_GLSL } from './sky.js';

const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= sunShade;')
  .replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight );\n\t\tdirectLight.color *= sunShade;');

// Call from inside an onBeforeCompile. `shade` is extra GLSL multiplied into the sunlight.
export function patchLit(sh, shade = '') {
  Object.assign(sh.uniforms, { uNoise: shared.uNoise, uTime: shared.uTime, uCover: shared.uCover, uSunDir: shared.uSunDir, uFogTex: shared.uFogTex });
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
    .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
      vec4 wpL = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wpL = instanceMatrix * wpL;
      #endif
      vWPos = (modelMatrix * wpL).xyz;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nuniform vec3 uSunDir;\n${COVER_GLSL}\n${CLOUD_SHADE_GLSL}\n${FOG_GLSL}\nfloat sunShade = 1.0;`)
    .replace('#include <lights_fragment_begin>', `sunShade = cloudShade(vWPos)${shade};\n${LIGHTS}`)
    .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWPos - cameraPosition);');
}

const done = new WeakSet();
export function lit(material) {
  if (!material || done.has(material) || !material.isMeshStandardMaterial) return material;
  done.add(material);
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); patchLit(sh); };
  const key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => 'lit' + key;
  return material;
}

// Apply to every material under an object (a loaded model).
export function litAll(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material.forEach(lit); else lit(o.material);
  });
  return root;
}
