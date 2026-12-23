// Runs inside the hidden browser (tools/people/groom.mjs). Grows the guide hairs of one head: every guide is a curve of K points over the head,
// traced along a flow field (parting, whorl or bun) on the surface that carried the painted hair. The game draws many hairs around each guide (src/lib/people/hair.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshBVH } from '../../vendor/three-mesh-bvh.js';
import { STYLES } from './styles.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const pixels = (img, N) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N); return g.getImageData(0, 0, N, N).data; };

export async function headFrame(id) { // head mesh in metres, upright, origin at the head bone, +Z the way the face looks
  const g = await loader.loadAsync('../../assets/people/' + id + '.glb'.replace(/^/, '')), out = {}; let head = null, opac = null, others = []; g.scene.traverse((o) => { if (!o.isSkinnedMesh) return; const n = o.material.name; if (n === 'head') head = o; else if (n === 'opacity') opac = o; else others.push(o); });
  const sk = head.skeleton, hi = sk.bones.findIndex((b) => b.name === 'Bip01_Head'), inv = sk.boneInverses[hi].clone().multiply(head.bindMatrix); g.scene.updateMatrixWorld(true);
  // rest orientation of the head bone in the model
  const q = new THREE.Quaternion(), p = V(), s = V(); sk.bones[hi].matrixWorld.decompose(p, q, s); const up = new THREE.Matrix4().makeRotationFromQuaternion(q);
  const M = new THREE.Matrix4().multiplyMatrices(up, inv); return { head, opac, others, M, q, g };
}

