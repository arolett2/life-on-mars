// The land and the pavement. Painted colour map + tileable detail for the plain, slab-by-slab ageing for the apron, instanced grass and weeds.
import * as THREE from 'three';
import { patched } from './surfaces.js';
import { basePatch } from '../../core/shading.js';
const X0 = -1500, X1 = 380, Y0 = -620, Y1 = 520; // metres covered by earth_ground.webp, see tools/bl/earth_ground.py
const load = (url, srgb) => new Promise((done) => new THREE.TextureLoader().load(url, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; done(t); }, undefined, () => { console.warn('earth: missing', url); done(new THREE.Texture()); }));

export async function groundMaterial(mats, assetURL) {
  const [mac, mask, sand] = await Promise.all([load(assetURL('sets/earth_ground.webp'), true), load(assetURL('sets/earth_ground_mask.webp')), load(assetURL('tex/soil_c.webp'), true)]); sand.wrapS = sand.wrapT = THREE.RepeatWrapping;
  const m = patched(mats.getMat('grass~rough=.92'), 'ground', 'uniform sampler2D tMac, tMask, tSand;', { tMac: { value: mac }, tMask: { value: mask }, tSand: { value: sand } }, `
  { vec2 q = vec2((vLwp.x - ${X0}.) / ${X1 - X0}., (-vLwp.z - (${Y0}.)) / ${Y1 - Y0}.); vec3 mc = texture2D(tMac, q).rgb, mk = texture2D(tMask, q).rgb;
    float gl = clamp(dot(S.c, vec3(.3, .6, .1)) / .09, .35, 2.4), sl = clamp(dot(texture2D(tSand, vLwp.xz * .42).rgb, vec3(.33)) / .07, .5, 1.7), bare = clamp(mk.g + mk.b * .8, 0., 1.);
    float m1 = texture2D(tG, vLwp.xz * .017).r, m2 = texture2D(tG, vLwp.zx * .071 + .4).r; bare = clamp(bare + smoothstep(.60, .74, m2 * .6 + m1 * .4) * .55 * (1. - mk.r), 0., 1.);
    float far = smoothstep(25., 140., dist), m3 = texture2D(tG, vLwp.xz * .19 + .7).r; gl = mix(gl, 1., far * .7); sl = mix(sl, 1., far * .7);
    alb = mc * mix(gl, sl * 1.05, bare) * (.52 + .40 * m1 + .34 * m2 + .34 * m3); alb = mix(alb, mc.rrr * vec3(1., .88, .68) * sl * 1.1, bare * .35);
    // low sun on tussocks and hollows: slopes from the same noise, so light and shade follow the pattern
    float ho = mk.r + smoothstep(.4, .9, mk.g) * .82; vec2 e_ = vec2(.6, 0.), gA = vec2(texture2D(tG, (vLwp.xz + e_.xy) * .071 + .4).r - texture2D(tG, (vLwp.xz - e_.xy) * .071 + .4).r, texture2D(tG, (vLwp.xz + e_.yx) * .071 + .4).r - texture2D(tG, (vLwp.xz - e_.yx) * .071 + .4).r), gB = vec2(texture2D(tG, (vLwp.xz + e_.xy * 4.) * .017).r - texture2D(tG, (vLwp.xz - e_.xy * 4.) * .017).r, texture2D(tG, (vLwp.xz + e_.yx * 4.) * .017).r - texture2D(tG, (vLwp.xz - e_.yx * 4.) * .017).r);
    vec2 sl2 = (gA * 1.0 + gB * .8) * (1. - clamp(ho, 0., 1.)) * (1. - .65 * smoothstep(120., 420., dist)); vec3 bump = (viewMatrix * vec4(-sl2.x, 0., -sl2.y, 0.)).xyz;
    float w = smoothstep(.35, .6, mk.r + (m2 - .5) * .35); alb = mix(alb, vec3(.016, .019, .016), w); ro = mix(mix(ro, .97, .6), .07, w); nrm = normalize(mix(mix(nrm, Ng, smoothstep(30., 160., dist) * .6), Ng, w)); nrm = normalize(nrm + bump * (1. - w)); me = 0.; ao = mix(ao, 1., w); }`);
  m.maps = { mac, mask }; layer(m, 2); return m; // the view from the air (region.js) goes on with the same paint
}

