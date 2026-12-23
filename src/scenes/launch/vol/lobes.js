// The smoke's skeleton: a few hundred round lobes, each following its own closed-form path (thrown out, braked, lifted, carried by the wind, growing, rolling). A pure function of the clock, so any moment can be reached directly.
import * as THREE from 'three';
export const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const WIND = [1.6, 0, 1.9];
const ROWS = 4; // texels per lobe: [pos, r] [quat] [seed, tone] [way since the last picture, heat]

export class Lobes {
  constructor(list) { this.list = list; this.bury(); this.n = this.list.length; this.data = new Float32Array(this.n * ROWS * 4); this.tex = new THREE.DataTexture(this.data, ROWS, this.n, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.live = []; }
  // Most lobes lie inside the heap, where nobody sees them. Find out once, at half-second marks, which ones reach the open air; the others are not drawn.
  bury() { const S = 0.5, o = [0, 0, 0, 0], N = 32, dirs = []; for (let i = 0; i < N; i++) { const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([r * Math.cos(a), y, r * Math.sin(a)]); } for (const l of this.list) l.seen = new Set();
    const T0 = Math.min(...this.list.map((l) => l.t0)), T1 = Math.max(...this.list.map((l) => l.t0)) + 4, C = 12; this.S = S;
    for (let q = Math.floor(T0 / S); q * S < T1 + S; q++) { const T = q * S, P = [], map = new Map(), key = (x, y, z) => (x + 64) * 65536 + (y + 64) * 256 + z + 64;
      for (const l of this.list) { const age = T - l.t0; if (age <= 0 || age > l.life) { l.seen.add(q); continue; } path(l, age, o); const e = { l, x: o[0], y: o[1], z: o[2], r: o[3] }; P.push(e); const c = e.r * 0.78; if (c < 1.5) continue; for (let x = Math.floor((e.x - c) / C); x <= Math.floor((e.x + c) / C); x++) for (let y = Math.floor((e.y - c) / C); y <= Math.floor((e.y + c) / C); y++) for (let z = Math.floor((e.z - c) / C); z <= Math.floor((e.z + c) / C); z++) { const k = key(x, y, z); let b = map.get(k); if (!b) map.set(k, b = []); b.push(e); } }
      for (const e of P) { let open = false; for (const d of dirs) { const R = e.r * 1.16, x = e.x + d[0] * R, y = e.y + d[1] * R, z = e.z + d[2] * R; if (y < -1) continue; const b = map.get(key(Math.floor(x / C), Math.floor(y / C), Math.floor(z / C))); let hid = false; if (b) for (const f of b) if (f !== e) { const u = x - f.x, v = y - f.y, w = z - f.z, c = f.r * 0.78; if (u * u + v * v + w * w < c * c) { hid = true; break; } } if (!hid) { open = true; break; } } if (open) { e.l.seen.add(q); } }
      // small groups that have flown off on their own look like balls: leave them out
      const G = 14, cells = new Map(), kc = (e) => key(Math.floor(e.x / G), Math.floor(e.y / G), Math.floor(e.z / G)); for (const e of P) { const k = kc(e); let b = cells.get(k); if (!b) cells.set(k, b = []); b.push(e); }
      for (const s of P) { if (s.g) continue; const g = [s]; s.g = g; for (let i = 0; i < g.length; i++) { const e = g[i], x = Math.floor(e.x / G), y = Math.floor(e.y / G), z = Math.floor(e.z / G); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) for (const f of cells.get(key(x + u, y + v, z + w)) || []) { if (f.g) continue; const c = (e.r + f.r) * 0.66; if ((e.x - f.x) ** 2 + (e.y - f.y) ** 2 + (e.z - f.z) ** 2 < c * c) { f.g = g; g.push(f); } } } }
      for (const e of P) if (e.g.length < Math.min(40, P.length * 0.1) && T - e.l.t0 > 0.7) e.l.alone = true; }
    this.list = this.list.filter((l) => !l.alone); }
  // state at T; v is measured from T0, the moment of the picture before
  at(T, dT) { const D = this.data, live = this.live; live.length = 0; let k = 0; const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    const q0 = Math.floor(T / this.S); for (const l of this.list) { const age = T - l.t0; if (age <= 0 || age > l.life || !(l.seen.has(q0) || l.seen.has(q0 + 1))) continue; path(l, age, a); path(l, Math.max(age - dT, 0), b); const i = k * ROWS * 4, th = l.spin * (1 - Math.exp(-age / l.spinT)) * l.spinT, s = Math.sin(th / 2), q = l.q0, ax = l.axis;
      let r = a[3]; const left = l.life - age; if (left < 1) r *= left; if (r < 0.3) continue;
      D[i] = a[0]; D[i + 1] = a[1]; D[i + 2] = a[2]; D[i + 3] = r;
      const x = ax[0] * s, y = ax[1] * s, z = ax[2] * s, w = Math.cos(th / 2); D[i + 4] = w * q[0] + x * q[3] + y * q[2] - z * q[1]; D[i + 5] = w * q[1] - x * q[2] + y * q[3] + z * q[0]; D[i + 6] = w * q[2] + x * q[1] - y * q[0] + z * q[3]; D[i + 7] = w * q[3] - x * q[0] - y * q[1] - z * q[2];
      D[i + 8] = l.seed[0] + age * 0.012; D[i + 9] = l.seed[1] - age * 0.03; D[i + 10] = l.seed[2]; D[i + 11] = Math.min(l.tone, 0.99) + (l.soft ? 2 : 0); // 2 added: exhaust, broad and soft; the others are steam, crisp
      D[i + 12] = a[0] - b[0]; D[i + 13] = a[1] - b[1]; D[i + 14] = a[2] - b[2]; D[i + 15] = l.heat * Math.exp(-age / l.cool);
      live.push(a[0], a[1], a[2], r); k++; }
    this.count = k; this.tex.needsUpdate = true; return k; }
}
function path(l, t, o) { const e = (1 - Math.exp(-l.k * t)) / l.k, up = l.lift * (t - (1 - Math.exp(-0.8 * t)) / 0.8), w = t * t / (t + 2.5), m = l.mean * t / (t + 1.2), f = l.f;
  o[0] = l.p[0] + l.v[0] * e + WIND[0] * w * l.wind + m * Math.sin(f[0] * t + f[3]); o[1] = l.p[1] + l.v[1] * e + up + m * 0.6 * Math.sin(f[1] * t + f[4]); o[2] = l.p[2] + l.v[2] * e + WIND[2] * w * l.wind + m * Math.sin(f[2] * t + f[5]);
  o[3] = l.r0 + (l.r1 - l.r0) * (1 - Math.exp(-t / l.grow)) + l.creep * t; const lo = l.floor + o[3] * l.sit; if (o[1] < lo) o[1] = lo; }

