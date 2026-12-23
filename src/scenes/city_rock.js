// Broken lava rock. Basalt breaks along joints into flat-faced blocks; soft noise bumps make it look like crumpled leather. Here every face is a flat plane with its own tilt, faces meet
// in cracks, and the face that lies deeper is dark along the edge. The baked light knows nothing of this, so it is re-aimed face by face at the lamp that rakes the rock.
import * as THREE from 'three';
import { cloneMaterial } from '../core/shading.js';

const GL = `
float rh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }
// the block a point belongs to: its number, how much deeper its neighbour's face lies, distance to the joint
vec4 slab(vec2 q, float sd) { vec2 i = floor(q), f = fract(q), ia = vec2(0.), ib = vec2(0.); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)), k = i + c + sd, o = c + .12 + .76 * vec2(rh(k), rh(k + 57.)) - f; float d = dot(o, o); if (d < a) { b = a; ib = ia; a = d; ia = k; } else if (d < b) { b = d; ib = k; } } return vec4(ia, rh(ia + 11.) - rh(ib + 11.), sqrt(b) - sqrt(a)); }
float rockGain = 1.;`;
// q: place on the rock in metres (GLSL, from vLwp), sizes: three block sizes in metres, light: GLSL that sets `vec3 Lw`, direction to the lamp in the world
function broken(src, key, { q, sizes, tilt = [1.15, .8, .45], light, uniforms = {}, head = '', tone }) {
  const m = cloneMaterial(src), base = m.onBeforeCompile; m.customProgramCacheKey = () => key; const s = sizes.map((x) => (1 / x).toFixed(4));
  m.onBeforeCompile = function (sh, r) {
    base.call(this, sh, r); Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${head}${GL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = ${q}; q += ${sizes[0] > 2 ? '1.5 * vec2(rn(q * .23), rn(q * .23 + 9.)) + ' : ''}.22 * vec2(rn(q * 1.3), rn(q * 1.3 + 9.)) + .06 * vec2(rn(q * 5.), rn(q * 5. + 5.)); float open = smoothstep(.38, .72, rn(q * ${(2.2 / sizes[1]).toFixed(2)} + 31.)); vec3 gN = normalize(nonPerturbedNormal), tl = vec3(0.); float px = length(fwidth(vLwp)), dark = 1., tone = 0.;
        ${s.map((k, i) => `{ float fd = 1. - smoothstep(.10, .38, px * ${k}); if (fd > .01) { vec4 b = slab(q * vec2(1., ${[.62, .8, 1][i]}) * ${k}, ${(i * 17 + 3).toFixed(1)}); vec3 r = vec3(rh(b.xy + 1.), rh(b.xy + 2.), rh(b.xy + 3.)) - .5; tl += r * ${tilt[i].toFixed(2)} * fd; tone += (rh(b.xy + 4.) - .5) * ${[.20, .16, .10][i]} * fd; float dp = clamp(-b.z, 0., 1.), joint = 1. - smoothstep(.0, .05 + px * ${k}, b.w); dark *= (1. - fd * joint * ${[.55, .5, .12][i]} * (.12 + dp) * open) * (1. - fd * dp * ${[.6, .55, .3][i]} * (1. - smoothstep(0., .30, b.w))); } }`).join('\n        ')}
        tl = (viewMatrix * vec4(tl, 0.)).xyz; tl -= gN * dot(tl, gN); normal = normalize(mix(gN, normal, .55) + tl * 2.1);
        vec3 Lw; ${light} vec3 L = normalize((viewMatrix * vec4(Lw, 0.)).xyz); float g0 = max(dot(gN, L), 0.), g1 = dot(normal, L); rockGain = clamp((max(g1, 0.) + .16) / (g0 + .16), .18, 2.2) * mix(1., dark, .6);
        ${tone} diffuseColor.rgb *= (1. + tone) * dark; }`)
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += lightMapIrradiance;', 'irradiance += lightMapIrradiance * rockGain;'))
      .replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, '$& directLight.color *= smoothstep(0., .2, dot(normalize(nonPerturbedNormal), directLight.direction));'); /* a tilted face must not catch the sun through the rock behind it */ };
  return m;
}
// the vault of the tube; floods: the lamps that lean on it, two to a bay
export function vaultRock(src, floods) {
  const F = floods.map((p) => new THREE.Vector3(p[0], p[2], -p[1])), n = (F.length / 2 - 1).toFixed(1);
  return broken(src, 'city-rock2', { q: 'vec2(atan(vLwp.y - 4., vLwp.x) * 26., -vLwp.z)', sizes: [4.6, 1.5, .5], uniforms: { uFl: { value: F } }, head: `uniform vec3 uFl[${F.length}];`,
    light: `{ int k = int(clamp(floor((-vLwp.z - 2.5) / 13. + .5), 0., ${n})) * 2 + (vLwp.x > 0. ? 0 : 1); Lw = normalize(normalize(uFl[k] - vLwp) + vec3(0., .12, 0.)); }`,
    tone: `{ float mn = smoothstep(.56, .84, rn(q * vec2(.32, .07) + 3.) * .7 + rn(q * vec2(1.9, .5)) * .3), ox = smoothstep(.5, .8, rn(q * .13 + 20.)); diffuseColor.rgb = min(diffuseColor.rgb * 2.1 * mix(vec3(1.), vec3(1.16, .95, .82), ox) + vec3(.050, .042, .034) * mn, vec3(.36)); }` });
}
// the heap in the fountain, c: its middle. Wet, so darker and with a sheen low down
export const heapRock = (src, c) => broken(src, 'city-heap', { q: `vec2(atan(vLwp.z - (${c.z.toFixed(2)}), vLwp.x - (${c.x.toFixed(2)})) * 3.4, vLwp.y * 1.3 - length(vLwp.xz - vec2(${c.x.toFixed(2)}, ${c.z.toFixed(2)})) * .8)`, sizes: [1.3, .5, .17], tilt: [.45, .6, .5],
  light: `{ vec2 o = vLwp.xz - vec2(${c.x.toFixed(2)}, ${c.z.toFixed(2)}); o /= max(length(o), .01); Lw = normalize(vec3(o.x * .75 + .3, .8, o.y * .75)); }`, tone: `{ float wetR = 1. - smoothstep(.55, 1.0, vLwp.y + rn(q * 3.) * .35); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.34))), diffuseColor.rgb, .55) * mix(1.15, .55, wetR); roughnessFactor = mix(roughnessFactor, .28, wetR * .8); }` });

// blocks pushed out of a smooth heap: every triangle cut in 4^n, every corner moved to the face of the block it belongs to
export function breakUp(geo, matrix, { size = 1.05, push = .36, rounds = 2, mid }) {
  let g = geo; const names = Object.keys(geo.attributes); let A = {}, I = Array.from(geo.index.array); for (const n of names) { const a = geo.attributes[n]; A[n] = { s: a.itemSize, v: [] }; for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) A[n].v.push(a.getComponent(i, k)); }
  for (let r = 0; r < rounds; r++) { const E = new Map(), J = []; const half = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; let m = E.get(key); if (m === undefined) { m = A.position.v.length / 3; for (const n of names) { const { s, v } = A[n]; for (let k = 0; k < s; k++) v.push((v[a * s + k] + v[b * s + k]) / 2); } E.set(key, m); } return m; }; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], x = half(a, b), y = half(b, c), z = half(c, a); J.push(a, x, z, x, b, y, z, y, c, x, y, z); } I = J; }
  const h = (x, y, z, s) => { const t = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return t - Math.floor(t); }, p = new THREE.Vector3(), n = new THREE.Vector3(), inv = matrix.clone().invert(), V = A.position.v, W = [];
  const face = (q, S) => { const i = [q.x / S, q.y / S * 1.2, q.z / S], f = i.map(Math.floor); let best = 9, C = null; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const u = [f[0] + a, f[1] + b, f[2] + c], o = [0, 1, 2].map((k) => u[k] + .15 + .7 * h(...u, k) - i[k]), d = o[0] ** 2 + o[1] ** 2 + o[2] ** 2; if (d < best) { best = d; C = [u, o]; } } const [u, o] = C; return (h(...u, 7) - .45) + [0, 1, 2].reduce((s, k) => s - o[k] * (h(...u, 8 + k) - .5) * 1.5, 0); };
  for (let i = 0; i < V.length; i += 3) { p.set(V[i], V[i + 1], V[i + 2]).applyMatrix4(matrix); n.copy(p).sub(mid); n.y = Math.max(n.y, 0) * 1.4 + .5; n.normalize(); const d = (face(p, size) + .38 * face(p, size * .42)) * push; p.addScaledVector(n, d); p.applyMatrix4(inv); V[i] = p.x; V[i + 1] = p.y; V[i + 2] = p.z; W.push(p.x, p.y, p.z); }
  g = new THREE.BufferGeometry(); for (const k of names) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k].v, A[k].s)); g.setIndex(I);
  // smooth normals over equal places, so that the seams of the light map do not show
  const N = new Map(), key = (i) => `${Math.round(V[i * 3] * 2e3)},${Math.round(V[i * 3 + 1] * 2e3)},${Math.round(V[i * 3 + 2] * 2e3)}`, K = Array.from({ length: V.length / 3 }, (_, i) => key(i)), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { a.fromArray(V, I[i] * 3); b.fromArray(V, I[i + 1] * 3).sub(a); c.fromArray(V, I[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = K[I[i + k]]; (N.get(q) || N.set(q, new THREE.Vector3()).get(q)).add(b); } }
  const O = new Float32Array(V.length); K.forEach((q, i) => { const v = N.get(q); a.copy(v && v.lengthSq() > 0 ? v : new THREE.Vector3(0, 1, 0)).normalize().toArray(O, i * 3); }); g.setAttribute('normal', new THREE.BufferAttribute(O, 3)); g.computeBoundingSphere(); return g;
}