// Grass, tar and paint lie one or two centimetres apart. From the air no depth buffer can tell them apart, and they take turns from frame to frame: so each has its place in the pile, whatever the distance. 2 grass, 1 tar and concrete, -1 paint
function layer(m, k) { m.polygonOffset = true; m.polygonOffsetFactor = k * 0.5; m.polygonOffsetUnits = k * 14; return m; }
export function layGround(root) { root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name || ''; if (/^grass~/.test(n)) layer(o.material, 2); else if (/^(asphalt|concrete_apron)/.test(n)) layer(o.material, 1); else if (/^plaster@(E8E6DC|D8A21C)~rough=.8/.test(n)) layer(o.material, -1); }); }

// concrete that has carried rockets for fifty years: every slab poured in a different week, tarred joints, repairs, cracks, oil, scorch round the pad, drifted sand
export function apronMaterial(mats) {
  const m = patched(mats.getMat('concrete_apron~wet=.34'), 'apron', '', {}, `
  { vec2 w = vLwp.xz; vec2 id = floor(w / 4.), fw = fwidth(w); float px = max(max(fw.x, fw.y), 1e-4), h = hash12(id + 3.7), h2 = hash12(id * 1.7 + 91.3), n1 = texture2D(tG, w * .31).r, n2 = texture2D(tG, w * .047 + .2).r, n3 = texture2D(tG, w * .0093 + .6).r;
    float fr = smoothstep(.02, .14, px); /* from the air the slabs run together, only the stains stay */ h = mix(h, .5, fr * .55); alb *= 1.38 * (.70 + .50 * h) * (.84 + .32 * n3); alb = mix(alb, alb * vec3(1.10, .98, .84), hash12(id + 17.) * .8);
    float rep = step(.962, h2) * (1. - .6 * fr); alb = mix(alb, vec3(.052, .050, .048) * (.7 + .7 * n1), rep * .9); ro = mix(ro, .82, rep); alb *= 1. + .45 * step(h2, .035) * (1. - .6 * fr);
    vec2 e = abs(fract(w / 4. + .5) - .5) * 4.; float jd = min(e.x, e.y) + (n1 - .5) * .035, jw = .022 + .03 * step(.5, hash12(floor(w / 8.))), j = (1. - smoothstep(jw, jw + .012 + px, jd)) * clamp(jw * 3. / px, 0., 1.); alb = mix(alb, vec3(.022, .021, .020), j * .88); ro = mix(ro, .42, j * .7);
    float cr = abs(n2 + (n1 - .5) * .05 - .5), cw = .003 + px * .02; float crack = (1. - smoothstep(cw, cw * 2.2, cr)) * smoothstep(.35, .6, h) * (1. - smoothstep(4., 14., dist)); alb *= 1. - .72 * crack; ro = mix(ro, .9, crack);
    float oil = smoothstep(.60, .74, texture2D(tG, w * .083 + .37).r * .7 + n1 * .3); alb *= 1. - .5 * oil; ro = mix(ro, .38, oil * .45);
    float d = length(w - vec2(0., -190.)), sc = smoothstep(66., 13., d + (n3 - .5) * 46. + (n2 - .5) * 22.); alb = mix(alb, vec3(.040, .034, .029) * (.6 + .8 * n1), sc * .80); ro = mix(ro, .93, sc * .7);
    vec2 rb = abs(w.x) < 70. ? vec2(abs(fract(w.x / 23.) - .5) * 23., w.y) : vec2(9.); float tyre = smoothstep(.9, .2, abs(rb.x - 6. + 2. * n3)) * smoothstep(.4, .7, n2 + n1 * .2); alb *= 1. - .30 * tyre;   // where the tugs always drive
    float sa = smoothstep(.56, .80, n2 * .55 + n3 * .5 + smoothstep(46., 74., abs(w.x)) * .30 + j * .06) * (1. - sc); alb = mix(alb, vec3(.40, .31, .20) * (.75 + .5 * n1), sa * .62); ro = mix(ro, .97, sa * .8); }`);
  return layer(m, 1);
}

