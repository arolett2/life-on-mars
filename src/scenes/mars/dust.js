// Dust on everything that has stood outside for years: a coat on what looks up, runs on the walls, a drift against the foot. Works on copies of the materials, so other scenes keep theirs.
import { cloneMaterial } from '../../core/shading.js';

const PARS = `varying vec3 vDw; varying float vDg; uniform float uDusty;
float dh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dh(i), dh(i + vec2(1., 0.)), f.x), mix(dh(i + vec2(0., 1.)), dh(i + vec2(1., 1.)), f.x), f.y); }
`;
const MAIN = `
{ vec3 dW = inverseTransformDirection(normal, viewMatrix); float side = abs(dW.x) > abs(dW.z) ? vDw.z : vDw.x, dd = length(vViewPosition), fine = 1. - smoothstep(12., 40., dd);
  float a = dn(vDw.xz * 1.7 + vDw.y * .9) * .6 + dn(vDw.xz * 6.3 + vDw.y * 4.) * .4, g = mix(.5, dn(vDw.xz * 34. + vDw.y * 29.), fine), run = dn(vec2(side * 7., vDw.y * .55)) * .6 + dn(vec2(side * 23., vDw.y * 1.3)) * .4;
  float up = smoothstep(.10, .92, dW.y + (a - .5) * .55 + (g - .5) * .22) * .80, veil = (.10 + .42 * smoothstep(.42, .80, run)) * step(-.3, dW.y), foot = exp(-max(vDg, 0.) * 3.2) * (.50 + .5 * a) + (1. - smoothstep(.02, .20, vDg + (a - .5) * .16 + (g - .5) * .03)) * .8;
  float k = clamp(max(max(up, veil), foot) * uDusty, 0., .93); vec3 dc = vec3(.300, .182, .110) * (.82 + .26 * a + .12 * g);
  diffuseColor.rgb = mix(diffuseColor.rgb, dc, k); roughnessFactor = mix(roughnessFactor, .96, k);
  #ifdef STANDARD
  metalnessFactor *= 1. - k;
  #endif
  #ifdef USE_NORMALMAP_TANGENTSPACE
  normal = normalize(mix(normal, nonPerturbedNormal, k * .6));
  #endif
}`;
export function createDust(T) {
  const copies = new Map();
  const make = (m, amount) => { const key = m.uuid + '|' + amount; if (copies.has(key)) return copies.get(key); const c = cloneMaterial(m), prev = c.onBeforeCompile, pk = c.customProgramCacheKey?.bind(c);
    c.onBeforeCompile = function (s, r) { prev?.call(this, s, r); s.uniforms.tH = T.uniforms.tH; s.uniforms.uDusty = { value: amount };
      if (!s.fragmentShader.includes('#include <normal_fragment_maps>')) return;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDw; varying float vDg; uniform highp sampler2D tH;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        vDw = (modelMatrix * w).xyz; vDg = vDw.y - texelFetch(tH, ivec2(clamp(vDw.xz + 800.5, 0., 1600.)), 0).r; }`);
      s.fragmentShader = s.fragmentShader.replace('void main() {', PARS + 'void main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + MAIN); };
    c.customProgramCacheKey = () => 'dusty|' + (pk ? pk() : ''); copies.set(key, c); return c; };
  return { coat(root, amount = 1) { root.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && !o.material.transparent && !/^(emissive|glass)/.test(o.material.name || '')) o.material = make(o.material, amount); }); }, dispose() { copies.forEach((m) => m.dispose()); } };
}
