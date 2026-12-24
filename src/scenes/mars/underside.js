// What one sees standing under the ship: the plumbing on the closed floor above the four bells, and the shoes in which the struts of the legs end. In the axes of sets/mars_ship.glb (metres, y up, engines at 1.32 m on the diagonals).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FLOOR = 4.62, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), at = (r, a, y) => V(Math.sin(a) * r, y, Math.cos(a) * r);

export async function createUnderside(ctx) {
  const parts = { dark: [], steel: [], cloth: [], cable: [] }, up = V(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const add = (k, g, p, rot, s) => { if (rot?.isVector3) q.setFromUnitVectors(up, rot.clone().normalize()); else q.setFromEuler(rot || new THREE.Euler()); g.applyMatrix4(m.compose(p, q, s || V(1, 1, 1))); g.deleteAttribute('uv1'); parts[k].push(g.index ? g.toNonIndexed() : g); };
  const rod = (k, a, b, r, n = 12) => add(k, new THREE.CylinderGeometry(r, r, a.distanceTo(b), n, 1), a.clone().lerp(b, 0.5), b.clone().sub(a)), tube = (k, pts, r, n = 24) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35), n, r, 7); parts[k].push(g.toNonIndexed()); };
  const box = (k, w, h, d, p, ry = 0) => add(k, new THREE.BoxGeometry(w, h, d), p, new THREE.Euler(0, ry, 0));
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, r0 = i % 2 ? 1.72 : 0.5; box('dark', 0.035, 0.09, 2.22 - r0, at((2.22 + r0) / 2, a, FLOOR - 0.045), a); box('dark', 0.11, 0.012, 2.22 - r0, at((2.22 + r0) / 2, a, FLOOR - 0.092), a); } // ribs with a flange
  for (const [r, t, y] of [[2.24, 0.045, 0.03], [1.70, 0.028, 0.06], [0.5, 0.035, 0.05]]) add('dark', new THREE.TorusGeometry(r, t, 8, 56), V(0, FLOOR - y, 0), new THREE.Euler(Math.PI / 2, 0, 0));
  add('steel', new THREE.SphereGeometry(0.30, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), V(0, FLOOR, 0), null, V(1, 0.62, 1)); add('steel', new THREE.CylinderGeometry(0.37, 0.37, 0.035, 28), V(0, FLOOR - 0.02, 0)); for (let i = 0; i < 14; i++) add('dark', new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6), at(0.335, i / 14 * TAU, FLOOR - 0.045)); // the outlet of the tank above
  const RING = FLOOR - 0.24; add('steel', new THREE.TorusGeometry(1.92, 0.042, 9, 64), V(0, RING, 0), new THREE.Euler(Math.PI / 2, 0, 0)); for (let i = 0; i < 12; i++) { const a = (i + 0.25) / 12 * TAU; box('dark', 0.05, 0.25, 0.03, at(1.92, a, FLOOR - 0.13), a); box('dark', 0.10, 0.03, 0.12, at(1.92, a, RING - 0.03), a); }
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * TAU / 4, b = i * TAU / 4, y = FLOOR;
    tube('steel', [at(0.2, a, y - 0.14), at(0.42, a, y - 0.22), at(0.62, a + 0.05, y - 0.25), at(0.86, a, y - 0.27)], 0.075, 14); add('steel', new THREE.CylinderGeometry(0.115, 0.115, 0.03, 18), at(0.52, a, y - 0.24), at(1, a, 0)); // to the pumps
    tube('steel', [at(1.92, a - 0.16, RING), at(1.72, a - 0.18, RING - 0.03), at(1.6, a - 0.12, RING - 0.12), at(1.5, a - 0.03, RING - 0.16)], 0.03, 12);
    // two bottles of helium in their straps, wrapped in foil
    for (const s of [-1, 1]) { const p = at(1.44, b + s * 0.17, y - 0.25); add('cloth', new THREE.SphereGeometry(0.195, 24, 16), p); for (const t of [-0.07, 0.07]) add('dark', new THREE.TorusGeometry(Math.sqrt(0.2 ** 2 - t * t), 0.008, 5, 28), p.clone().add(at(t, b, 0)), new THREE.Euler(0, b, 0)); rod('steel', p.clone().add(V(0, -0.19, 0)), p.clone().add(V(0, -0.24, 0)), 0.022, 8); tube('steel', [p.clone().add(V(0, -0.235, 0)), p.clone().add(at(-0.12, b, -0.21)), at(1.12, b + s * 0.1, y - 0.14), at(0.92, b + s * 0.34, y - 0.06)], 0.012, 16); }
    box('dark', 0.34, 0.14, 0.24, at(1.98, b + 0.42, y - 0.09), b + 0.42); box('steel', 0.28, 0.015, 0.18, at(1.98, b + 0.42, y - 0.166), b + 0.42);           // a box of valves and its lid
    for (const [k, r, c] of [[0, 0.016, 0.10], [1, 0.012, 0.13], [2, 0.020, 0.07]]) tube('cable', [at(1.86, b + 0.42 + k * 0.02, y - c), at(1.62, b + 0.50 - k * 0.03, y - c - 0.03), at(1.25 - k * 0.05, b + 0.36 + k * 0.03, y - c), at(0.95, b + 0.40 - k * 0.05, y - c - 0.02), at(0.60 + k * 0.03, b + 0.30 + k * 0.12, y - 0.05)], r, 30);
    // the shoes: every strut of a leg ends in a ball between two cheeks under the ring
    for (const s of [-1, 1]) for (const [x, t, h, r, top] of [[2.75, 1.75, 5.35, 0.10, 5.50], [2.6, 1.2, 5.1, 0.065, 5.38]]) { const d = V(Math.sin(a), 0, Math.cos(a)), c = V(d.z, 0, -d.x), e = d.clone().multiplyScalar(x).addScaledVector(c, t * s).setY(h); add('steel', new THREE.SphereGeometry(r * 1.32, 16, 12), e); for (const k of [-1, 1]) box('dark', 0.035, top - h + r * 1.5, r * 2.9, e.clone().addScaledVector(c, k * r * 1.45).setY((top + h - r * 1.5) / 2), a); box('dark', r * 4.6, 0.04, r * 4.4, e.clone().setY(top - 0.03), a); rod('steel', e.clone().addScaledVector(c, -r * 1.9), e.clone().addScaledVector(c, r * 1.9), r * 0.34, 10); }
  }
  for (const s of [-1, 1]) { add('dark', new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), V(s * 0.79, 4.645, 2.16), V(0, 1, 0.3)); add('steel', new THREE.CylinderGeometry(0.045, 0.06, 0.09, 12), V(s * 0.785, 4.60, 2.19), V(-s * 0.2, 0.55, -1)); } // where the two stays of the ladder go in
  const NAME = { dark: 'metal_dark~dust=.25,rough=.75', steel: 'metal_brushed~dust=.35', cloth: 'thermal_blanket~dust=.3', cable: 'rubber~dust=.3' }, g = new THREE.Group(); g.name = 'underside'; await ctx.mats.preload(Object.values(NAME));
  for (const k in parts) { const geo = mergeGeometries(parts[k]); parts[k].forEach((x) => x.dispose()); const o = new THREE.Mesh(geo, ctx.mats.getMat(NAME[k], { triplanar: true })); o.name = 'NC_under_' + k; o.receiveShadow = true; o.castShadow = false; g.add(o); }
  return g;
}