// bilinear lookup of the terrain mesh, so grass stands on it
function heightField(mesh) {
  const p = mesh.geometry.attributes.position, v = new THREE.Vector3(), xs = new Set(), zs = new Set(), H = new Map(), r = (a) => Math.round(a * 10) / 10; mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); const x = r(v.x), z = r(v.z); xs.add(x); zs.add(z); H.set(x + '|' + z, v.y); } const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b), at = (A, q) => { let a = 0, b = A.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (A[m] <= q) a = m; else b = m; } return a; };
  return (x, z) => { const i = at(X, x), j = at(Z, z), fx = Math.min(1, Math.max(0, (x - X[i]) / (X[i + 1] - X[i]))), fz = Math.min(1, Math.max(0, (z - Z[j]) / (Z[j + 1] - Z[j]))), g = (a, b) => H.get(X[a] + '|' + Z[b]) ?? -0.06; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fz) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fz; };
}

function tuftGeometry(blades, h, spread, rnd) { // curved blades, normals pushed up so a tuft shades like the ground it grows from
  const P = [], N = [], C = [], I = []; for (let b = 0; b < blades; b++) { const a = rnd() * 6.283, r = rnd() * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, b2 = a + (rnd() - 0.5) * 2, dx = Math.cos(b2), dz = Math.sin(b2), H = h * (0.55 + rnd() * 0.6), lean = H * (0.15 + rnd() * 0.75), w = h * (0.009 + rnd() * 0.012), k = P.length / 3;
    for (const [t, ww] of [[0, 1], [0.45, 0.85], [0.8, 0.5], [1, 0]]) { const o = lean * t * t, y = H * (t - 0.18 * t * t); for (const s of ww ? [-1, 1] : [0]) { P.push(x + dx * o - dz * w * ww * s, y, z + dz * o + dx * w * ww * s); N.push(-dx * 0.35, 0.9, -dz * 0.35); const c = 0.42 + 0.75 * t; C.push(c, c, c * 0.94); } } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export function createPlants(ground, probe, low = false) {
  let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, H = heightField(ground), group = new THREE.Group(), uT = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, envMap: probe.texture }); const base = mat.onBeforeCompile;
  mat.onBeforeCompile = function (q, r) { base.call(this, q, r); q.uniforms.uTw = uT; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTw;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip = instanceMatrix[3].xyz; float g = sin(uTw * 1.3 + ip.x * .21 + ip.z * .17) * .6 + sin(uTw * 2.9 + ip.x * .9) * .25; transformed.x += g * .13 * position.y * position.y / .5; transformed.z += g * .06 * position.y; }`);
    q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; mat.customProgramCacheKey = () => 'earth-tuft';
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), PAL = [[.11, .15, .045], [.17, .18, .065], [.30, .25, .12], [.38, .31, .16], [.09, .13, .05]];
  const field = (geo, pts) => { const m = new THREE.InstancedMesh(geo, mat, pts.length); pts.forEach(([x, y, z, k, t], i) => { M4.compose(V.set(x, y, z), Q.setFromAxisAngle(up, rnd() * 6.283), S.set(k * (.85 + rnd() * .4), k, k * (.85 + rnd() * .4))); m.setMatrixAt(i, M4); const c = PAL[t ?? Math.floor(rnd() * rnd() * 5)]; m.setColorAt(i, col.setRGB(c[0], c[1], c[2]).multiplyScalar(.75 + rnd() * .6)); }); m.receiveShadow = true; m.userData.noCollide = true; m.computeBoundingSphere(); group.add(m); return m; };
  const wild = [], weeds = [], n = low ? 2600 : 9000;
  for (let i = 0; i < n; i++) { const side = rnd(), d = rnd() * rnd() * 26; let x, z; if (side < .42) { x = 75.4 + d; z = -262 * rnd(); if (x > 77.5 && x < 84.5) continue; } else if (side < .84) { x = -75.4 - d; z = -262 * rnd(); if (z < -178 && z > -206) continue; } else { x = -72 + 144 * rnd(); z = -262.5 - d; } wild.push([x, H(x, z) - .02, z, .45 + rnd() * rnd() * 1.1]); }
  const line = (x0, z0, x1, z1, c, off = .12) => { for (let i = 0; i < c; i++) { const t = rnd(), q = (rnd() - .5) * off; weeds.push([x0 + (x1 - x0) * t + q, 0, z0 + (z1 - z0) * t + (rnd() - .5) * off, .10 + rnd() * rnd() * .38]); } };
  line(-18, -22.75, 18, -22.75, 70); line(25.1, -24, 25.1, -66, 60); line(30, -17, 30, -66, 70); line(73.6, 0, 73.6, -258, 130, .8); line(-73.8, -20, -73.8, -258, 130, .8); line(19.9, -24, 19.9, -60, 34); line(-6.6, -176, -6.6, -235, 26); line(6.6, -204, 6.6, -235, 20);
  for (let i = 0; i < (low ? 60 : 210); i++) { const v = rnd() < .5, a = Math.round((rnd() * 140 - 70) / 4) * 4, b = Math.round(-(26 + rnd() * 140) / 4) * 4, k = 1 + Math.floor(rnd() * 3); for (let j = 0; j < k; j++) { const o = (rnd() - .5) * 3.6; weeds.push([v ? a : a + o, 0, v ? b + o : b, .07 + rnd() * .2]); } }
  field(tuftGeometry(low ? 8 : 13, .50, .30, rnd), wild); field(tuftGeometry(8, .55, .10, rnd), weeds);
  return { object3D: group, material: mat, update(dt, t) { uT.value = t; }, dispose() { group.children.forEach((m) => { m.geometry.dispose(); m.dispose(); }); mat.dispose(); } };
}

// Night-shift floods still burning at first light: pools of white on the slabs under each mast, strongest from above. xz, radius, strength
export function floodPools(mat, list) {
  const prev = mat.onBeforeCompile, N = list.length, u = { value: list.map((l) => new THREE.Vector4(...l)) }, k = { value: 1 };
  mat.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.uniforms.uPools = u; s.uniforms.uPoolK = k; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uPools[${N}]; uniform float uPoolK;`).replace('#include <opaque_fragment>', `{ vec3 pl = vec3(0.); for (int i = 0; i < ${N}; i++) { vec2 d = (vLwp.xz - uPools[i].xy) / uPools[i].z; float q = dot(d, d); pl += uPools[i].w * (exp(-q * 3.2) + .25 / (1. + q * 7.)) * smoothstep(2.6, 1., q); } outgoingLight += diffuseColor.rgb * pl * vec3(1., .93, .80) * uPoolK; }\n#include <opaque_fragment>`); };
  const key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + '-pools' + N; return k;
}