export async function groom(id) {
  const S = { ...STYLES._, ...STYLES[id] }, F = await headFrame(id), { head, opac, M } = F, G = head.geometry, n = G.attributes.position.count, U = G.attributes.uv, I = G.index;
  let sd = 1234567; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, RN = () => (R() + R() + R() - 1.5) / 0.75;
  const P = []; for (let i = 0; i < n; i++) P.push(V().fromBufferAttribute(G.attributes.position, i).applyMatrix4(M));
  const N = 1024, C = pixels(head.material.map.image, N), O = pixels(head.material.metalnessMap.image, 512), at = (D, W, u, v, k) => D[(clamp(v * W | 0, 0, W - 1) * W + clamp(u * W | 0, 0, W - 1)) * 4 + k];
  const inFace = (u, v) => Math.hypot((u - 0.5) / 0.155, (v - 0.325) / 0.165) < 0.95;
  const hairAt = (u, v) => { if (S.maskFn) { const m = S.maskFn(u, v, (k) => at(C, N, u, v, k), at(O, 512, u, v, 0) / 255); if (m !== undefined) return m; } const sk = at(O, 512, u, v, 0) / 255, l = at(C, N, u, v, 0) + at(C, N, u, v, 1) + at(C, N, u, v, 2); if (v < 0.6) return l > 18 && !inFace(u, v) ? ss(0.62, 0.30, sk) : 0; return 0; };
  // vertices that carry hair, and the triangles it grows from
  const hv = new Float32Array(n); for (let i = 0; i < n; i++) hv[i] = hairAt(U.getX(i), U.getY(i));
  const hairTri = [], allTri = []; const lower = S.lower; const isLower = (u, v) => lower && u > lower[0] && v > lower[1];
  const cn = V(), e1 = V(), e2 = V(); let area = 0;
  for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], u = (U.getX(t[0]) + U.getX(t[1]) + U.getX(t[2])) / 3, v = (U.getY(t[0]) + U.getY(t[1]) + U.getY(t[2])) / 3; if (v > 0.6 && !isLower(u, v) && u < 0.36) continue; // mouth and eyes
    let h = Math.max(hairAt(u, v), (hv[t[0]] + hv[t[1]] + hv[t[2]]) / 3); if (isLower(u, v)) { h = 1; const r = at(C, N, u, v, 0), g = at(C, N, u, v, 1), b = at(C, N, u, v, 2); if (S.tie && S.tie(r, g, b)) h = 0; }
    allTri.push(t); if (h > 0.08) { e1.subVectors(P[t[1]], P[t[0]]); e2.subVectors(P[t[2]], P[t[0]]); const A = e1.cross(e2).length() / 2; const c = P[t[0]].clone().add(P[t[1]]).add(P[t[2]]).divideScalar(3); let w = A * h * (S.dens ? S.dens(c) : 1); area += w; hairTri.push({ t, A, acc: area, h }); } }
  const bvh = (tris) => { const g = new THREE.BufferGeometry(), a = new Float32Array(tris.length * 9); tris.forEach((t, i) => t.forEach((j, k) => P[j].toArray(a, i * 9 + k * 3))); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex([...Array(tris.length * 3).keys()]); const nn = tris.map((t) => e1.subVectors(P[t[1]], P[t[0]]).clone().cross(e2.subVectors(P[t[2]], P[t[0]])).normalize()); return { b: new MeshBVH(g, { maxLeafTris: 8 }), n: nn, tris, idx: g.index }; };
  const shell = bvh(hairTri.map((h) => h.t)), full = bvh(allTri);
  // smooth normals (three's importer keeps the file's; hems have seams, so average by position)
  const key = (p) => `${Math.round(p.x * 5e3)},${Math.round(p.y * 5e3)},${Math.round(p.z * 5e3)}`, nmap = new Map(); for (const t of allTri) { const a = e1.subVectors(P[t[1]], P[t[0]]).clone().cross(e2.subVectors(P[t[2]], P[t[0]])); for (const j of t) { const k = key(P[j]); if (!nmap.has(k)) nmap.set(k, V()); nmap.get(k).add(a); } } for (const x of nmap.values()) x.normalize(); const SN = P.map((p) => nmap.get(key(p)) || V(0, 1, 0));
  const hit = {}; const closest = (B, p, o = {}) => { const h = B.b.closestPointToPoint(p, hit); if (!h) return null; const fi = B.b.resolveTriangleIndex ? B.b.resolveTriangleIndex(h.faceIndex) : h.faceIndex; const i3 = B.idx.getX(fi * 3) / 3 | 0; const t = B.tris[i3]; o.p = (o.p || V()).copy(h.point); o.d = h.distance; // barycentric smooth normal
    const [a, b, c] = t; const bc = THREE.Triangle.getBarycoord(o.p, P[a], P[b], P[c], cn) || cn.set(1 / 3, 1 / 3, 1 / 3); o.n = (o.n || V()).set(0, 0, 0).addScaledVector(SN[a], bc.x).addScaledVector(SN[b], bc.y).addScaledVector(SN[c], bc.z); if (o.n.lengthSq() < 1e-8) o.n.copy(B.n[i3]); o.n.normalize(); o.u = U.getX(a) * bc.x + U.getX(b) * bc.y + U.getX(c) * bc.z; o.v = U.getY(a) * bc.x + U.getY(b) * bc.y + U.getY(c) * bc.z; return o; };
  const box = new THREE.Box3(); hairTri.forEach((h) => h.t.forEach((j) => box.expandByPoint(P[j])));
  const ctx = { V, ss, clamp, box, R, RN }; const K = S.K, guides = [], step0 = 0.004;
  // roots: many candidates, the loneliest wins, so they spread evenly
  const roots = [], cell = Math.sqrt(area / S.G), grid = new Map(), gk = (p) => `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)},${Math.floor(p.z / cell)}`, near = (p) => { let d = 1; const a = Math.floor(p.x / cell), b = Math.floor(p.y / cell), c = Math.floor(p.z / cell); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const q of grid.get(`${a + x},${b + y},${c + z}`) || []) d = Math.min(d, q.distanceTo(p)); return d; };
  for (let g = 0; g < S.G; g++) { let best = null, bd = -1; for (let c = 0; c < 9; c++) { const r = R() * area; let lo = 0, hi = hairTri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (hairTri[m].acc < r) lo = m + 1; else hi = m; } const T = hairTri[lo]; let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const w = [1 - a - b, a, b], p = V(), nn = V(); let u = 0, v = 0; T.t.forEach((j, k) => { p.addScaledVector(P[j], w[k]); nn.addScaledVector(SN[j], w[k]); u += U.getX(j) * w[k]; v += U.getY(j) * w[k]; }); const h = isLower(u, v) ? T.h : Math.max(hairAt(u, v), 0.04); if (R() > h) continue; const d = near(p); if (d > bd) { bd = d; best = { p, n: nn.normalize(), u, v, h, low: isLower(u, v) }; } } if (!best) continue; roots.push(best); const k = gk(best.p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(best.p); }
  const blurCol = (u, v) => { const c = [0, 0, 0]; let w = 0; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = Math.sqrt(i / 24) * 0.008, x = u + Math.cos(a) * r, y = v + Math.sin(a) * r, h = y > 0.6 ? 1 : Math.max(0.02, hairAt(x, y)); for (let k = 0; k < 3; k++) c[k] += at(C, N, x, y, k) * h; w += h; } return c.map((x) => x / w); };
  for (const r of roots) {
    const L = S.len(r, ctx) * (1 - S.lenVar * R()); if (!(L > 0.0015)) continue; const h0 = S.h0(r, ctx), pts = [], nor = [], n1 = r.n.clone(), pos = r.p.clone().addScaledVector(r.n, h0), d = V(), last = V(); let hgt = h0, free = 0; const q = {}; const M_ = Math.max(8, Math.ceil(L / step0)), st = L / M_; pts.push(pos.clone()); nor.push(r.n.clone()); let base = r.p.clone(); last.set(0, 0, 0); const jit = V(RN(), RN(), RN()).multiplyScalar(S.jit), over = S.over * (0.35 + 1.1 * R()); let overL = 0;
    for (let i = 1; i <= M_; i++) { const t = i / M_; S.dir(d, base, n1, t, r, ctx); d.add(jit); const lift = S.lift(t, r, ctx);
      if (!free) { d.addScaledVector(n1, -d.dot(n1)); if (d.lengthSq() < 1e-8) d.set(0, -1, 0.01).addScaledVector(n1, -n1.y * -1); d.normalize(); if (last.lengthSq()) { d.lerp(last, S.stiff).normalize(); } last.copy(d);
        const nx = base.clone().addScaledVector(d, st * Math.cos(lift)); closest(shell, nx, q); const gap = V().subVectors(nx, q.p), gn = gap.dot(q.n); const side = Math.sqrt(Math.max(0, gap.lengthSq() - gn * gn)); if (S.hem && side > st * 0.45 && q.n.dot(n1) > -0.2) { free = 1; last.copy(V().subVectors(pts[pts.length - 1], pts[Math.max(0, pts.length - 3)])).normalize(); } else { if (q.n.dot(n1) < 0.05) break; base.copy(q.p); n1.lerp(q.n, 0.6).normalize(); hgt += st * Math.sin(lift); const hh = S.height ? S.height(t, hgt, r, ctx) : hgt; pos.copy(base).addScaledVector(q.n, hh); if (!S.hem) { closest(full, pos, q); if (V().subVectors(pos, q.p).dot(q.n) < 0.0006) pos.copy(q.p).addScaledVector(q.n, 0.0008); } } }
      if (free) { if (S.hem) { overL += st; if (overL > over) break; } last.y -= S.gravity * st; const c = V(0, pos.y, -0.01); last.addScaledVector(c.sub(pos).setY(0).normalize(), S.curl * st).normalize(); pos.addScaledVector(last, st); closest(full, pos, q); const s = V().subVectors(pos, q.p).dot(q.n); if (s < 0.002 && q.d < 0.02) pos.copy(q.p).addScaledVector(q.n, 0.002); }
      pts.push(pos.clone()); nor.push(n1.clone()); }
    if (pts.length < 3) continue; // resample to K even points
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = acc[acc.length - 1]; if (T < 0.0015) continue; const o = [], on = []; for (let k = 0; k < K; k++) { const w = T * k / (K - 1); let i = 1; while (i < pts.length - 1 && acc[i] < w) i++; const f = clamp((w - acc[i - 1]) / Math.max(1e-7, acc[i] - acc[i - 1]), 0, 1); o.push(pts[i - 1].clone().lerp(pts[i], f)); on.push(nor[i - 1].clone().lerp(nor[i], f).normalize()); }
    for (let it = 0; it < S.smooth; it++) { const c = o.map((p) => p.clone()); for (let k = 1; k < K - 1; k++) o[k].copy(c[k]).multiplyScalar(0.5).addScaledVector(c[k - 1], 0.25).addScaledVector(c[k + 1], 0.25); }
    let col = blurCol(r.u, r.v); if (S.col) col = S.col(col, r, ctx); guides.push({ o, on, col, r, L: T, z: r.h });
  }
  // how deep a guide point lies under the others: strands below are in shade
  // eyelash triangles of the "opacity" mesh: islands that touch the lids
  let lash = null; if (opac) { const og = opac.geometry, oi = og.index, on = og.attributes.position.count, par = [...Array(on).keys()], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; const inv = opac.skeleton.boneInverses[opac.skeleton.bones.findIndex((b) => b.name === 'Bip01_Head')].clone().multiply(opac.bindMatrix), M2 = new THREE.Matrix4().makeRotationFromQuaternion(F.q).multiply(inv); const op = [...Array(on)].map((_, i) => V().fromBufferAttribute(og.attributes.position, i).applyMatrix4(M2)), byP = new Map(); op.forEach((p, i) => { const k = key(p); if (byP.has(k)) par[find(i)] = find(byP.get(k)); else byP.set(k, i); }); for (let i = 0; i < oi.count; i += 3) { const a = find(oi.getX(i)); par[find(oi.getX(i + 1))] = a; par[find(oi.getX(i + 2))] = find(a); }
    const eyes = ['Bip01_LEye', 'Bip01_REye'].map((n) => { const k = opac.skeleton.bones.findIndex((b) => b.name === n), b = opac.skeleton.bones[k]; return b.getWorldPosition(V()).sub(head.skeleton.bones.find((b) => b.name === 'Bip01_Head').getWorldPosition(V())); }); const bad = new Map(); op.forEach((p, i) => { const k = find(i), d = Math.min(...eyes.map((e) => e.distanceTo(p))); bad.set(k, Math.max(bad.get(k) || 0, d)); }); lash = []; for (let i = 0; i < oi.count; i += 3) if (bad.get(find(oi.getX(i))) < 0.036) lash.push(oi.getX(i), oi.getX(i + 1), oi.getX(i + 2)); }
  const drop = []; if (S.drop) for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], u = (U.getX(t[0]) + U.getX(t[1]) + U.getX(t[2])) / 3, v = (U.getY(t[0]) + U.getY(t[1]) + U.getY(t[2])) / 3; if (S.drop(u, v)) drop.push(i / 3); }
  const hw = new Uint8Array(n); for (let i = 0; i < n; i++) hw[i] = Math.round(255 * (isLower(U.getX(i), U.getY(i)) ? 1 : hv[i]));
  return { id, S, K, guides, lash, hw, drop, box, area, verts: n };
}