export function lobe(R, o) { const v = o.v || [0, 0, 0], h = Math.hypot(v[0], v[2]) || 1, u = R() * 6.283, z = R() * 2 - 1, c = Math.sqrt(1 - z * z), qa = R() * 3.14;
  return { t0: 0, life: 1e3, p: [0, 0, 0], v, k: 0.9, lift: 3, wind: 1, mean: 1.5 + R() * 1.5, r0: 3, r1: 12, grow: 1.4, creep: 0.35, floor: 0, sit: 0.15, heat: 0, cool: 0.4, tone: 0.5, spin: 0.9, spinT: 2.5,
    f: [0.3 + R() * 0.4, 0.3 + R() * 0.4, 0.3 + R() * 0.4, R() * 6, R() * 6, R() * 6], axis: [v[2] / h, 0.0001, -v[0] / h], q0: [c * Math.cos(u) * Math.sin(qa), z * Math.sin(qa), c * Math.sin(u) * Math.sin(qa), Math.cos(qa)], seed: [R(), R(), R()], ...o }; }

// How far the smoke is thrown differs from one direction to the next, and wanders: that makes a few big heaps and not a ring of balls.
const uneven = (a, b, T, s) => 0.5 + 0.5 * Math.sin(a * 2.3 + s + 1.1 * Math.sin(T * 0.9 + s)) * Math.cos(b * 3.1 + s * 2 + T * 0.6) + 0.25 * Math.sin(a * 5.1 - T * 1.7 + s);

