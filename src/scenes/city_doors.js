// The four doorways between the street set and the rooms behind it. The two were baked apart: their door linings lay in the same plane, nothing covered the ground
// between pavement and room floor, and the red plinth of the house ran straight across its own entrance.
import * as THREE from 'three';
import { applyProbe, cloneMaterial } from '../core/shading.js';

/** Cuts axis-parallel boxes [x0, y0, z0, x1, y1, z1] (world) out of a mesh; triangles that reach over a side are split there, all their values with them. Returns how many were touched. */
export function notch(mesh, boxes) {
  const g = mesh.geometry, ix = g.index, names = Object.keys(g.attributes), P = g.attributes.position, v = new THREE.Vector3(); if (!ix) return 0; mesh.updateWorldMatrix(true, false);
  const W = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld).toArray(W, i * 3);
  const size = names.map((n) => g.attributes[n].itemSize), extra = names.map(() => []), keep = []; let nv = P.count, hit = 0;
  const vert = (i) => ({ w: [W[i * 3], W[i * 3 + 1], W[i * 3 + 2]], a: null, i }), val = (p) => (p.a ||= names.map((n, k) => Array.from({ length: size[k] }, (_, c) => g.attributes[n].getComponent(p.i, c))));
  const mid = (p, q, t) => { const A = val(p), B = val(q); return { w: p.w.map((x, k) => x + (q.w[k] - x) * t), a: A.map((r, k) => r.map((x, c) => x + (B[k][c] - x) * t)), i: -1 }; };
  const put = (p) => { if (p.i >= 0) return p.i; p.a.forEach((r, k) => extra[k].push(...r)); return (p.i = nv++); }, fan = (L) => { for (let i = 1; i + 1 < L.length; i++) keep.push(put(L[0]), put(L[i]), put(L[i + 1])); };
  const split = (L, ax, at, s) => { const out = [], inn = []; L.forEach((p, i) => { const q = L[(i + 1) % L.length], a = (p.w[ax] - at) * s, b = (q.w[ax] - at) * s; (a > 0 ? out : inn).push(p); if ((a > 0) !== (b > 0)) { const m = mid(p, q, a / (a - b)); out.push(m); inn.push(m); } }); return [out, inn]; };
  for (let t = 0; t < ix.count; t += 3) { const T = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]; const over = boxes.filter((b) => [0, 1, 2].every((k) => Math.min(...T.map((i) => W[i * 3 + k])) < b[k + 3] && Math.max(...T.map((i) => W[i * 3 + k])) > b[k]));
    if (!over.length) { keep.push(...T); continue; } hit++; let parts = [T.map(vert)];
    for (const b of over) { const next = []; for (let L of parts) for (let k = 0; k < 3 && L.length > 2; k++) for (const s of [1, -1]) { if (L.length < 3) break; const [o, i] = split(L, k, s > 0 ? b[k + 3] : b[k], s); if (o.length > 2) next.push(o); L = i; } parts = next; } parts.forEach(fan); }
  if (!hit) return 0; const n = new THREE.BufferGeometry(); names.forEach((k, i) => { const a = g.attributes[k], A = new Float32Array(nv * size[i]); for (let j = 0; j < a.count; j++) for (let c = 0; c < size[i]; c++) A[j * size[i] + c] = a.getComponent(j, c); A.set(extra[i], a.count * size[i]); n.setAttribute(k, new THREE.BufferAttribute(A, size[i])); }); n.setIndex(keep); g.dispose(); mesh.geometry = n; return hit;
}

// the plinth of the houses on the west side, where the entrance is
const PLINTH = [-22.02, 0.02, -60.70, -21.86, 0.62, -59.30];
export function clearEntrance(root) { let n = 0; root.traverse((o) => { if (o.isMesh && /^marble_red/.test(o.material.name) && o.geometry.attributes.uv1) n += notch(o, [PLINTH]); }); if (!n) console.warn('city: no plinth at the entrance'); }

// linings of the rooms: 6 mm in front of the reveal of the street wall, so that one of the two is seen, always the same one. x: where the lining runs, z: its two sides, y: its top
const LINING = { bar: { x: [-6.33, -5.93], z: [-28.6, -27.4], y: 2.2 }, shop: { x: [5.93, 6.33], z: [-14, -10], y: 3.6 }, flat: { x: [-22.33, -21.93], z: [-60.6, -59.4], y: 2.2 } };
export function liftLinings(rooms) {
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(); for (const id in LINING) { const r = rooms[id], L = LINING[id]; if (!r) continue; r.group.updateMatrixWorld(true);
    r.set.root.traverse((o) => { if (!o.isMesh || !o.visible || /^COL_/.test(o.name)) return; const P = o.geometry.attributes.position; let any = false; if (!P) return; inv.copy(o.matrixWorld).invert();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.x < L.x[0] || v.x > L.x[1] || v.y > L.y + .004 || v.z < L.z[0] - .004 || v.z > L.z[1] + .004) continue; let on = false; if (v.z < L.z[0] + .004) { v.z = L.z[0] + .006; on = true; } else if (v.z > L.z[1] - .004) { v.z = L.z[1] - .006; on = true; } if (v.y > L.y - .004) { v.y = L.y - .006; on = true; } if (on) { v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); any = true; } } if (any) P.needsUpdate = true; }); }
}

