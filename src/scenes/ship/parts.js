// The cockpit and cabin come from Blender as a few big merged meshes. This takes single things back out of them (a switch, a knob, a needle, a ball)
// so they can move. Every place below is written the way tools/bl/ship.py writes it: a panel frame, then x right, y up, z towards you.
import * as THREE from 'three';
import { cloneMaterial } from '../../core/shading.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), b2t = ([x, y, z]) => V(x, z, -y);
export const bl = b2t; // a point in Blender's axes, in ours
export function frame(o, X, Y) { const x = b2t(X).normalize(), y = b2t(Y).normalize(), z = V(0, 0, 0).crossVectors(x, y).normalize(); y.crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(b2t(o)); }
const rot = (m, axis, deg) => m.clone().multiply(new THREE.Matrix4().makeRotationAxis(axis, deg * Math.PI / 180)), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), off = (m, x, y, z = 0) => m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
export const wall = (sx, y, z = 1.16, o = 1.08) => frame([sx * o, y, z], [0, -sx, 0], [0, 0, 1]);
const wing = (() => { const a = [-0.665, 1.93], b = [-1.36, 1.335], d = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(...d), o = [d[1] / l, -d[0] / l]; return frame([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.895], [d[0], d[1], 0], [-o[0] * 0.16, -o[1] * 0.16, 0.38]); })();
export const F = { main: frame([0, 1.93, 0.895], [1, 0, 0], [0, 0.16, 0.38]), wing, ped: frame([0, 1.36, 0.66], [1, 0, 0], [0, 0.9, 0.11]), side: rot(frame([-1.53, 0.72, 0.78], [1, 0, 0], [0, 1, 0]), Y, 12), over: frame([0, 0.98, 2.15], [1, 0, 0], [0, -0.99, 0.10]), off, rot, X, Y, Z };

