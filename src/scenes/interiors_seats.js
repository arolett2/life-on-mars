// The padded benches of the bar. The baked ones are boxes with one bevel, and that bevel had two or three points of the light map to itself, so its colour came from the wood beside it. Here the same boxes are
// filled: a crowned front, drawn in at the buttons, a welt along the edge. Light comes from the middle of the baked face, which is sound.
import * as THREE from 'three';
const D = Math.PI / 180, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// half sizes a, b, thickness d, buttons [[x, y], ...]; x across, y up the face, z out of it. Calls put(ring list, dark) with points [x, y, z]
function pillow(a, b, d, buttons, step, put) {
  const rc = .055, r = .030, crown = .020, top = d / 2, N = Math.round((4 * (a + b) - 8 * rc + 6.28 * rc) / step / 4) * 4;
  const line = (e) => { // the outline drawn in by e: always the same number of points, so that rings can be joined
    const A = a - e, B = b - e, R = Math.max(.002, Math.min(rc, A, B) - e * .5), o = [], L = [2 * (A - R), Math.PI / 2 * R, 2 * (B - R), Math.PI / 2 * R], sum = 2 * (L[0] + L[1] + L[2] + L[3]);
    for (let j = 0; j < N; j++) { let s = j / N * sum, x, y; const h = s >= sum / 2; if (h) s -= sum / 2;
      if (s < L[0]) { x = -(A - R) + s; y = B; } else if ((s -= L[0]) < L[1]) { const t = s / R; x = A - R + Math.sin(t) * R; y = B - R + Math.cos(t) * R; } else if ((s -= L[1]) < L[2]) { x = A; y = B - R - s; } else { const t = (s - L[2]) / R; x = A - R + Math.cos(t) * R; y = -(B - R) - Math.sin(t) * R; }
      o.push(h ? [-x, -y] : [x, y]); } o.push(o[0].slice()); return o; };
  const dent = (x, y) => { let k = 0, c = 0; for (const [bx, by] of buttons) { const u = x - bx, v = y - by, q = Math.hypot(u, v), f = Math.exp(-((q / .034) ** 2)); k += .013 * f; const pull = Math.exp(-((q / .085) ** 2)) * ss(.004, .02, q); k += .0030 * pull * (.5 + .5 * Math.cos(Math.atan2(v, u) * 4)); c += f; } return [k, Math.min(1, c)]; };
  const front = (x, y, e) => { const [k] = dent(x, y); return top - crown * (1 - Math.sqrt(Math.max(0, (1 - (x / a) ** 4) * (1 - (y / b) ** 4)))) - (e < r ? r - Math.sqrt(Math.max(0, r * r - (r - e) ** 2)) : 0) - k + .0016 * Math.sin(x * 23 + y * 9) * Math.sin(y * 31 - x * 7) * ss(0, .06, e); };
  const lip = Math.min(...line(0).map(([x, y]) => front(x, y, 0))), rings = [line(0).map(([x, y]) => [x, y, -top]), line(0).map(([x, y]) => [x, y, lip - .004])], m = Math.min(a, b) - .0004;
  for (const e of [.002, .010, .026]) rings.push(line(e).map(([x, y]) => [x, y, front(x, y, e)])); const n = Math.ceil((m - .026) / step), h = .002; for (let i = 1; i <= n; i++) { const e = .026 + (m - .026) * i / n; rings.push(line(e).map(([x, y]) => { if (i === n) a < b ? x = 0 : y = 0; return [x, y, front(x, y, e), front(x - h, y, e) - front(x + h, y, e), front(x, y - h, e) - front(x, y + h, e), 2 * h]; })); }
  put(rings, (x, y, z, i) => (i < 2 ? .62 : i < 4 ? .80 : 1) * (1 - .55 * dent(x, y)[1]));
  const welt = []; for (let k = 0; k <= 4; k++) { const t = k / 4 * Math.PI * 2; welt.push(line(0).map(([x, y], j, o) => { const p = o[(j + o.length - 2) % (o.length - 1)], q = o[(j + 1) % (o.length - 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, c = Math.cos(t) * .0052 + .001, w = Math.sin(t) * .0052; return [x + nx * c, y + ny * c, lip - .003 + w]; })); } put(welt, () => .86);
  for (const [x, y] of buttons) { const o = []; for (let i = 0; i <= 2; i++) { const t = i / 2 * Math.PI / 2, q = []; for (let j = 0; j <= 8; j++) { const w = -j / 8 * Math.PI * 2; q.push([x + Math.cos(w) * .0125 * Math.cos(t), y + Math.sin(w) * .0125 * Math.cos(t), front(x, y, 1) + .003 + .008 * Math.sin(t)]); } o.push(q); } put(o, () => .72); }
}

// boxes: [{ m: matrix of the box (x across, y up the face, z out), a, b, d, buttons }]
export function padSeats(root, name, boxes, step = .046) {
  root.updateMatrixWorld(true); let done = 0;
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), nm = new THREE.Matrix3();
  root.traverse((o) => { if (!o.isMesh || !o.geometry.index || !o.geometry.attributes.color || !/^leather/.test(o.material.name)) return; const g = o.geometry, A = g.attributes, ix = g.index, lit = !!A.uv1;
    const inv = boxes.map((q) => new THREE.Matrix4().copy(q.m).invert().multiply(o.matrixWorld)), tag = new Int16Array(A.position.count).fill(-1);
    for (let i = 0; i < A.position.count; i++) for (let k = 0; k < boxes.length; k++) { const q = boxes[k]; P.fromBufferAttribute(A.position, i).applyMatrix4(inv[k]); if (Math.abs(P.x) < q.a + .004 && Math.abs(P.y) < q.b + .004 && Math.abs(P.z) < q.d / 2 + .02) { tag[i] = k; break; } }
    const keep = [], face = boxes.map(() => null); let any = false;
    for (let t = 0; t < ix.count; t += 3) { const i = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], k = tag[i[0]]; if (k < 0 || tag[i[1]] !== k || tag[i[2]] !== k) { keep.push(...i); continue; } any = true; if (!lit) continue;
      const p = i.map((j) => new THREE.Vector3().fromBufferAttribute(A.position, j).applyMatrix4(inv[k])); if (p.some((v) => v.z < boxes[k].d / 2 - .004)) continue; const w = Math.abs((p[1].x - p[0].x) * (p[2].y - p[0].y) - (p[2].x - p[0].x) * (p[1].y - p[0].y)); if (w > 1e-4 && (!face[k] || w > face[k].w)) face[k] = { w, p, i }; }
    if (!any) return; const out = {}; for (const k in A) out[k] = Array.from(A[k].array); const sizes = Object.fromEntries(Object.keys(A).map((k) => [k, A[k].itemSize]));
    if (lit) boxes.forEach((q, k) => { const f = face[k]; if (!f) return; done++; const [p0, p1, p2] = f.p, [i0, i1, i2] = f.i, det = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y), L = (n) => [A.uv1.getX(n), A.uv1.getY(n)], l0 = L(i0), l1 = L(i1), l2 = L(i2), back = new THREE.Matrix4().copy(inv[k]).invert(); nm.getNormalMatrix(back);
      const c0 = [0, 1, 2].map((s) => A.color.array[i0 * A.color.itemSize + s]);
      pillow(q.a, q.b, q.d, q.buttons, q.step || step, (rings, shade) => { // normals from the neighbours: rings are closed, so the seam looks at its other side
        const M = rings[0].length, base = out.position.length / 3;
        rings.forEach((R, i) => R.forEach((p, j) => { const J0 = (j + M - 2) % (M - 1), J1 = (j + 1) % (M - 1), a0 = R[J0], a1 = R[J1], b0 = rings[Math.max(0, i - 1)][j], b1 = rings[Math.min(rings.length - 1, i + 1)][j]; P.set(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]); Q.set(b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]); Q.cross(P).negate().normalize(); if (p.length > 3) Q.set(p[3], p[4], p[5]).normalize(); else if (!Q.lengthSq()) Q.set(0, 0, 1); Q.applyMatrix3(nm).normalize();
          P.set(p[0], p[1], p[2]).applyMatrix4(back); out.position.push(P.x, P.y, P.z); out.normal.push(Q.x, Q.y, Q.z); out.uv.push(p[0] + k * .37, p[1] + (i < 2 ? p[2] : 0) + k * .21);
          const x = Math.max(-q.a + .075, Math.min(q.a - .075, p[0])), y = Math.max(-q.b + .075, Math.min(q.b - .075, p[1])), u = ((x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (y - p0.y)) / det, v = ((p1.x - p0.x) * (y - p0.y) - (x - p0.x) * (p1.y - p0.y)) / det; out.uv1.push(l0[0] + u * (l1[0] - l0[0]) + v * (l2[0] - l0[0]), l0[1] + u * (l1[1] - l0[1]) + v * (l2[1] - l0[1]));
          const s = shade(p[0], p[1], p[2], i); for (let c = 0; c < sizes.color; c++) out.color.push(c < 3 ? c0[c] * s : 1); }));
        for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j + 1 < M; j++) { const a = base + i * M + j, b = a + 1, c = a + M, e = c + 1; keep.push(a, c, b, b, c, e); }
      }); });
    const G = new THREE.BufferGeometry(); for (const k in out) G.setAttribute(k, new THREE.Float32BufferAttribute(out[k], sizes[k])); G.setIndex(keep); o.geometry = G; g.dispose(); });
  if (done !== boxes.length) console.warn('seats', name, done, 'of', boxes.length);
}