// Breaking water. The strip mesh carries metres from the waterline in uv.x (x 0.01), negative at sea.
export function createSurf(mesh, sky) {
  const u = { uT: { value: 0 }, uSunC: { value: new THREE.Vector3() }, uAm: { value: new THREE.Vector3() }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: u, vertexShader: `varying float vD; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vD = uv.x * 100.; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying float vD; varying vec3 vW; uniform float uT; uniform vec3 uSunC, uAm;\n#include <fog_pars_fragment>
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float big = n(vW.xz * .021), mid = n(vW.xz * .09), lace = n(vW.xz * .55 + uT * .08) * .55 + n(vW.xz * 1.6 - uT * .1) * .45, a = 0.;
        for (int i = 0; i < 3; i++) { float ph = fract(uT * .045 + float(i) / 3. + big * .9), at = mix(-58., 4., ph) + (mid - .5) * 9., d = vD - at, front = smoothstep(2.2, .2, d) * smoothstep(-.6, .2, d + 1.), wake = smoothstep(0., -2., d) * smoothstep(-26. * ph - 5., -2., d); float live = smoothstep(.12, .42, ph) * smoothstep(1., .86, ph), brk = smoothstep(.30, .62, n(vW.xz * .034 + float(i) * 7.1) + ph * .42); a = max(a, live * brk * (front * .95 + wake * .70 * smoothstep(.40, .74, lace + ph * .1))); }
        float edge = smoothstep(-9., -1., vD) * smoothstep(5., 1., vD + sin(uT * .5 + big * 20.) * 1.5) * smoothstep(.36, .62, lace); a = max(a, edge * .75); a *= smoothstep(-72., -50., vD);
        vec3 col = vec3(.78, .82, .84) * (uAm * 1.05 + uSunC * .09); gl_FragColor = vec4(col, clamp(a, 0., 1.) * .92);\n#include <fog_fragment>\n}` });
  m.onBeforeCompile = basePatch; mesh.material = m; mesh.renderOrder = 1; mesh.castShadow = mesh.receiveShadow = false; const relight = () => { const c = sky.sunColor, k = sky.sunIntensity; u.uSunC.value.set(c.r * k, c.g * k, c.b * k); u.uAm.value.set(sky.ambient.r, sky.ambient.g, sky.ambient.b); }; relight();
  return { relight, update(dt, t) { u.uT.value = t; }, dispose() { m.dispose(); } };
}