// a board with bevelled edges on the ground, in cells of about 6 cm; dirt sits at the ends and along the edges, feet keep the middle clean
function board(x0, x1, z0, z1, y, { bev = .008, foot = .5, dirt = .55 } = {}) {
  const P = [], N = [], U = [], C = [], I = [], xs = [x0, x0 + bev, ...Array.from({ length: 5 }, (_, i) => x0 + bev + (x1 - x0 - 2 * bev) * (i + 1) / 6), x1 - bev, x1], nz = Math.max(2, Math.round((z1 - z0) / .06)), n = xs.length;
  for (let j = 0; j <= nz; j++) for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * j / nz, rim = i === 0 || i === n - 1, e = Math.min(z - z0, z1 - z), d = Math.min(xs[i] - x0, x1 - xs[i]), h = Math.sin(j * 12.9 + i * 78.2) * 43758.5; P.push(xs[i], rim ? 0 : y, z); const s = i <= 1 ? -1 : i >= n - 2 ? 1 : 0; N.push(...new THREE.Vector3(s * (rim ? .9 : .35), 1, 0).normalize().toArray()); U.push(xs[i], z); const k = (1 - dirt * Math.exp(-e / .09)) * (1 - dirt * .7 * Math.exp(-d / .02)) * (1 - .10 * foot * (h - Math.floor(h))); C.push(k, k * .985, k * .96); }
  for (let j = 0; j < nz; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const plate = (x0, x1, y0, y1, z) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0); g.translate(0, 0, z); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, .45, .42, .4, .45, .42, .4], 3)); return g; };

/** The canopy over the bar's door had a black underside, which filled the view of everybody who stepped out: a light soffit, darker towards the wall. */
export function soffit(meshes) {
  const v = new THREE.Vector3(); for (const o of meshes) { const { position: p, normal: n, color: c } = o.geometry?.attributes || {}; if (!p || !n || !c) continue; let hit = false; o.updateWorldMatrix(true, false);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const { x, y } = v, z = -v.z; if (n.getY(i) > -.9 || x < -6.2 || x > -4.2 || z < 26.2 || z > 29.8 || Math.abs(y - 2.42) > .03) continue; const k = x < -5.8 ? .55 : 1; c.setXYZ(i, .40 * k, .355 * k, .27 * k); hit = true; } if (hit) c.needsUpdate = true; }
}

const both = (a, b) => { const g = new THREE.BufferGeometry(), n = a.attributes.position.count; for (const k of Object.keys(a.attributes)) if (b.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), a.attributes[k].itemSize)); g.setIndex([...a.index.array, ...Array.from(b.index.array, (i) => i + n)]); a.dispose(); b.dispose(); return g; };

/** Sills: oak with a brass edge at the bar, concrete with the steel guide of the roller door at the workshop, a door step at the house. */
export async function sills(ctx, scene, rooms) {
  const own = [], names = ['wood_oak@8A6648~rough=.5', 'brass', 'concrete_worn', 'metal_plate', 'marble_red']; await ctx.mats.preload(names);
  const add = (name, g, probe, k = 1) => { const m = cloneMaterial(ctx.mats.getMat(name)); m.vertexColors = true; const o = new THREE.Mesh(g, m); o.name = 'sill'; o.receiveShadow = true; o.userData.noCollide = true; applyProbe(o, probe, k); own.push([o, m]); scene.add(o); return o; };
  const { bar, shop, flat } = rooms;
  if (bar) { add(names[0], board(-6.32, -6.035, -28.594, -27.406, .013), bar.probe, 1); add(names[1], board(-6.036, -5.985, -28.594, -27.406, .015, { bev: .006, dirt: .4 }), bar.probe, 1); }
  if (shop) { add(names[2], board(5.985, 6.305, -13.994, -10.006, .003, { bev: .004, dirt: .5 }), shop.probe, 1); add(names[3], both(...[6.07, 6.155].map((x) => board(x, x + .035, -13.994, -10.006, .011, { bev: .005, dirt: .35 }))), shop.probe, 1); }
  if (flat) { add(names[2], both(board(-22.03, -21.46, -60.74, -59.26, .042, { bev: .012, dirt: .35 }), board(-22.33, -22.27, -60.594, -59.406, .046, { bev: .006, dirt: .4 })), flat.probe, 1);
    const a = plate(-22.0, -21.908, 0, .549, -60.70), b = plate(-22.0, -21.908, 0, .549, -59.30); b.scale(1, 1, -1); b.translate(0, 0, -118.6); b.index.array.reverse(); b.attributes.normal.array.forEach((x, i, A) => { A[i] = i % 3 === 2 ? -1 : 0; }); add(names[4], both(a, b), flat.probe, .7); }
  return { near(eye) { for (const [o] of own) o.visible = (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)).center.distanceTo(eye) < 40; }, dispose() { own.forEach(([o, m]) => { o.geometry.dispose(); m.dispose(); o.removeFromParent(); }); } };
}