// Steam and exhaust on the ground: the jet out of the trench, the splash off the table, steam from the water.
export function padLobes(motion) { const R = rng(4711), L = [], n = () => (R() + R() + R() - 1.5) / 1.5, m = {};
  // the trench jet, thrown up the ramp to the north
  for (let T = -2.75; T < 7.5;) { motion(T, m); const thr = Math.max(m.throttle, 0.18), take = Math.exp(-Math.max(0, m.h - 14) / 26); const rate = (120 + 130 * THREE.MathUtils.smoothstep(T, -1.3, -0.9) * THREE.MathUtils.smoothstep(T, 0.8, 0.2)) * (0.25 + 0.75 * thr) * (0.10 + 0.90 * take); T += 1 / rate * (0.6 + 0.8 * R()); if (T < -2.72) T = -2.72;
    // the first seconds: steam and half thrust, thrown steeply up out of the ramp; then the full jet, low and fast
    const full = THREE.MathUtils.smoothstep(T, -1.35, -0.55), e0 = R(), el = THREE.MathUtils.lerp(28 + 40 * e0, 2 + 27 * e0, full) * Math.PI / 180, az = n() * 0.62, un = uneven(az * 2.2, el * 2.4, T, 0.7), sp = THREE.MathUtils.lerp(24 + 30 * un, (34 + 82 * un * Math.cos(el * 0.6)) * (0.42 + 0.58 * thr), full) * (0.74 + 0.26 * Math.sqrt(R())) * (0.35 + 0.65 * take), big = R();
    L.push(lobe(R, { t0: T, p: [n() * 5, -4 + R() * 4, -238 - R() * 14], v: [Math.sin(az) * Math.cos(el) * sp, Math.sin(el) * sp, -Math.cos(az) * Math.cos(el) * sp], k: 0.8 + 0.12 * R(), soft: R() > 0.45 - 0.25 * full, lift: 1.8 + 2.4 * R(), r0: 2.4 + 1.2 * R(), r1: 4.4 + 7.5 * big ** 4 + 2.6 * R(), grow: 0.6 + 0.6 * R(), creep: 0.45, heat: thr, cool: 0.3 + 0.2 * R(), tone: 0.35 + 0.4 * R(), spin: 0.5 + 0.9 * R() })); }
  // the splash off the table and the deck, all round, strongest once the flame plays on the table from above
  for (let T = -2.3; T < 7.8;) { motion(T, m); const open = Math.min(1, Math.max(0, (m.h - 0.5) / 9)), fade = Math.exp(-Math.max(0, m.h - 30) / 30), f = Math.max(m.throttle, 0.1) * (0.16 + 0.84 * open) * fade; T += 1 / (250 * f + 5) * (0.6 + 0.8 * R());
    const a = R() * 6.283, e0 = R(), side = Math.max(0, Math.cos(a)) ** 2, el = (3 + 36 * e0 ** 1.7 * (1 - 0.72 * side)) * Math.PI / 180, sp = (22 + (58 - 22 * side) * uneven(a, el, T, 2.9)) * (0.70 + 0.30 * Math.sqrt(R())) * (0.35 + 0.65 * open) * (0.4 + 0.6 * fade), big = R(), rr = 9 + 4 * R(), c = Math.cos(a), s = Math.sin(a);
    L.push(lobe(R, { t0: T, p: [c * rr, 1 + R() * 3, -190 + s * rr], v: [c * Math.cos(el) * sp, Math.sin(el) * sp, s * Math.cos(el) * sp], k: 0.85 + 0.15 * R(), soft: true, lift: 1.6 + 2.8 * R(), r0: 1.6 + 1.2 * R(), r1: 2.8 + 6.5 * big ** 4 + 2 * R(), grow: 1.2 + 0.8 * R(), creep: 0.45, heat: 0.75 * f, cool: 0.25 + 0.2 * R(), tone: 0.45 + 0.4 * R(), spin: 0.4 + 0.9 * R() })); }
  // water flashing to steam round the table and along the trench: white
  for (let T = -2.9; T < 1.5;) { T += 0.04 + 0.04 * R(); const tr = R() < 0.45, z = tr ? -200 - R() * 44 : -190 + n() * 12, x = tr ? (R() < 0.5 ? -7 : 7) : n() * 13;
    L.push(lobe(R, { t0: T, p: [x, 0.5, z], v: [n() * 9, 5 + 7 * R(), n() * 9], k: 1.2, lift: 2 + 2 * R(), r0: 0.8, r1: 3 + 3.5 * R(), grow: 1.0, creep: 0.5, heat: 0, tone: 0.95, spin: 0.7 })); }
  // the water that is left boils off in crisp heaps in front of the table and at the trench mouth, and takes over as the light goes
  for (let T = 1.2; T < 9;) { T += 0.022 + 0.022 * R(); const tr = R() < 0.4, a = -1.1 + 2.2 * R(), q = 14 + 34 * Math.sqrt(R()), x = tr ? n() * 16 : Math.cos(a) * q, z = tr ? -240 - R() * 34 : -190 + Math.sin(a) * q * 1.5, big = R(), w = uneven(a * 1.7, z * 0.05, T * 0.4, 4.1);
    L.push(lobe(R, { t0: T, p: [x, 0, z], v: [6 + n() * 9, 5 + 9 * R() * w, n() * 10], k: 0.9, lift: 1.4 + 2.6 * R() * w, r0: 1.2 + R(), r1: 2.6 + 2.4 * R() + 4 * big ** 4, grow: 1.4, creep: 0.4, heat: 0, tone: 0.75 + 0.2 * R(), spin: 0.6 })); }
  return new Lobes(L); }
