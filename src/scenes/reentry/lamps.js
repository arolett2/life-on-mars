// The lamps of the country behind Port Meridian: the same towns and roads that lib/space/region.js paints, here as lights. Metres, the spaceport's own axes.
import * as THREE from 'three';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Somebody is always on the road: cars far out on the way in from the town, two lights in front, a dimmer red one behind
export function createCars(soft, engine) {
  const L = [[0, 1], [1, 0.62], [2, 0.31]].map(([i, k0]) => { const l = soft([0, 0.8, 0, 1.6, 0.8, 0, -4.4, 0.9, 0], i === 1 ? [160, 12, 6, 160, 12, 6, 40, 30, 20] : [900, 820, 640, 900, 820, 640, 60, 5, 3], engine, 'car', { reach: 16000, far: 1.6e7, size: 0.4 }); return { l, i, k0 }; }), group = L.map((c) => c.l.object3D);
  return { group, update(dt, t) { for (const c of L) { const k = (c.k0 + t * (c.i === 1 ? -1 : 1) * (21 + 3 * c.i) / 6400 + 8) % 1, x = -8200 + 6400 * k, z = (0.19 + 0.5 * Math.sin(Math.max(-x / 1000 - 1.4, 0) * 0.23)) * 1000, o = c.l.object3D; o.position.set(x, 1, z + 4 * c.i); c.l.update(); } }, dispose() { L.forEach((c) => c.l.dispose()); } };
}
// The port is awake while it waits: red lamps on the roof of the hall that swell and fade, one after the other, and somebody who drives along its foot, there and back, and stops at the door
export function createNightPort(soft, engine, floor) {
  const dim = (l) => { const m = l.object3D.material, u = (m.uniforms.uB = { value: 0 }); m.fragmentShader = m.fragmentShader.replace('void main(){', 'uniform float uB; void main(){').replace('vC * d', 'vC * uB * d'); return u; };
  const red = [70, 3.5, 1.2], roof = [[-458, 118, -168], [-458, 118, -290]].map((p) => { const l = soft(p, red, engine, 'roof lamp', { reach: 16000, size: 0.6 }); return { l, u: dim(l) }; });
  const van = [[1, [60, 54, 40, 60, 54, 40, 34, 2, 1, 5, 3, 1]], [-1, [60, 54, 40, 60, 54, 40, 34, 2, 1, 5, 3, 1]]].map(([s, c]) => ({ s, l: soft([0.7, 0.8, 2.6 * s, -0.7, 0.8, 2.6 * s, 0, 1, -2.6 * s, 0, 2.4, 0.4 * s], c, engine, 'van', { reach: 16000, size: 0.4 }) })), object3D = new THREE.Group(); object3D.add(...roof.map((r) => r.l.object3D), ...van.map((v) => v.l.object3D));
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  return { object3D, update(dt, t) { roof.forEach((r, i) => { const q = (t / 2.4 + i * 0.5) % 1; r.u.value = 0.05 + ease(q / 0.16) * (1 - ease((q - 0.34) / 0.22)); r.l.update(); });
    const k = (t + 6) % 110, back = k >= 55, q = back ? k - 55 : k, z = -96 - 128 * ease(q / 21) - 210 * ease((q - 27) / 27), zz = back ? -530 - z : z, x = -424; /* a stop of six seconds in front of the door */ van.forEach((v) => { v.l.object3D.visible = (v.s > 0) === back; v.l.object3D.position.set(x, floor(x, zz) + 0.1, zz); v.l.update(); }); }, dispose() { roof.forEach((r) => r.l.dispose()); van.forEach((v) => v.l.dispose()); } };
}
export function countryLamps() {
  let s = 4321; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, P = [], C = [], sodium = [1, 0.50, 0.15], white = [0.95, 0.92, 0.80], green = [0.7, 1, 0.75];
  const bell = () => Math.sqrt(-2 * Math.log(R() + 1e-6)) * Math.cos(TAU * R()), GP = [], GC = [];
  const lamp = (x, z, k, h = 7, spread = 0.45, warm = 0.72) => { const c = R() < warm ? sodium : R() < 0.7 ? white : green, b = k * Math.exp(spread * bell() - spread * spread * 0.4); P.push(x, h, z); C.push(c[0] * b, c[1] * b, c[2] * b); };
  // towns grow along their streets: a few long bright ones that bend with the land, many short dim ones off them, dark gaps, yards and works in white. No two lamps are equally strong from the air: one stands under a tree, one looks this way, one is out
  const town = (x, z, rx, rz, n, turn) => {
    const c = Math.cos(turn), q = Math.sin(turn), from = P.length / 3, put = (u, v, k, sp, w) => lamp(x + u * c - v * q, z + u * q + v * c, k, 7, sp, w), edge = (u, v) => { const a = Math.atan2(v / rz, u / rx); return Math.hypot(u / rx, v / rz) / (0.78 + 0.16 * Math.sin(a * 3 + 1 + x) + 0.10 * Math.sin(a * 7 + z)); };
    for (let guard = 0; P.length / 3 - from < n && guard < 4000; guard++) {
      const a = R() * TAU, r = R() ** 0.72; let u = Math.cos(a) * r * rx * 0.9, v = Math.sin(a) * r * rz * 0.9; const main = R() < 0.10, core = Math.exp(-r * r * 3.2); let h = (R() < 0.5 ? 0 : Math.PI / 2) + (u / rx) * 0.7 + (v / rz) * 0.5 + 0.10 * bell(); const len = main ? 900 + 2200 * R() : 90 + 420 * R() * R(), gap = main ? 52 : 34 + 26 * R(), bend = (main ? 0.00012 : 0.0005) * bell(), k = (rx < 1000 ? 0.4 : 1) * (main ? 26 : 5 + 7 * core) * Math.exp(0.45 * bell());
      for (let d = 0; d < len; d += gap) { u += Math.cos(h) * gap; v += Math.sin(h) * gap; h += bend * gap; const e = edge(u, v); if (e > 1 || R() < 0.10 + 0.55 * Math.max(0, e - 0.45) * (main ? 0.4 : 1)) continue; put(u + 5 * bell(), v + 5 * bell(), k, main ? 0.45 : 0.85, main ? 0.93 : 0.74); }
      if (R() < 0.035) { const m = 5 + Math.floor(R() * 14); for (let i = 0; i < m; i++) put(u + 38 * bell(), v + 38 * bell(), 24, 0.7, 0.12); } // a yard, a works, a playing field
    }
    // what the air over a town gives back of its light: broad, faint, orange, strongest in the middle
    for (let i = 0, m = n > 1000 ? Math.round(n / 46) : 0; i < m; i++) { const u = bell() * rx * 0.36, v = bell() * rz * 0.36, b = 0.55 + 0.6 * R(); GP.push(x + u * c - v * q, 60, z + u * q + v * c); GC.push(b, b * 0.56, b * 0.24); } };
  town(-8600, 3400, 2700, 4700, 3500, 0); town(-15000, -9000, 4300, 4300, 2700, 0.3); town(-2700, 1150, 520, 380, 230, 0);
  // roads
  for (let z = -26000; z < 26000; z += 95) { const y = z / 1000; lamp((-8.9 - 0.55 * Math.sin(0.21 * y)) * 1000, z, 17, 9, 0.6); if (Math.abs(z) % 380 < 190) lamp((-19.5 - 1.4 * Math.sin(0.09 * y + 1)) * 1000, z, 17, 9, 0.6); }
  for (let x = -1520; x > -9000; x -= 62) lamp(x, (0.19 + 0.5 * Math.sin(Math.max(-x / 1000 - 1.4, 0) * 0.23)) * 1000, 13, 9, 0.5);
  for (let i = 0; i < 420; i++) { const x = -4000 - 26000 * R(), z = (R() - 0.5) * 42000; if (x > -6400 && x < -3300) continue; const n = R() < 0.3 ? 2 + Math.floor(R() * 7) : 1; for (let k = 0; k < n; k++) lamp(x + (R() - 0.5) * 220, z + (R() - 0.5) * 220, 13, 7, 0.8); } // farms and hamlets
  for (let i = 0; i < 9; i++) lamp(1500 + 21000 * R(), clamp((R() - 0.4) * 30000, -14000, 15000), 60, 6); // boats
  return { P, C, GP, GC };
}
