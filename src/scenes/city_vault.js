// The roof over Novy Rassvet: a hall cut into basalt. The baked rock was a crumpled sheet, folded and torn, under a light map in patches. Here its mesh is welded, relaxed to the large
// shape a tunneller leaves behind and thinned; the finish is what such halls get: sprayed concrete with rock bolts on a grid, bare cut layers with drill marks below the springing.
// The light comes from the flood lamps that lean on the wall and dies away between them; nothing of the old light map is used.
import * as THREE from 'three';

// one welded surface out of several baked ones, in world space
function weld(meshes) {
  const key = new Map(), P = [], T = [], v = new THREE.Vector3();
  for (const m of meshes) { m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, ix = m.geometry.index, id = new Int32Array(p.count); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const k = `${Math.round(v.x * 200)},${Math.round(v.y * 200)},${Math.round(v.z * 200)}`; let j = key.get(k); if (j === undefined) { key.set(k, j = P.length / 3); P.push(v.x, v.y, v.z); } id[i] = j; } for (let i = 0; i < ix.count; i += 3) { const a = id[ix.getX(i)], b = id[ix.getX(i + 1)], c = id[ix.getX(i + 2)]; if (a !== b && b !== c && c !== a) T.push(a, b, c); } }
  return { P: Float64Array.from(P), T };
}
// tears: walk along every short open edge and close it with a fan
function mend(P, T, limit = 90) {
  const E = new Map(), next = new Map(); for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) E.set(T[i + k] * 1e6 + T[i + (k + 1) % 3], 1); for (const e of E.keys()) { const a = Math.floor(e / 1e6), b = e % 1e6; if (!E.has(b * 1e6 + a)) next.set(b, a); }
  const pts = Array.from(P), seen = new Set(); for (const s of next.keys()) { if (seen.has(s)) continue; const L = []; let q = s; while (q !== undefined && !seen.has(q)) { seen.add(q); L.push(q); q = next.get(q); } if (q !== s || L.length < 3 || L.length > limit) continue; const c = [0, 1, 2].map((k) => L.reduce((t, i) => t + pts[i * 3 + k], 0) / L.length), n = pts.length / 3; if (c[1] < 1.5) continue; pts.push(...c); for (let i = 0; i < L.length; i++) T.push(L[i], L[(i + 1) % L.length], n); }
  return Float64Array.from(pts);
}
export function vaultMesh(meshes, hole, { rounds = 90, cell = 1.35, collar = 35.2 } = {}) {
  let { P, T } = weld(meshes); P = mend(P, T); const n = P.length / 3, cnt = new Int32Array(n + 1); for (let i = 0; i < T.length; i++) cnt[T[i] + 1] += 2; for (let i = 0; i < n; i++) cnt[i + 1] += cnt[i]; const nb = new Int32Array(cnt[n]), fill = cnt.slice(); for (let i = 0; i < T.length; i += 3) for (let k = 0; k < 3; k++) { const a = T[i + k]; nb[fill[a]++] = T[i + (k + 1) % 3]; nb[fill[a]++] = T[i + (k + 2) % 3]; }
  for (let r = 0; r < rounds; r++) { const Q = P.slice(); for (let i = 0; i < n; i++) { if (P[i * 3 + 1] < 1.5 || cnt[i + 1] === cnt[i]) continue; const w = Math.min(1, (P[i * 3 + 1] - 1.5) / 3) * Math.min(.6, Math.max(.05, (172 + P[i * 3 + 2]) / 60)), /* the far end hides what was never finished behind it */ d = cnt[i + 1] - cnt[i]; for (let k = 0; k < 3; k++) { let s = 0; for (let j = cnt[i]; j < cnt[i + 1]; j++) s += P[nb[j] * 3 + k]; Q[i * 3 + k] += (s / d - P[i * 3 + k]) * w; } } P = Q; }
  for (let i = 0; i < n; i++) if (P[i * 3 + 1] < .6 && P[i * 3 + 2] < -112 && Math.abs(P[i * 3] - 18) < 7) P[i * 3 + 1] -= .22;   // under the paved way
  // a collar of level rock round the skylight
  const hx = hole[0], hz = -hole[1], far = (i) => Math.hypot(P[i * 3] - hx, P[i * 3 + 2] - hz); for (let i = 0; i < n; i++) if (P[i * 3 + 1] > 26) { const t = Math.min(1, Math.max(0, (11 - far(i)) / 5.6)), w = t * t * (3 - 2 * t); P[i * 3 + 1] += (collar - P[i * 3 + 1]) * w; }
  // thin it: one corner per cell, normals from the fine surface
  const N = new Float64Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < T.length; i += 3) { a.fromArray(P, T[i] * 3); b.fromArray(P, T[i + 1] * 3).sub(a); c.fromArray(P, T[i + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) N[T[i + k] * 3 + j] += b.getComponent(j); }
  const cells = new Map(), of = new Int32Array(n), G = []; for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], S = cell, k = y < 1.5 ? 'f' + i : `${Math.floor(P[i * 3] / S)},${Math.floor(y / S)},${Math.floor(P[i * 3 + 2] / S)}`; let j = cells.get(k); if (j === undefined) { cells.set(k, j = G.length); G.push([0, 0, 0, 0, 0, 0, 0]); } of[i] = j; const g = G[j]; for (let q = 0; q < 3; q++) { g[q] += P[i * 3 + q]; g[q + 3] += N[i * 3 + q]; } g[6]++; }
  const I = [], had = new Set(); for (let i = 0; i < T.length; i += 3) { const t = [of[T[i]], of[T[i + 1]], of[T[i + 2]]]; if (t[0] === t[1] || t[1] === t[2] || t[2] === t[0]) continue;  { const q = (e) => (G[t[0]][e] / G[t[0]][6] + G[t[1]][e] / G[t[1]][6] + G[t[2]][e] / G[t[2]][6]) / 3; if (q(1) > 26 && Math.hypot(q(0) - hx, q(2) - hz) < 4.9) continue; } const k = [...t].sort((x, y) => x - y).join(); if (had.has(k)) continue; had.add(k); I.push(...t); }
  const pos = new Float32Array(G.length * 3), nor = new Float32Array(G.length * 3); G.forEach((g, i) => { const l = Math.hypot(g[3], g[4], g[5]) || 1; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = g[k] / g[6]; nor[i * 3 + k] = g[3 + k] / l; } const x = pos[i * 3] - hx, z = pos[i * 3 + 2] - hz, r = Math.hypot(x, z); if (r < 5 && pos[i * 3 + 1] > 26) { pos[i * 3] = hx + x / r * 5; pos[i * 3 + 2] = hz + z / r * 5; } });   // the edge lies hidden above the ring
  // triangles the thinning turned over follow their corners' normals again
  for (let i = 0; i < I.length; i += 3) { a.fromArray(pos, I[i] * 3); b.fromArray(pos, I[i + 1] * 3).sub(a); c.fromArray(pos, I[i + 2] * 3).sub(a); b.cross(c); if ([0, 1, 2].reduce((s, k) => s + b.dot(c.fromArray(nor, I[i + k] * 3)), 0) < 0) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
export function vaultMaterial(floods, posts) { // posts: street lamps that stand on the bare ground
  const F = floods.map((p) => new THREE.Vector3(p[0], p[2], -p[1])), n = F.length / 2, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .93, metalness: 0, envMapIntensity: 0 }), base = m.onBeforeCompile; m.name = 'vault'; m.customProgramCacheKey = () => 'city-vault';
  m.onBeforeCompile = function (s, r) {
    base.call(this, s, r); s.uniforms.uFl = { value: F }; s.uniforms.uPo = { value: posts };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVp, vVn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVp = position; vVn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vVp, vVn; uniform vec3 uFl[${F.length}]; uniform vec3 uPo[${posts.length}]; vec3 vaultE;
      float rh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }
      float bumps(vec2 q, vec3 k) { return .20 * rn(q * .42) + k.x * .055 * rn(q * 1.5 + 7.) + k.y * .016 * rn(q * 5.3 + 3.) + k.z * .005 * rn(q * 19.); }
      // layers of old lava: height of the ledge at a level t
      float ledge(float t, float y) { float a = t * .62 + rn(vec2(y * .05, t * .2)), i = floor(a), f = a - i, w = rh(vec2(i, 3.)); return (w + (rh(vec2(i + 1., 3.)) - w) * smoothstep(.82, .97, f)) * .55 + .12 * rn(vec2(t * 3.1, y * .18)) + .05 * rn(vec2(t * 8., y * .7)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 gN = normalize(vVn); vec2 d2 = vec2(vVp.x, vVp.y - 4.); float R = 34., an = atan(d2.x, d2.y); vec2 q = vec2(an * R, -vVp.z); float px = length(fwidth(vVp)), sd = q.x > 0. ? 1. : -1.; vec3 Ts = normalize(vec3(d2.y, -d2.x, 0.)), Ty = vec3(0., 0., -1.);
        vec3 kf = 1. - smoothstep(vec3(.12, .035, .010), vec3(.42, .12, .034), vec3(px)); const float e = .035;
        float edge = 15.5 + 9. * smoothstep(.25, .8, rn(vec2(q.y * .09 + sd * 9., 1.))) + 2.2 * rn(q * vec2(.16, .21)) + .9 * rn(q * .9 + 40.), bare = 1. - smoothstep(edge - .10 - px, edge + .10 + px, vVp.y);
        vec3 col; float ro = .93, ao = 1.; vec3 nn;
        if (bare < 1.) { // sprayed concrete
          float h0 = bumps(q, kf); vec2 gr = vec2(bumps(q + vec2(e, 0.), kf), bumps(q + vec2(0., e), kf)) - h0; nn = gN - (Ts * gr.x + Ty * gr.y) / e;
          // laid on in lifts, each a shade of its own, wavy where one met the next; damp shows darker and streaks downwards
          float l = q.y / 2.6 + .35 * rn(q * vec2(.30, .5) + 5.), li = floor(l), lf = fract(l), sh = mix(rh(vec2(li, 1.)), rh(vec2(li + 1., 1.)), smoothstep(.80, 1., lf));
          float damp = smoothstep(.56, .80, rn(q * vec2(.07, .10) + 11.) * .62 + rn(q * vec2(.10, .85) + 2.) * .38), salt = smoothstep(.66, .84, rn(q * vec2(.12, 1.3) + 70.) * .7 + rn(q * vec2(.9, 3.) + 8.) * .3) * smoothstep(.35, .6, rn(q * .06 + 30.));
          float gr2 = rn(q * 2.3 + 3.) * .6 + rn(q * 7.) * .4 * kf.y; col = vec3(.205, .192, .176) * (.90 + .16 * sh) * (.90 + .20 * gr2); col *= mix(vec3(1.), vec3(.66, .64, .62), damp); ro = mix(.93, .62, damp); col = mix(col, vec3(.31, .295, .27), salt * .45);
          // rock bolts, every other row offset: a dished plate with its nut, a little shade under it, rust that ran
          vec2 g = q / vec2(1.9, 1.7); float row = floor(g.x); g.y += .5 * mod(row, 2.); vec2 ci = vec2(row, floor(g.y)), o = (fract(g) - .5) * vec2(1.9, 1.7) - (vec2(rh(ci), rh(ci + 9.)) - .5) * .34; float rn1 = rh(ci + 21.) * 6.28; vec2 w = mat2(cos(rn1), -sin(rn1), sin(rn1), cos(rn1)) * o; float b = max(abs(w.x), abs(w.y)), aa = max(px, .004);
          float run = smoothstep(.45, .8, rh(ci + 5.)) * (1. - smoothstep(.02, .07 + aa, abs(o.y + .03 * (rn(vec2(q.x * 3., ci.x)) - .5)))) * step(0., o.x * sd) * exp(-abs(o.x) * 1.5); col = mix(col, vec3(.10, .052, .028), run * .55);
          float pl = 1. - smoothstep(.115 - aa * .5, .115 + aa * .5, b), rd = length(o), nut = 1. - smoothstep(.038 - aa * .5, .038 + aa * .5, rd), under = (1. - smoothstep(.10, .24, length(o - vec2(sd * .05, 0.)))) * (1. - pl); ao *= 1. - .45 * under;
          vec3 pc = mix(vec3(.21, .20, .19), vec3(.17, .085, .045), smoothstep(.3, .8, rh(ci + 2.) * .7 + .3 * rn(o * 30.))); col = mix(col, pc, pl); col = mix(col, pc * .45, (smoothstep(.040, .05, rd) - smoothstep(.055, .07 + aa, rd)) * pl * .8); ro = mix(ro, .55, pl); nn = mix(nn, gN + (Ts * o.x + Ty * o.y) * (nut > .5 ? 14. : 2.2), pl);
        }
        if (bare > 0.) { // cut rock: layers, the half pipes of the drill, a joint here and there
          float t = vVp.y + .10 * -vVp.z + .5 * rn(vec2(vVp.z * .08, 2.)), y = -vVp.z + vVp.x * .35, k1 = 1. - smoothstep(.05, .25, px), h0 = ledge(t, y), sl = (ledge(t + .05, y) - h0) / .05; float i = floor(t * .62 + rn(vec2(y * .05, t * .2))), tn = rh(vec2(i, 8.));
          vec3 rc = mix(vec3(.135, .115, .102), vec3(.225, .142, .100), smoothstep(.45, .9, tn)) * (.78 + .44 * rn(vec2(t * 5., y * .35))) * (.86 + .28 * rn(vec2(y * 2.1, t * 2.7)));
          float dc = y / .75, di = floor(dc), dx = (fract(dc) - .5) * .75 / .045, dr = step(.42, rh(vec2(di, floor(t / 3.1)))) * (1. - smoothstep(.8, 1.1 + px / .045, abs(dx))) * k1; float jy = y / 2.3 + .3 * rn(vec2(t * .5, 4.)), jd = min(fract(jy), 1. - fract(jy)) * 2.3, jt = (1. - smoothstep(.01, .05 + px, jd)) * step(.35, rh(vec2(floor(jy + .5), i)));
          vec3 bn = gN + vec3(0., -1., 0.) * clamp(sl, -1.6, 1.6) * k1 + Ty * (dr * dx * .7) + (Ty * (rn(vec2(y * 3., t * 3.) + 9.) - .5) + vec3(0., 1., 0.) * (rn(vec2(y * 3., t * 3.) + 51.) - .5)) * .5; float ba = (1. - .55 * jt) * (1. - .25 * dr) * mix(1., .55, smoothstep(.2, 1.6, sl) * k1);
          // the sprayed skin ends in a lip that throws a little shade
          ba *= mix(.6, 1., smoothstep(0., .55, edge - vVp.y)); col = mix(col, rc, bare); nn = mix(nn, bn, bare); ao = mix(ao, ba, bare); }
        float fl = smoothstep(.55, .8, gN.y); if (fl > 0.) { float a = rn(vVp.xz * .35), b = rn(vVp.xz * 1.7 + 5.), c = rn(vVp.xz * 9.) * kf.z + .5 * (1. - kf.z); col = mix(col, vec3(.115, .092, .074) * (.6 + .5 * a + .3 * b) * (.8 + .4 * c), fl); nn = mix(nn, gN + vec3(b - .5, 0., a - .5) * .25 + vec3(rn(vVp.xz * 6. + 3.) - .5, 0., rn(vVp.xz * 6. + 13.) - .5) * .5 * kf.y, fl); ao = mix(ao, 1., fl); ro = mix(ro, .95, fl); }
        nn = normalize(nn); normal = normalize((viewMatrix * vec4(nn, 0.)).xyz); diffuseColor.rgb = col; roughnessFactor = ro;
        // lamps: the pair of this bay and of its neighbours, a wide soft head; and what little the streets send up
        vec3 E = vec3(.030, .027, .026) * (.55 + .45 * -nn.y) ; int kb = int(floor((-vVp.z - 2.5) / 13. + .5)); for (int j = -1; j <= 1; j++) { int k = kb + j; if (k < 0 || k >= ${n}) continue; for (int z = 0; z < 2; z++) { vec3 L = uFl[k * 2 + z] - vVp + gN * .9; float dd = dot(L, L); L /= sqrt(dd); float c = dot(nn, L) * .8 + dot(gN, L) * .2; E += vec3(1., .85, .68) * max(c + .12, 0.) * 3.0 / (7. + dd * .50) * exp(-dd * .0012); } }
        if (vVp.y < 4.) { E *= 1.4; for (int i = 0; i < ${posts.length}; i++) { vec3 L = uPo[i] - vVp; float dd = dot(L, L); if (dd < 900.) E += vec3(1., .80, .58) * max(dot(nn, L) / sqrt(dd), 0.) * 1.15 / (3. + dd); } E += vec3(.035, .028, .021) * max(gN.y, 0.) * exp(-max(q.y - 200., 0.) * .03); }
        vaultE = E * ao * 3.1416; }`)
      .replace('#include <lights_fragment_end>', 'irradiance += vaultE * 3.;\n#include <lights_fragment_end>'); };
  return m;
}
// Skylight: cast glass between the ribs of the old frame, bright by the day above it, dust in the corners of every pane
export function skyGlass(hole, sund) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uS: { value: new THREE.Vector3(sund[0], 1, -sund[1]).normalize() } }, vertexShader: 'varying vec2 vQ; varying vec3 vP; void main() { vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uS; varying vec2 vQ; varying vec3 vP; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float r = length(vQ), a = atan(vQ.y, vQ.x) / .5235988, inner = step(r, 1.55), n = inner > .5 ? 6. : 12.; a = inner > .5 ? a * .5 : a; float id = floor(a) + inner * 20., f = abs(fract(a) - .5) * 2.; float side = (1. - f) * r * (inner > .5 ? .52 : .26), rim = min(abs(r - 1.55), abs(3.95 - r)); float d = min(side, rim);
        float dust = (1. - smoothstep(.02, .38, d + .18 * (vn(vQ * 5.) - .5))) * .5 + .14 * vn(vQ * 1.1 + 4.); vec3 v = normalize(vP - cameraPosition); float s = max(dot(v, uS), 0.); vec3 c = vec3(1., .84, .67) * (1.5 + 2.6 * pow(s, 5.) + 5. * pow(s, 90.)) * (.90 + .14 * h(vec2(id, 2.))) * (.96 + .08 * vn(vQ * 14.)); gl_FragColor = vec4(c * mix(vec3(1.), vec3(.52, .36, .24), dust), 1.); }` });
  const o = new THREE.Mesh(new THREE.CircleGeometry(4.15, 60), m); o.rotation.x = Math.PI / 2; o.position.set(hole[0], hole[2] + .95, -hole[1]); o.castShadow = false; o.name = 'sky'; return o;
}