export function barBenches(root) {
  const at = (x, y, z, a) => new THREE.Matrix4().makeRotationY(a * D).setPosition(x, z, -y), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), X = (a) => new THREE.Matrix4().makeRotationX(a * D), L = 1.62, xs = [-13.55, -11.45, -9.35, -7.0], out = [], two = [-.14, .14].flatMap((x) => [-.13, .10].map((y) => [x, y]));
  for (let i = 0; i < 3; i++) for (const [x, f] of [[xs[i] + .04, 1], [xs[i + 1] - .04, -1]]) { const B = at(x, 33.12, 0, 90 * f);
    out.push({ m: B.clone().multiply(T(0, .405, .31)).multiply(X(-90)), a: L / 2 - .01, b: .26, d: .13, buttons: [], step: .075 });
    for (let k = -1; k < 2; k++) out.push({ m: B.clone().multiply(T(k * L / 3, .76, .07)).multiply(X(-8)), a: L / 6 - .006, b: .28, d: .11, buttons: two }); }
  padSeats(root, 'bar', out);
  // the palm behind the counter stands in a dark corner and has no light map: as bright as the ones at the window it glowed there
  const v = new THREE.Vector3(); let n = 0; root.traverse((o) => { const c = o.isMesh && /^plastic/.test(o.material.name) && o.geometry.attributes.color; if (!c) return; for (let i = 0; i < c.count; i++) { v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld); if (Math.hypot(v.x + 17.5, v.z + 23.55) < 1.1 && c.getY(i) > c.getX(i) * 1.8) { c.setXYZ(i, c.getX(i) * .42, c.getY(i) * .36, c.getZ(i) * .42); n++; } } if (n) c.needsUpdate = true; });
  if (!n) console.warn('bar palm not found');
}

