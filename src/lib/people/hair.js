// Hair as hairs. Every head has 700 to 2400 baked guide curves (assets/people/hair_<id>.bin, made by tools/people/groom.mjs); the graphics card draws thousands of
// single hairs around them, straight from two small textures, without a vertex buffer of their own. How many: as many as the picture can resolve. A hair is never
// thinner than about 0.7 of a pixel; further away there are fewer and wider ones that cover the same area, one more or one less at a time, so nothing ever jumps.
import * as THREE from 'three';
const PER = 24, templates = new Map(); // hairs per instance
export const HAIR_MAX = 9000; // the most one head may use

function template(K) { // PER flat ribbons with K points each
  if (templates.has(K)) return templates.get(K); const n = PER * K * 2, a = new Float32Array(n * 3), idx = []; let o = 0;
  for (let s = 0; s < PER; s++) for (let k = 0; k < K; k++) for (const e of [-1, 1]) { a[o++] = s; a[o++] = k / (K - 1); a[o++] = e; }
  for (let s = 0; s < PER; s++) for (let k = 0; k < K - 1; k++) { const b = (s * K + k) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const t = { position: new THREE.BufferAttribute(a, 3), index: new THREE.BufferAttribute(new Uint16Array(idx), 1) }; templates.set(K, t); return t;
}
export async function loadHair(url) {
  const r = await fetch(url); if (!r.ok) return null; const b = await r.arrayBuffer(), hl = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), { g, K } = meta; let o = 4 + hl; const pad = (x) => (x + 3) & ~3;
  const P = new Int16Array(b, o, g * K * 3); o += pad(g * K * 6); const N = new Int8Array(b, o, g * K * 4); o += g * K * 4; const C = new Uint8Array(b, o, g * 4); o += g * 4; const lash = new Uint16Array(b, o, meta.lash + meta.keep); o += pad((meta.lash + meta.keep) * 2); const hw = new Uint8Array(b, o, meta.verts); o += pad(meta.verts); let scalp = null, drop = null; if (meta.long) { const c = new Int16Array(b, o, meta.ncap * 3); o += pad(meta.ncap * 6); const w = new Uint8Array(b, o, meta.ncap); o += pad(meta.ncap); const ix = new Uint16Array(b, o, meta.icap + meta.ihull); o += pad((meta.icap + meta.ihull) * 2); drop = new Uint16Array(b, o, meta.ndrop); o += pad(meta.ndrop * 2); scalp = { pos: Float32Array.from(c, (x) => x * 1e-5), w, idx: ix.slice(0, meta.icap), hull: ix.slice(meta.icap) }; } const shade = meta.hat ? new Uint8Array(b, o, meta.verts + (meta.ncap || 0)) : null;
  const pt = new Float32Array(g * K * 4), W = K + 1, nt = new Uint8Array(g * W * 4); const toLin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  for (let i = 0; i < g; i++) { let len = 0; for (let k = 0; k < K; k++) { const a = (i * K + k) * 3, t = (i * K + k) * 4; for (let c = 0; c < 3; c++) { pt[t + c] = P[a + c] * 1e-5; nt[(i * W + k) * 4 + c] = N[t + c] + 128; } if (k) len += Math.hypot(P[a] - P[a - 3], P[a + 1] - P[a - 2], P[a + 2] - P[a - 1]) * 1e-5; nt[(i * W + k) * 4 + 3] = N[t + 3] * 2; } for (let k = 0; k < K; k++) pt[(i * K + k) * 4 + 3] = len; for (let c = 0; c < 3; c++) nt[(i * W + K) * 4 + c] = Math.round(255 * Math.sqrt(toLin(C[i * 4 + c]))); nt[(i * W + K) * 4 + 3] = C[i * 4 + 3]; }
  if (/crew_04/.test(url)) for (let i = 0; i < g; i++) { const t = i * K * 4; if (Math.abs(pt[t]) > 0.06 && ((pt[t + 1] - 0.084) / 0.052) ** 2 + ((pt[t + 2] + 0.010) / 0.036) ** 2 < 1) for (let k = 0; k < K; k++) { pt[t + k * 4] = pt[t + k * 4 + 2] = 0; pt[t + k * 4 + 1] = 0.08 - k * 1e-5; pt[t + k * 4 + 3] = 1e-4; } } // no hair grows on an ear
  const tex = (d, w, type) => { const t = new THREE.DataTexture(d, w, g, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  return { id: url.match(/hair_(\w+)\.bin/)?.[1], meta, scalp, drop, shade, tP: tex(pt, K, THREE.FloatType), tN: tex(nt, W, THREE.UnsignedByteType), lash: new Uint16Array(lash), hw: new Uint8Array(hw) };
}
// one person's hair; `material` is a MeshStandardMaterial whose shader goes through hairVertex/hairFragment
export function makeHairMesh(H, material, restQ) {
  const T = template(H.meta.K), G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', T.position); G.setIndex(T.index); G.instanceCount = 1; G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.08, 0), 0.32); G.boundingBox = new THREE.Box3(new THREE.Vector3(-0.2, -0.2, -0.2), new THREE.Vector3(0.2, 0.3, 0.2));
  const m = new THREE.Mesh(G, material); m.name = 'strands'; m.userData.part = 'strands'; m.quaternion.copy(restQ).invert(); m.castShadow = false; m.receiveShadow = true; return m;
}
export const hairUniforms = (H) => { const d = H.meta; return { tHp: { value: H.tP }, tHn: { value: H.tN }, uHg: { value: new THREE.Vector4(d.g, d.K, d.w * 0.0005, d.fly) }, uHr: { value: new THREE.Vector4(Math.max(d.r[0], 5.8 * Math.sqrt(d.area / d.g)) * 1e-3, d.r[1] * 1e-3, d.layer * 1e-3, d.frizz * 1e-3) }, uHw: { value: new THREE.Vector4(d.wave * 1e-3, 1, 1, d.spec) }, uHs: { value: new THREE.Vector4(0, 0, 0, 0) }, uHq: { value: new THREE.Vector3() }, uHc: { value: new THREE.Vector4(1, 1, 0, -1) }, uHk: { value: new THREE.Vector4(d.root ?? 0.8, d.grey ?? 0, d.long ? 0.12 : 0.34, 0) } }; }; // uHw: wave, how much wider than real, pixel size at one metre, gloss. uHs: sway, w: how weightless it is. uHk: how dark the roots are, share of grey hairs, light that reaches the deepest
// px: size of one picture point at one metre; d: distance. Returns the number of triangles.
export function hairDetail(mesh, U, meta, d, px, share = 1) {
  const w0 = meta.w * 1e-3, want = Math.max(w0, 0.72 * px * Math.max(0.12, d)); let n = Math.min(HAIR_MAX * share, meta.hairs * w0 / want); n = Math.max(n, 160); const inst = Math.max(1, Math.round(n / PER)); mesh.geometry.instanceCount = inst; const K = Math.min(meta.K, d < (mesh.userData.K === 9 ? 1.05 : 0.95) ? 9 : d < 3 ? 6 : 4); if (mesh.userData.K !== K) { const T = template(K); mesh.userData.K = K; mesh.geometry.setIndex(T.index); mesh.geometry.setAttribute('position', T.position); } /* fewer points along each hair further away */ U.uHw.value.y = Math.min(40, meta.hairs / (inst * PER)); U.uHw.value.z = px; return inst * PER * (K - 1) * 2;
}
// The hair as a weight on a spring behind the head: turn the head and it comes after, overshoots a little and settles; slow and wide without weight, short and stiff on the ground
const hq = new THREE.Quaternion(), hr = new THREE.Quaternion(), hp = new THREE.Vector3(), hv = new THREE.Vector3(), hs = new THREE.Vector3();
export function hairSwing(mesh, U, dt, free) {
  const S = mesh.userData.swing ||= { q: new THREE.Quaternion(), v: new THREE.Vector3(), p: new THREE.Vector3(), u: new THREE.Vector3(), on: false }; mesh.matrixWorld.decompose(hp, hq, hs); const far = S.p.distanceTo(hp), out = U.uHq.value, sw = U.uHs.value;
  if (!S.on || far > 0.4 || dt > 0.25) { S.q.copy(hq); S.p.copy(hp); S.v.set(0, 0, 0); S.u.set(0, 0, 0); S.on = true; out.set(0, 0, 0); return; }
  const k = 210 + (30 - 210) * free, c = 8.5 + (2.3 - 8.5) * free, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { hr.copy(hq).multiply(hv4(S.q)); if (hr.w < 0) hr.set(-hr.x, -hr.y, -hr.z, -hr.w); hv.set(hr.x, hr.y, hr.z).multiplyScalar(2); S.v.addScaledVector(hv, k * h).multiplyScalar(Math.max(0, 1 - c * h)); const a = S.v.length() * h; if (a > 1e-7) { hr.setFromAxisAngle(hv.copy(S.v).normalize(), a); S.q.premultiply(hr).normalize(); } hv.copy(hp).sub(S.p); S.u.addScaledVector(hv, k * h).multiplyScalar(Math.max(0, 1 - c * h)); S.p.addScaledVector(S.u, h); }
  hr.copy(S.q).multiply(hv4(hq)); if (hr.w < 0) hr.set(-hr.x, -hr.y, -hr.z, -hr.w); hv.set(hr.x, hr.y, hr.z).multiplyScalar(2); const lim = 0.45 + 0.35 * free, l = hv.length(), g = (l > 1e-5 ? lim * Math.tanh(l / lim) / l : 1) * (0.5 + 0.5 * free); hr.copy(hq).invert(); out.copy(hv).multiplyScalar(g).applyQuaternion(hr);
  hv.copy(S.p).sub(hp).applyQuaternion(hr); const m = hv.length(), lm = 0.012 + 0.03 * free; if (m > 1e-6) hv.multiplyScalar(lm * Math.tanh(m / lm) / m); sw.x += hv.x; sw.y += hv.y; sw.z += hv.z;
}
const iq = new THREE.Quaternion(), hv4 = (q) => iq.copy(q).invert();
export const hairVertexHead = `
  uniform highp sampler2D tHp, tHn; uniform vec4 uHg, uHr, uHw, uHs, uHk; uniform vec3 uHq; uniform vec4 uHc; varying vec3 vDir, vCol; varying vec4 vHq; vec3 hSide, hPos, hNor;
  float hh(float n){ uint x = uint(n * 10.) * 2654435761u; x ^= x >> 15; x *= 2246822519u; x ^= x >> 13; x *= 3266489917u; x ^= x >> 16; return float(x >> 8) / 16777216.; }
  void hairPoint(){
    int G = int(uHg.x), K = int(uHg.y), id = gl_InstanceID * ${PER} + int(position.x + .5), row = id % G; float s = float(id % 8191), fk = uHg.y - 1.;
    float r1 = hh(s + .13), r2 = hh(s + 71.7), r3 = hh(s + 143.3), r4 = hh(s + 211.9), r5 = hh(s + 307.1), r6 = hh(s + 401.7);
    float t = mix(uHc.z * r2 * r4, 1., position.y), tl = t * (1. - .30 * r4 * r4); vec4 g0 = texelFetch(tHp, ivec2(0, row), 0); float len = max(g0.w, 1e-4);
    float x = clamp(tl + (r3 - .5) * uHr.x * 1.6 / len * (1. - t), 0., 1.) * fk; int i = int(min(floor(x), fk - 1.)); float f = x - float(i);
    vec3 a = texelFetch(tHp, ivec2(i, row), 0).xyz, b = texelFetch(tHp, ivec2(i + 1, row), 0).xyz; hPos = mix(a, b, f); vec3 e0 = i > 0 ? a - texelFetch(tHp, ivec2(i - 1, row), 0).xyz : b - a; vec3 T = mix(e0, b - a, smoothstep(0., 1., f + (i > 0 ? 0. : 1.))); T = T / max(length(T), 1e-7);
    vec4 n4 = mix(texelFetch(tHn, ivec2(i, row), 0), texelFetch(tHn, ivec2(i + 1, row), 0), f); vec3 N = n4.xyz * 2. - 1.; N -= T * dot(N, T); N = N / max(length(N), 1e-4); vec3 B = cross(T, N);
    float ang = r1 * 6.2832, rad = sqrt(r2), crop = 1. - smoothstep(.010, .024, len), rr = mix(uHr.x, mix(uHr.y, uHr.x, crop), smoothstep(0., 1., t)); vec2 q = vec2(cos(ang), sin(ang)) * rad;
    float w = len * 1e3; vec3 off = B * q.x * rr + N * q.y * min(rr, uHr.z) * smoothstep(0., .25, t);
    float ph = float(row) * 2.4; off += (B * sin(tl * len * 160. + ph) + N * .4 * sin(tl * len * 210. + ph * 1.7)) * uHw.x * smoothstep(0., .5, t);
    off += (B * sin(tl * len * 330. + s) + N * cos(tl * len * 290. + s * 1.3)) * uHr.w * smoothstep(0., .4, t) * (.3 + r6);
    float stray = step(r5, uHg.w); off += stray * (N * (.10 + .30 * r6) + B * (r1 - .5) * .7) * t * t * min(len, .045); // hairs that will not lie down
    float hang = smoothstep(.35, 1., t) * smoothstep(.04, .12, len); off += uHs.xyz * hang * (.6 + .4 * r2);
    vec3 mid = vec3(0., .112, -.012); if (uHs.w > 0.) { // without weight no hair knows where down is: it leaves the scalp the way it grew, bends away from the head and ends in a loose curl
      vec3 p1 = texelFetch(tHp, ivec2(1, row), 0).xyz, pe = texelFetch(tHp, ivec2(K - 1, row), 0).xyz, R = normalize(g0.xyz - mid), d0 = normalize(p1 - g0.xyz + R * 1e-5), d1 = normalize(pe - g0.xyz + R * 1e-5); float front = smoothstep(.15, .75, R.z), ga = hh(float(row) + .7) - .5, gb = hh(float(row) * 1.3 + 91.) - .5;
      vec3 lock = vec3(sin(R.y * 17. + R.z * 9. + 1.), sin(R.x * 19. + R.z * 8. + 2.), sin(R.x * 13. - R.y * 15.)) * .26 + (vec3(ga, gb, hh(float(row) * 2.1 + 17.) - .5) * .11), one = (vec3(r1, r3, r6) - .5) * .05; { vec3 ce = floor(g0.xyz * vec3(46., 46., 46.) + sin(g0.yzx * 70.) * .35); float cn = dot(ce, vec3(1., 17., 71.)) + 900.; lock += (vec3(hh(cn), hh(cn + 31.3), hh(cn + 77.7)) - .5) * .62; ph = hh(cn + 5.1) * 6.2832 + (r1 - .5) * .5; } /* neighbours float together, in locks that taper */  float low = smoothstep(.30, -.40, R.y), lift = clamp(.115 / max(len, .01), .45, 1.1) * (.85 + .35 * r4 * r4) * (1. - .62 * low); // the same height all over the head, however long the hair is there
      vec3 D0 = normalize(d0 * .8 + R * lift * .8 + vec3(0., .12, -.12) * front), D1 = normalize(R * lift * 1.15 + d1 * .70 + lock + one - vec3(0., .30, 0.) * low), D2 = normalize(d1 * 1.1 + R * lift * (.05 + .35 * r2) + lock.zxy * 1.25 + one * 2.5);
      float u = tl, u2 = u * u, u3 = u2 * u, L = len * (.92 + .08 * r2) + .022 * low; vec3 F = g0.xyz + L * (D0 * (u - u2 + u3 / 3.) + D1 * (u2 - u3 * 2. / 3.) + D2 * u3 / 3.), pr = cross(D1, lock + R.zxy * .5); pr /= max(length(pr), 1e-3);
      F += (pr * sin(u * len * 46. + ph) + cross(pr, D1) * cos(u * len * 38. + ph * 1.3)) * .0050 * smoothstep(.1, .8, u); vec3 Tf = normalize(D0 * (1. - u) * (1. - u) + D1 * 2. * u * (1. - u) + D2 * u2); float fl = uHs.w * smoothstep(.012, .03, len); hPos = mix(hPos, F, fl); T = normalize(mix(T, Tf, fl) + 1e-5); N = normalize(mix(N, R, fl)); off *= mix(1., 1.15 - .55 * t * t, fl); n4.a = mix(n4.a, max(n4.a, .25 + .75 * smoothstep(.05, .5, t)), fl); }
    { float k = smoothstep(.05, 1., t) * smoothstep(.035, .13, len); vec3 a = uHq * k * (.75 + .5 * r2); hPos += cross(a, hPos - mid) - (hPos - mid) * dot(a, a) * .5; } // the ends come after the head
    hPos += off; hNor = N; vDir = T; vec4 c = texelFetch(tHn, ivec2(K, row), 0); vCol = c.rgb * c.rgb * (.72 + .56 * r6) * mix(vec3(1.), vec3(1.10, 1., .86), (r1 - .5) * .7);
    vCol = mix(vec3(dot(vCol, vec3(.3, .55, .15))) * vec3(1.04, 1., .93), vCol, uHc.x) * uHc.y;
    { float gr = hh(s + 503.3) < uHk.y ? 1. : 0.; vCol = mix(vCol, min(vec3(.46, .45, .43), vCol * 5. + .045) * (.7 + .5 * r6), gr * .85); vCol *= mix(uHk.x, 1., smoothstep(0., .30, t)); }
    vCol *= 1. + uHs.w * (.12 + .38 * smoothstep(.25, 1., t)); /* loose hair lets the light in */ float deep = (q.y * .5 + .5) * .3 + n4.a * .7; vHq = vec4(t, mix(deep, 1., stray), r4 - .5, crop); hSide = vec3(1. - .75 * smoothstep(.55, 1., t), stray, c.a); if (texelFetch(tHp, ivec2(0, row), 0).y < uHc.w) hSide.x = -1.; }`;
export const hairProject = `
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.); vDir = normalize(normalMatrix * vDir); { vec3 vd = normalize(mvPosition.xyz), sd = cross(vDir, vd); sd /= max(length(sd), 1e-3);
    float px = uHw.z * -mvPosition.z, hw = uHg.z * mix(uHw.y, 1., hSide.y) * hSide.x; hw = max(hw, px * mix(.30, .22, hSide.y)); mvPosition.xyz += sd * position.z * hw; } gl_Position = projectionMatrix * mvPosition; if (hSide.x < 0.) gl_Position = vec4(2., 2., 2., 1.);`;
