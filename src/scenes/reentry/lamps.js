// The lamps of the country behind Port Meridian: the same towns and roads that lib/space/region.js paints, here as lights. Metres, the spaceport's own axes.
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Somebody is always on the road: cars far out on the way in from the town, two lights in front, a dimmer red one behind
export function createCars(soft, engine) {
  const L = [[0, 1], [1, 0.62], [2, 0.31]].map(([i, k0]) => { const l = soft([0, 0.8, 0, 1.6, 0.8, 0, -4.4, 0.9, 0], i === 1 ? [160, 12, 6, 160, 12, 6, 40, 30, 20] : [900, 820, 640, 900, 820, 640, 60, 5, 3], engine, 'car', { reach: 16000, far: 1.6e7, size: 0.4 }); return { l, i, k0 }; }), group = L.map((c) => c.l.object3D);
  return { group, update(dt, t) { for (const c of L) { const k = (c.k0 + t * (c.i === 1 ? -1 : 1) * (21 + 3 * c.i) / 6400 + 8) % 1, x = -8200 + 6400 * k, z = (0.19 + 0.5 * Math.sin(Math.max(-x / 1000 - 1.4, 0) * 0.23)) * 1000, o = c.l.object3D; o.position.set(x, 1, z + 4 * c.i); c.l.update(); } }, dispose() { L.forEach((c) => c.l.dispose()); } };
}
export function countryLamps() {
  let s = 4321; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, P = [], C = [], sodium = [1, 0.50, 0.15], white = [0.95, 0.92, 0.80], green = [0.7, 1, 0.75];
  const lamp = (x, z, k, h = 7) => { const c = R() < 0.72 ? sodium : R() < 0.9 ? white : green, b = k * (0.45 + 1.1 * R()); P.push(x, h, z); C.push(c[0] * b, c[1] * b, c[2] * b); };
  // towns: lamps along crooked blocks, thinning out towards the edge
  const town = (x, z, rx, rz, n, turn) => { const c = Math.cos(turn), q = Math.sin(turn); for (let i = 0, tries = 0; i < n && tries < n * 9; tries++) { const a = R() * TAU, r = Math.sqrt(R()), u = Math.cos(a) * r, v = Math.sin(a) * r; if (R() > 1.15 - r * r + 0.3 * Math.sin(a * 3 + 1)) continue; let px = u * rx, pz = v * rz; const big = R() < 0.35 ? 340 : 85; if (R() < 0.5) px = Math.round(px / big) * big; else pz = Math.round(pz / big) * big; lamp(x + px * c - pz * q + (R() - 0.5) * 8, z + px * q + pz * c + (R() - 0.5) * 8, big > 100 ? 60 : 26); i++; } };
  town(-8600, 3400, 2700, 4700, 2900, 0); town(-15000, -9000, 4300, 4300, 2600, 0.3); town(-2700, 1150, 520, 380, 260, 0);
  // roads
  for (let z = -26000; z < 26000; z += 95) { const y = z / 1000; lamp((-8.9 - 0.55 * Math.sin(0.21 * y)) * 1000, z, 34, 9); if (Math.abs(z) % 380 < 190) lamp((-19.5 - 1.4 * Math.sin(0.09 * y + 1)) * 1000, z, 34, 9); }
  for (let x = -1520; x > -9000; x -= 62) lamp(x, (0.19 + 0.5 * Math.sin(Math.max(-x / 1000 - 1.4, 0) * 0.23)) * 1000, 40, 9);
  for (let i = 0; i < 420; i++) { const x = -4000 - 26000 * R(), z = (R() - 0.5) * 42000; if (x > -6400 && x < -3300) continue; const n = R() < 0.3 ? 2 + Math.floor(R() * 7) : 1; for (let k = 0; k < n; k++) lamp(x + (R() - 0.5) * 220, z + (R() - 0.5) * 220, 24); } // farms and hamlets
  for (let i = 0; i < 9; i++) lamp(1500 + 21000 * R(), clamp((R() - 0.4) * 30000, -14000, 15000), 60, 6); // boats
  return { P, C };
}