export async function pack(id) { // -> one binary: header JSON, then positions (int16, tenths of a millimetre / 1.6), normals (int8), colours (uint8), scalp weights
  const g = await groom(id), K = g.K, n = g.guides.length, pos = new Int16Array(n * K * 3), nor = new Int8Array(n * K * 3), col = new Uint8Array(n * 4); const order = [...Array(n).keys()];
  order.forEach((gi, i) => { const a = g.guides[gi]; for (let k = 0; k < K; k++) { for (let c = 0; c < 3; c++) { pos[(i * K + k) * 3 + c] = Math.round(a.o[k].getComponent(c) * 1e5); nor[(i * K + k) * 3 + c] = Math.round(a.on[k].getComponent(c) * 127); } } a.col.forEach((x, c) => { col[i * 4 + c] = clamp(Math.round(x), 0, 255); }); col[i * 4 + 3] = Math.round(255 * clamp(a.z, 0, 1)); });
  const lash = g.lash ? new Uint16Array(g.lash) : new Uint16Array(0), S = g.S, meta = { g: n, K, lash: lash.length, verts: g.verts, area: +(g.area * 1e4).toFixed(0), len: +(g.guides.reduce((s, a) => s + a.L, 0) / n).toFixed(4), ...S.draw };
  return { meta, pos: Array.from(pos), nor: Array.from(nor), col: Array.from(col), lash: Array.from(lash), hw: Array.from(g.hw) };
}
