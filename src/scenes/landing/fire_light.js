// The light of the fire on the ship herself (used by vessel.js). The gas is worked out, not lit, so no lamp stands for it: every surface asks how it lies to the ring of torn gas round the rim of the shield, to the sheet beside it and to the bright knot behind the nose, and the answer shivers with the same gas.
// Outside a fire it costs one comparison.
import * as THREE from 'three';
import { load } from '../../lib/space/common.js';
let shared = null; // one ship burns at a time, and the two that are ever built share the cloth and paint of the library: so there is one light, and a material learns it once
export function fireLight() { return (shared ||= make()); }
function make() {
  const u = { uFLi: { value: new THREE.Matrix4() }, uFLs: { value: new THREE.Vector3() }, uFLk: { value: new THREE.Vector3() }, uFLt: { value: 0 }, uFLe: { value: 0.2 }, uFLn: { value: load('noise3.bin').tex } };
  const VS = '\n#ifdef USE_INSTANCING\nvFLp = (uFLi * modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\nvFLp = (uFLi * modelMatrix * vec4(transformed, 1.)).xyz;\n#endif\n';
  const HEAD = `varying vec3 vFLp; uniform mat4 uFLi; uniform vec3 uFLs, uFLk; uniform float uFLt, uFLe; uniform highp sampler3D uFLn;
vec3 fireOn(vec3 n){ vec3 p = vFLp; float r = length(p.xz), h = max(p.y, 0.); vec2 e = p.xz / max(r, 1e-3);
  vec3 a = texture(uFLn, vec3(e * (.30 + .012 * r) + .5, h * .016 + r * .045 - uFLt * 1.5)).rgb, b = texture(uFLn, vec3(p.xz * .085 + .2, h * .03 + r * .06 - uFLt * 2.9)).rgb; float shiver = .30 + .85 * a.b * a.b + .85 * (b.b - .4) + .30 * a.r;
  vec3 l = vec3(e.x * 11.6, 2.2, e.y * 11.6) - p; float dd = dot(l, l), ring = max(dot(n, l) / sqrt(dd) * .92 + .08, 0.) * 26. / (9. + dd);
  float gap = 11. - .17 * h + uFLe * h * e.y - r, side = max(dot(n, vec3(e.x, -.25, e.y)) * .9 + .1, 0.) * (exp(-h * .16) + .10) * 42. / (30. + gap * gap); // the wind leans the sheet over: on one side it comes close, on the other it leaves her in the dark
  float up = max(n.y * .8 + .2, 0.) * smoothstep(9., 25., p.y) * (.4 + .9 * b.r);
  return uFLs * (ring + side) * max(shiver, .05) + uFLk * up; }
`;
  const done = new WeakSet();
  function on(m) { if (!m || done.has(m) || !m.isMeshStandardMaterial) return; done.add(m); const was = m.onBeforeCompile, base = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : String(was); m.onBeforeCompile = function (s, r) { was.call(this, s, r); if (!s.fragmentShader.includes('#include <lights_fragment_begin>') || !s.vertexShader.includes('#include <project_vertex>')) return; Object.assign(s.uniforms, u);
      s.vertexShader = 'varying vec3 vFLp; uniform mat4 uFLi;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VS); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_begin>', 'if (uFLs.x > 0.) totalEmissiveRadiance += diffuseColor.rgb * fireOn(normalize(mat3(uFLi) * inverseTransformDirection(normal, viewMatrix)));\n#include <lights_fragment_begin>'); }; m.customProgramCacheKey = function () { return base + 'fire'; }; m.needsUpdate = true; }
  const off = () => { u.uFLs.value.setScalar(0); u.uFLk.value.setScalar(0); };
  return { u, on, off, tree(root) { root.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(on); }); },
    // entry: what is burning; K: how much of it falls on her
    set(entry, t, K = 1) { const n = entry.now, a = n && K ? entry.amp || 0 : 0; u.uFLt.value = t % 240; if (a <= 0 || !n.sheet) return off(); entry.object3D.updateWorldMatrix(true, false); u.uFLi.value.copy(entry.object3D.matrixWorld).invert(); const f = a * (entry.fl || 1) * K * entry.gain(); u.uFLs.value.set(...n.sheet).multiplyScalar(f); u.uFLk.value.set(...n.knot).multiplyScalar(f * 0.10); u.uFLe.value = entry.air.lean; } };
}