// The panes above the benches: amber glass rolled with upright reeds. Each reed is a small lens, so the room behind is seen darker and in stripes and the lamps break up on it, instead of a pale film over everything
export function reedGlass(root, name = /^glass_frosted@8A6A3C/) {
  root.traverse((o) => { const m = o.isMesh && o.material; if (!m || !name.test(m.name || '') || m.userData.reed) return; m.userData.reed = 1; const was = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRd; float reedE, reedS;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float u = vRd.z / .011, w = fwidth(u), k = 1. - smoothstep(.10, .40, w); reedS = -sin(u * 6.2832) * k; roughnessFactor = max(roughnessFactor, .16 + .50 * smoothstep(.04, .22, w)); vec3 ax = normalize((viewMatrix * vec4(0., 0., 1., 0.)).xyz); normal = normalize(normal + ax * reedS * .75); reedE = mix(.33, reedS * reedS, k); }`)
        .replace(/clamp\(max\(opacity, [^)]+\) \+/, 'clamp(.20 + .30 * reedE + .30 * pow(max(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 0.), 2.5) +').replace('totalDiffuse * gA', 'totalDiffuse * vec3(.42, .34, .22) * (1. - .5 * reedE) * gA'); };
    m.customProgramCacheKey = function () { return key.call(this) + '|reed'; }; m.roughness = .16; m.needsUpdate = true; });
}