export function createCarver(set) {
  const src = [], out = []; set.root.updateMatrixWorld(true);
  set.root.traverse((o) => { if (!o.isMesh) return; let p = o, nm = ''; while (p && p !== set.root) { nm = (p.userData.name || p.name || '') + '|' + nm; p = p.parent; } const m = nm.match(/NC_([fnwb])_/); if (m) src.push({ o, zone: m[1], mat: o.material.name, pos: null, idx: null, dead: null }); });
  const prep = (s) => { if (s.pos) return; const a = s.o.geometry.attributes.position, n = a.count, P = (s.pos = new Float32Array(n * 3)), v = V(0, 0, 0), M = s.o.matrixWorld; for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } s.idx = s.o.geometry.index.array; s.dead = new Uint8Array(s.idx.length / 3); s.mark = new Uint8Array(n); };
  // loose: a copy of the material without baked light and with its noise fixed to the object, for things that leave their place
  const looseMats = new Map(), loose = (m) => { if (!looseMats.has(m.name)) { const c = cloneMaterial(m); c.lightMap = null; c.defines = { ...c.defines }; delete c.defines.LM_SPEC_OCC; delete c.defines.LM_FULL; if (c.defines.LOM_DETAIL !== undefined || c.userData.lom) c.defines.LOM_LOCAL = ''; delete c.defines.LOM_STREAK; looseMats.set(m.name, c); } return looseMats.get(m.name); };
  // zone, m (frame), min, max (box in that frame), mat (RegExp), at (pivot), loose, each (true: one object per connected piece)
  function cut({ zone, m = new THREE.Matrix4(), min, max, mat = /./, at = [0, 0, 0], name = 'part', free = false, each = false, round = 0, only = null }) {
    const inv = m.clone().invert(), e = inv.elements, box = new THREE.Box3(V(...min), V(...max)), wb = box.clone().applyMatrix4(m), found = [];
    for (const s of src) {
      if (!zone.includes(s.zone) || !mat.test(s.mat) || /^(scr_|glass|seal|led_)/.test(s.mat)) continue; prep(s); const P = s.pos, K = s.mark, n = K.length; let any = 0;
      for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; K[i] = 0; if (x < wb.min.x || x > wb.max.x || y < wb.min.y || y > wb.max.y || z < wb.min.z || z > wb.max.z) continue; const a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], c = e[2] * x + e[6] * y + e[10] * z + e[14]; if (a < min[0] || a > max[0] || b < min[1] || b > max[1] || c < min[2] || c > max[2]) continue; if (round && Math.hypot(a - at[0], b - at[1]) > round) continue; K[i] = 1; any++; }
      if (any < 3) continue; const T = []; for (let t = 0; t < s.dead.length; t++) if (!s.dead[t] && K[s.idx[t * 3]] && K[s.idx[t * 3 + 1]] && K[s.idx[t * 3 + 2]]) T.push(t); if (T.length) found.push([s, T]);
    }
    const make = (list, pivot) => { const g = new THREE.Group(); g.name = 'NC_' + zone[0] + '_x_' + name; g.userData.name = g.name; g.userData.free = free; g.matrixAutoUpdate = true; pivot.decompose(g.position, g.quaternion, g.scale); g.userData.p0 = g.position.clone(); g.userData.q0 = g.quaternion.clone(); const pi = pivot.clone().invert();
      for (const [s, T] of list) { const geo = s.o.geometry, map = new Map(), I = []; for (const t of T) { s.dead[t] = 1; for (let k = 0; k < 3; k++) { const v = s.idx[t * 3 + k]; if (!map.has(v)) map.set(v, map.size); I.push(map.get(v)); } }
        s.cut = true; const q = new THREE.BufferGeometry(), nm = new THREE.Matrix3().getNormalMatrix(pi.clone().multiply(s.o.matrixWorld)), v = V(0, 0, 0);
        for (const k in geo.attributes) { const a = geo.attributes[k], z = a.itemSize, arr = new Float32Array(map.size * z); for (const [from, to] of map) { if (k === 'position') { v.set(s.pos[from * 3], s.pos[from * 3 + 1], s.pos[from * 3 + 2]).applyMatrix4(pi); arr[to * 3] = v.x; arr[to * 3 + 1] = v.y; arr[to * 3 + 2] = v.z; } else if (k === 'normal') { v.fromBufferAttribute(a, from).applyMatrix3(nm).normalize(); arr[to * 3] = v.x; arr[to * 3 + 1] = v.y; arr[to * 3 + 2] = v.z; } else for (let c = 0; c < z; c++) arr[to * z + c] = a.getComponent(from, c); } q.setAttribute(k, new THREE.BufferAttribute(arr, z)); }
        q.setIndex(I); const o = new THREE.Mesh(q, free ? loose(s.o.material) : s.o.material); o.castShadow = free; o.receiveShadow = s.o.receiveShadow; g.add(o); }
      set.root.add(g); g.updateMatrixWorld(true); out.push(g); return g; };
    if (!each) { if (!found.length) console.warn('ship: nothing found for ' + name); return make(found, off(m, ...at)); }
    // pieces: triangles that share a corner belong together
    const pieces = []; for (const [s, T] of found) { const id = new Map(), par = [], f = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, key = (v) => { const k = Math.round(s.pos[v * 3] * 2e4) + ',' + Math.round(s.pos[v * 3 + 1] * 2e4) + ',' + Math.round(s.pos[v * 3 + 2] * 2e4); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } return id.get(k); };
      const c = T.map((t) => { const a = f(key(s.idx[t * 3])), b = f(key(s.idx[t * 3 + 1])), d = f(key(s.idx[t * 3 + 2])); par[b] = a; par[f(d)] = f(a); return key(s.idx[t * 3]); }), by = new Map(); T.forEach((t, i) => { const r = f(c[i]); (by.get(r) || by.set(r, []).get(r)).push(t); }); for (const L of by.values()) if (L.length > 20) pieces.push([s, L]); }
    return pieces.map(([s, L]) => { const b = new THREE.Box3(), v = V(0, 0, 0); L.forEach((t) => { for (let k = 0; k < 3; k++) b.expandByPoint(v.fromArray(s.pos, s.idx[t * 3 + k] * 3)); }); if (only && !only(b.getSize(v))) return null; const c = b.getCenter(V(0, 0, 0)); return make([[s, L]], new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)); }).filter(Boolean);
  }
  // rebuild the big meshes without what was taken
  function finish() { for (const s of src) { if (s.cut) { let n = 0; for (const d of s.dead) if (!d) n++; const I = new (s.idx.constructor)(n * 3); let k = 0; for (let t = 0; t < s.dead.length; t++) if (!s.dead[t]) { I[k++] = s.idx[t * 3]; I[k++] = s.idx[t * 3 + 1]; I[k++] = s.idx[t * 3 + 2]; } s.o.geometry.setIndex(new THREE.BufferAttribute(I, 1)); } s.pos = s.mark = s.dead = s.idx = null; } src.length = 0; }
  return { cut, finish, parts: out, dispose() { out.forEach((g) => g.traverse((o) => o.geometry?.dispose())); looseMats.forEach((m) => m.dispose()); } };
}

// Hardware as it is built in tools/bl/ship_parts.py
const CHR = /^metal_brushed/;
export const toggle = (C, m, x, y, name, zone = 'f') => C.cut({ zone, m, name, mat: CHR, min: [x - 0.0098, y - 0.0145, 0.0040], max: [x + 0.0098, y + 0.0145, 0.032], at: [x, y, 0.005] });
export const knob = (C, m, x, y, name, zone = 'f') => C.cut({ zone, m, name, mat: /plastic/, min: [x - 0.0168, y - 0.0168, 0.0015], max: [x + 0.0168, y + 0.0168, 0.026], at: [x, y, 0] });
export const key = (C, m, x, y, w, h, name, zone = 'f') => C.cut({ zone, m, name, mat: /^vc_plastic/, min: [x - w / 2 - 0.0006, y - h / 2 - 0.0006, -0.002], max: [x + w / 2 + 0.0006, y + h / 2 + 0.0006, 0.012], at: [x, y, 0] });
export const needle = (C, m, x, y, r, name, zone = 'f') => C.cut({ zone, m, name, mat: /^vc_plastic/, min: [x - r, y - r, 0.0028], max: [x + r, y + r, 0.0056], at: [x, y, 0.004], round: r * 0.82 });
export const guard = (C, m, x, y, name) => C.cut({ zone: 'f', m, name, mat: /^vc_metal_painted/, min: [x - 0.0145, y - 0.0235, -0.004], max: [x + 0.0145, y + 0.0235, 0.028], at: [x, y + 0.021, 0.002] });