// Coastal scrub and trees, one instanced mesh per kind and quarter of the map, so what is behind you is not drawn. Positions: tools/bl/earth_ground.py scrub()
function canopy(kind, rnd, lod) { // leaf clumps: jittered low shells, shaded by height and depth inside the crown
  const P = [], N = [], C = [], I = [], blobs = lod ? 2 : kind === 1 ? 4 : 2, seg = lod ? 5 : 6, rows = lod ? 2 : 3;
  for (let b = 0; b < blobs; b++) { const a = b * 2.4 + rnd(), r = b ? .42 + rnd() * .18 : 0, cx = Math.cos(a) * r, cz = Math.sin(a) * r, R = (b ? .40 : .55) + rnd() * .14, cy = kind === 1 ? .95 + rnd() * .3 : .28 + rnd() * .14, k0 = P.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) { const th = (.05 + .80 * i / rows) * Math.PI, ph = (j + (i % 2) * .5) / seg * 6.283, q = R * (.78 + rnd() * .42), x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph); P.push(cx + x * q, Math.max(.0, cy + y * q * .72), cz + z * q); N.push(x + (rnd() - .5) * .7, y + .35, z + (rnd() - .5) * .7); const c = (.34 + .62 * Math.max(0, y * .5 + .5)) * (.8 + rnd() * .4); C.push(c, c, c); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const p = k0 + i * seg + j, q = k0 + i * seg + (j + 1) % seg; I.push(p, q, p + seg, q, q + seg, p + seg); } }
  if (kind === 1) { const k0 = P.length / 3; for (let j = 0; j < 4; j++) { const a = j * 1.571; for (const [y, r] of [[-.1, .06], [.9, .035]]) { P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); C.push(1.1, .8, .6); } } for (let j = 0; j < 4; j++) { const p = k0 + j * 2, q = k0 + ((j + 1) % 4) * 2; I.push(p, p + 1, q, q, p + 1, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export async function createScrub(url, env, low = false) {
  const buf = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null), group = new THREE.Group(); if (!buf) { console.warn('earth: no scrub'); return null; } const A = new Int16Array(buf), n = A.length / 4; let s = 19; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMap: env, side: THREE.DoubleSide }), geo = [0, 1, 2].map((k) => [canopy(k, rnd, false), canopy(k, rnd, true)]), bins = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i += low ? 2 : 1) { const x = A[i * 4] / 10, y = A[i * 4 + 1] / 10, k = A[i * 4 + 3] & 3, far = Math.hypot(x - 40, y - 130) > 260 ? 1 : 0, key = `${far ? 0 : k}|${far}|${far ? (x < -200 ? 0 : 1) + (y < -60 ? 0 : 2) : y < 60 ? 0 : 1}`; (bins.get(key) || bins.set(key, []).get(key)).push(i); }
  bins.forEach((l, key) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const [k, far] = key.split('|').map(Number), m = new THREE.InstancedMesh(geo[k][far], mat, l.length); l.forEach((i, q) => { const kk = A[i * 4 + 3] & 3, z = (A[i * 4 + 3] >> 2) / 100, w = z * (kk === 1 ? .85 : 1.15); M.compose(V.set(A[i * 4] / 10, A[i * 4 + 2] / 100 - .08, -A[i * 4 + 1] / 10), Q.setFromAxisAngle(U, rnd() * 6.283), S.set(w, z * (kk === 1 ? .95 : .85), w * (.8 + rnd() * .4))); m.setMatrixAt(q, M); const t = rnd(); m.setColorAt(q, c.setRGB(...(kk === 2 ? [.060, .125, .045] : t < .6 ? [.095, .165, .055] : t < .85 ? [.150, .195, .070] : [.21, .20, .10])).multiplyScalar(.75 + rnd() * .6)); }); m.computeBoundingSphere(); m.userData.noCollide = true; m.receiveShadow = false; group.add(m); });
  return { object3D: group, material: mat, thin(on) { group.children.forEach((m) => { m.count = on ? Math.ceil(m.instanceMatrix.count * .5) : m.instanceMatrix.count; }); }, dispose() { geo.flat().forEach((g) => g.dispose()); mat.dispose(); group.children.forEach((m) => m.dispose()); } };
}
