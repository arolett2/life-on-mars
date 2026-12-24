// What the small lamps give to the ground beside them. There are eighty of them and none is worth a light of its own in every shader, but a lamp that shines and leaves its own foot dark is not a lamp.
// Their places follow rules (a ring, two rows, a line of tubes), so the ground works out by itself which ones are near: pad seven, its causeway, the covered walkway, and the lit hall behind its glass.
import * as THREE from 'three';
import { PAD, PADY, ROAD } from './roundpad.js';

const [[X0, Z0], [X1, Z1], HALF] = ROAD, LEN = Math.hypot(X1 - X0, Z1 - Z0), f = (v) => v.toFixed(5);
const GLSL = `
uniform vec4 uLamp; // pad and causeway, walkway, hall, unused
vec3 lampOne(vec3 d, vec3 n, float soft) { float q = dot(d, d) + soft; return vec3(max(dot(n, d) + .12 * sqrt(q), 0.) / (q * sqrt(q))); }
vec3 lampLight(vec3 p, vec3 n) { vec3 L = vec3(0.);
  if (uLamp.x > 0. && p.x > 66.) {
    vec2 q = p.xz - vec2(${f(PAD[0])}, ${f(PAD[1])}); float r = length(q);
    if (r < ${f(PAD[2] + 9)} && r > ${f(PAD[2] - 7)}) { const float K = 6.2831853 / 32.; float a = floor(atan(q.y, q.x) / K + .5); for (float i = -1.; i < 1.5; i++) { float b = (a + i) * K; L += vec3(1., .74, .42) * 1.15 * lampOne(vec3(cos(b) * ${f(PAD[2] + 1.15)}, ${f(PADY + .52)}, sin(b) * ${f(PAD[2] + 1.15)}) - vec3(q.x, p.y, q.y), n, .02); } }
    vec2 ax = vec2(${f((X1 - X0) / LEN)}, ${f((Z1 - Z0) / LEN)}); float d = dot(q, ax), o = dot(q, vec2(-ax.y, ax.x));
    if (d > ${f(PAD[2])} && d < ${f(LEN + 8)} && abs(o) < 14.) { float a = floor((d - ${f(PAD[2] + 7)}) / 11. + .5); for (float i = -1.; i < 1.5; i++) { float c = ${f(PAD[2] + 7)} + clamp(a + i, 0., ${Math.ceil((LEN - PAD[2] - 7) / 11) - 1}.) * 11.; if (a + i < 0. || a + i > ${Math.ceil((LEN - PAD[2] - 7) / 11) - 1}.) continue;
      float k = (c - ${f(PAD[2] + .6)}) / ${f(LEN - PAD[2] - .6)}, y = .03 + ${f(PADY - .03)} * (1. - smoothstep(.05, .96, k)) + .36; for (float s = -1.; s < 1.5; s += 2.) L += vec3(.32, .52, 1.) * 1.05 * lampOne(vec3(c - d, y - p.y, s * ${f(HALF - .3)} - o), vec3(dot(n.xz, ax), n.y, dot(n.xz, vec2(-ax.y, ax.x))), .02); } }
    L *= uLamp.x; }
  if (uLamp.y > 0. && p.x > 18. && p.x < 37. && p.z < -14. && p.z > -74. && p.y < 4.6) { float a = floor((-21.35 - p.z) / 5.857 + .5); vec3 w = vec3(0.);
    for (float i = -1.; i < 1.5; i++) { float c = a + i; if (c < 0. || c > 7.) continue; vec3 d = vec3(clamp(p.x, 26.95, 28.05), 3.26, -21.35 - c * 5.857) - p; w += lampOne(d, n, .05) * smoothstep(-.1, .5, d.y / length(d) + .02); w += .012 / (1. + dot(d, d) * .12); } L += w * vec3(1., .80, .56) * uLamp.y; }
  if (uLamp.z > 0. && p.z < -22.3 && p.z > -74. && p.y < 2.) { float d = max(-22.4 - p.z, .05), h = .5 * (1. - d / sqrt(d * d + 118.)), s = (atan((18. - p.x) / (d + .6)) + atan((18. + p.x) / (d + .6))) / 3.1416; L += vec3(1., .82, .58) * h * max(s, 0.) * smoothstep(-74., -50., p.z) * uLamp.z * max(n.y, 0.); }
  return L; }
`;
export const LAMPS = { value: new THREE.Vector4(1, 0, 0, 0) };
/** the material takes the light of these lamps. It must be one of the library's surfaces (vLwp is the place on the ground). */
export function lampLit(mat) {
  if (mat.userData.lampLit) return mat; mat.userData.lampLit = 1; const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.uniforms.uLamp = LAMPS; s.fragmentShader = s.fragmentShader.replace('void main() {', GLSL + 'void main() {').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * lampLight(vLwp, inverseTransformDirection(normal, viewMatrix));\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => key + '-lamps'; mat.needsUpdate = true; return mat;
}
