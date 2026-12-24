// A drink bag as they are used aboard: silver foil, welded round the edge, a label, a clamped spout and a clear straw. One mesh, one material.
// Its middle lies at the origin, the straw points along +y, the label looks along +z. TIP is the end of the straw.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';
export const TIP = 0.156, BAG = { w: 0.094, h: 0.142, d: 0.030 };
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function paint() { // left half: the front with its label; right half: the back, and along its foot the plain colours of spout, clamp and straw
  const W = 1024, H = 768, cv = document.createElement('canvas'), rm = document.createElement('canvas'); cv.width = rm.width = W; cv.height = rm.height = H; const g = cv.getContext('2d'), r = rm.getContext('2d'), R = rnd(4711);
  g.fillStyle = '#c9cbca'; g.fillRect(0, 0, W, H); r.fillStyle = 'rgb(0,84,235)'; r.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { const x = R() * W, y = R() * H, l = 8 + R() * 60, a = R() * 6.28; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(70,74,78,.10)'; g.lineWidth = 0.6 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (const x0 of [0, 512]) { // the weld: a ribbed border
    g.fillStyle = 'rgba(120,124,126,.35)'; r.fillStyle = 'rgba(0,120,235,.8)'; for (const c of [g, r]) { c.fillRect(x0, 0, 512, 34); c.fillRect(x0, 640 - 34, 512, 34); c.fillRect(x0, 0, 30, 640); c.fillRect(x0 + 482, 0, 30, 640); } g.fillStyle = 'rgba(60,64,66,.22)'; for (let y = 5; y < 640; y += 9) { g.fillRect(x0 + 3, y, 25, 2.5); g.fillRect(x0 + 484, y, 25, 2.5); } for (let x = 6; x < 508; x += 9) { g.fillRect(x0 + x, 4, 2.5, 27); g.fillRect(x0 + x, 609, 2.5, 27); } }
  const lx = 96, ly = 190, lw = 320, lh = 250; g.fillStyle = '#e3d79a'; g.fillRect(lx, ly, lw, lh); r.fillStyle = 'rgb(0,165,0)'; r.fillRect(lx, ly, lw, lh); g.fillStyle = 'rgba(120,96,40,.10)'; for (let i = 0; i < 260; i++) g.fillRect(lx + R() * lw, ly + R() * lh, 1 + R() * 3, 1 + R() * 2);
  g.fillStyle = '#23262c'; g.textAlign = 'center'; g.font = '700 40px "Helvetica Neue", Arial, sans-serif'; g.fillText('TEA + LEMON', lx + lw / 2, ly + 78, lw - 24); g.fillRect(lx + 20, ly + 100, lw - 40, 3); g.font = '500 25px "Helvetica Neue", Arial, sans-serif'; g.fillText('ADD 120 mL HOT', lx + lw / 2, ly + 146); g.fillText('EXP 2028', lx + lw / 2, ly + 184); for (let k = 0, x = lx + 60; x < lx + lw - 60; k++) { const w = 2 + (k * 7 % 5); if (k % 2) g.fillRect(x, ly + 202, w, 30); x += w; }
  [['#b8452a', 'rgb(0,95,0)'], ['#dfe3e4', 'rgb(0,60,0)'], ['#26282b', 'rgb(0,130,0)']].forEach(([c, q], i) => { g.fillStyle = c; g.fillRect(520 + i * 160, 660, 150, 100); r.fillStyle = q; r.fillRect(520 + i * 160, 660, 150, 100); });
  const t = [cv, rm].map((c) => { const x = new THREE.CanvasTexture(c); x.anisotropy = 8; return x; }); t[0].colorSpace = THREE.SRGBColorSpace; return t;
}
function shape() {
  const P = [], U = [], I = [], { w, h, d } = BAG, NX = 26, NY = 36, sp = (a, k) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), k)), 0.62), R = rnd(99), folds = Array.from({ length: 9 }, () => ({ x: (R() - 0.5) * 1.7, y: R() < 0.5 ? -1 : 1, l: 0.35 + 0.45 * R(), a: (R() - 0.5) * 0.9, k: 0.0016 + 0.0016 * R() }));
  for (const s of [1, -1]) { const o = P.length / 3; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, v = j / NY * 2 - 1, iu = u / 0.90, iv = v / 0.90; let z = Math.abs(iu) < 1 && Math.abs(iv) < 1 ? d / 2 * sp(iu, 2.2) * sp(iv, 2.6) * (1 - 0.16 * v) : 0; const full = z / (d / 2); // fuller at the foot, where the tea is
      for (const f of folds) { const t = (1 - v * f.y) / f.l, c = f.x + f.a * t * 0.4; if (t < 1) z -= f.k * (1 - t) * Math.exp(-(((u - c) / 0.07) ** 2)) * Math.min(1, full * 3) * 1.6; }
      const pinch = 1 - 0.05 * Math.max(0, full) - 0.02 * Math.sin(v * 9) * (Math.abs(u) > 0.9 ? 1 : 0); P.push(u * w / 2 * pinch, v * h / 2, s * Math.max(0.0003, z)); U.push((s > 0 ? 0 : 0.5) + (i / NX) * 0.5, 1 - (1 - j / NY) * 640 / 768); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = o + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, e = c + 1; s > 0 ? I.push(a, b, e, a, e, c) : I.push(a, e, b, a, c, e); } }
  const tube = (pts, r, col, n = 10) => { const o = P.length / 3, cu = 0.5 + (8 + col * 160 + 75) / 1024, cv = 1 - 710 / 768; pts.forEach(([x, y, z, k = 1]) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; P.push(x + Math.cos(a) * r * k, y, z + Math.sin(a) * r * k); U.push(cu, cv); } }); for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i < n; i++) { const a = o + j * n + i, b = o + j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } };
  const top = h / 2; tube([[0, top - 0.006, 0, 0.01], [0, top - 0.006, 0, 1.25], [0, top + 0.004, 0, 1.25], [0, top + 0.005, 0, 1], [0, top + 0.017, 0, 1], [0, top + 0.018, 0, 0.8], [0, top + 0.018, 0, 0.01]], 0.0062, 0, 14); tube([[0.0005, top + 0.012, 0], [0.0005, top + 0.050, 0], [0, TIP - 0.012, 0], [0, TIP, 0], [0, TIP, 0, 0.75], [0, TIP - 0.01, 0, 0.7]], 0.0026, 1);
  { const o = P.length / 3, y = top + 0.030, q = [0.009, 0.0032, 0.0052], cu = 0.5 + (8 + 2 * 160 + 75) / 1024, cv = 1 - 710 / 768, b = new THREE.BoxGeometry(q[0] * 2, q[1] * 2, q[2] * 2), a = b.attributes.position; for (let i = 0; i < a.count; i++) { P.push(a.getX(i) + 0.004, a.getY(i) + y, a.getZ(i)); U.push(cu, cv); } for (const i of b.index.array) I.push(o + i); } // the clamp on the straw
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
export function createDrinkBags() {
  const geo = shape(), [map, rm] = paint(), mat = new THREE.MeshStandardMaterial({ name: 'drinkbag', map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 }); mat.onBeforeCompile = basePatch;
  return { make() { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); g.userData.bag = true; return g; }, dispose() { geo.dispose(); map.dispose(); rm.dispose(); mat.dispose(); } };
}
