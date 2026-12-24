// Washing over the street. The baked lines carried flat rectangles that never moved. Here every line sags under its load, everything on it hangs from wooden pegs, is cut like the thing it is
// (shirts by the hem, trousers by the waist, sheets, towels, socks in pairs) and stirs in the draught of the tube. One mesh for all five lines.
import * as THREE from 'three';
import { inkMaterial, cutOut } from './earth/yard.js';

const LINES = [[-4.6, 4.4, 17.2, 11.4], [-4.5, 1.2, 10.4, 8.9], [-1.0, 4.4, 22.0, 9.9], [-4.5, 4.4, 30.5, 11.8], [-4.5, .4, 34.5, 9.4]];   // x0, x1, y, height, as in tools/bl/city.py
const LINEN = ['cfc8b6', 'd8d2c4', 'c4bda8', 'bfc6c4'], DYED = ['7f8c94', '9a4a3a', 'b09a62', '54645a', '5b6d88', 'b7a08c', '7a4a50'];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function washing(root, timeU) {
  cutOut(root, LINES.map(([x0, x1, y, z]) => ({ m: new THREE.Matrix4().makeTranslation((x0 + x1) / 2, z, -y).invert(), x: (x1 - x0) / 2 + .02, z: .07, y: .03, low: -1.02, all: true, only: /^(fabric|plastic_black)/ })), () => true);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, P = [], N = [], C = [], W = [], I = [], col = new THREE.Color();
  // rows of points; tint per point; hang: [x of its middle, height of the line, phase, looseness]
  const cloth = (rows, hex, tone, hang) => { col.set('#' + hex); const M = rows[0].length, base = P.length / 3, a = new THREE.Vector3(), b = new THREE.Vector3();
    rows.forEach((R, i) => R.forEach((p, j) => { const l = R[Math.max(0, j - 1)], r = R[Math.min(M - 1, j + 1)], u = rows[Math.max(0, i - 1)][j], d = rows[Math.min(rows.length - 1, i + 1)][j]; a.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); b.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]); a.cross(b).normalize(); const k = tone(i / (rows.length - 1), j / (M - 1), p);
      P.push(...p); N.push(a.x, a.y, a.z); C.push(col.r * k, col.g * k, col.b * k, .93); W.push(p[0] - hang[0], Math.max(0, hang[1] - p[1]), hang[2], hang[3]); }));
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < M; j++) { const q = base + i * M + j; I.push(q, q + M, q + 1, q + 1, q + M, q + M + 1); } };
  // a panel hung by its upper edge: half width at every depth, folds that open downwards, the edge sagging between the pegs
  const panel = (cx, y0, z, h, half, { nx = 8, ny = 8, folds = 2.2, deep = .035, sag = .03, hex, hang, trim = null, lean = 0, off = 0 }) => { const ph = rnd() * 6, rows = [], F = (u, v) => deep * (Math.sin(u * folds * 3.14 + ph) * .7 + Math.sin(u * folds * 5.3 + ph * 2) * .3) * (.35 + .65 * v) + off;
    for (let i = 0; i <= ny; i++) { const v = i / ny, R = []; for (let j = 0; j <= nx; j++) { const u = j / nx * 2 - 1; R.push([cx + u * half(v) * (1 - .03 * v) + lean * v * h, y0 - sag * (1 - u * u) * (1 - v * .6) - v * h - .012 * Math.sin(u * 4 + ph) * v, z + F(u, v)]); } rows.push(R); }
    cloth(rows, hex, (v, u, p) => { const f = (p[2] - z - off) / Math.max(deep, .01); return (.86 + .20 * f) * (1 - .16 * (1 - ss(0, .10, v))) * (trim ? trim(v, u) : 1); }, hang); };
  const box = (x, y, z, w, h, d, hex, hang) => { const X = [x - w / 2, x + w / 2], Z = [z - d / 2, z + d / 2], ring = (yy) => [[X[0], yy, Z[1]], [X[1], yy, Z[1]], [X[1], yy, Z[0]], [X[0], yy, Z[0]], [X[0], yy, Z[1]]]; cloth([ring(y + h / 2), ring(y - h / 2)], hex, () => 1, hang); };
  for (const [x0, x1, y, z] of LINES) {
    const L = x1 - x0, drop = .012 * L * L * .16 + .10, at = (x) => { const t = (x - x0) / L; return z - drop * 4 * t * (1 - t); }, Z = -y, n = 22;
    { const r = .0045, rows = []; for (let i = 0; i <= n; i++) { const x = x0 + L * i / n, R = []; for (let j = 0; j <= 4; j++) { const a = -j / 4 * Math.PI * 2; R.push([x, at(x) + Math.sin(a) * r, Z + Math.cos(a) * r]); } rows.push(R); } cloth(rows, '3a3a38', () => 1, [0, -99, 0, 0]); }
    let x = x0 + .25 + rnd() * .3;
    while (x < x1 - .75) {
      const k = rnd(), ph = rnd() * 6.28, linen = LINEN[Math.floor(rnd() * LINEN.length)], dyed = DYED[Math.floor(rnd() * DYED.length)]; let w;
      const hang = (cx, soft = 1) => [cx, at(cx) + .01, ph, soft], pegs = (xs, h) => xs.forEach((q) => box(q, at(q) + .006, Z, .014, .062, .026, 'a98a5e', [h[0], h[1], h[2], 0]));
      if (k < .20) { w = .95 + rnd() * .55; const c = x + w / 2, h = hang(c, .8); panel(c, at(c) + .02, Z, .85 + rnd() * .35, () => w / 2, { nx: 14, ny: 8, folds: 3.4, deep: .045, sag: .05, hex: linen, hang: h }); pegs([x + .04, c, x + w - .04], h); }                                            // sheet
      else if (k < .42) { w = .40 + rnd() * .16; const c = x + w / 2, h = hang(c), band = rnd() * .5 + .4; panel(c, at(c) + .01, Z, .62 + rnd() * .30, () => w / 2, { folds: 1.4, deep: .022, sag: .018, hex: rnd() < .5 ? linen : dyed, hang: h, trim: (v) => (v > .80 && v < .92 ? band : 1) }); pegs([x + .03, x + w - .03], h); }            // towel
      else if (k < .72) { w = .52; const c = x + w / 2, h = hang(c), H = .66 + rnd() * .1, hex = rnd() < .45 ? linen : dyed, y0 = at(c) + .012, sl = .20 + rnd() * .30;                                                                                                                         // shirt, by the hem: the sleeves fall past the shoulders
        panel(c, y0, Z + .012, H, (v) => (v < .72 ? w / 2 * (1 - .06 * Math.sin(v * 4)) : w / 2 * (1 - .06 * Math.sin(2.88)) * (1 - .62 * ss(.72, 1, v) ** 1.3)), { ny: 11, folds: 1.8, deep: .030, sag: .035, hex, hang: h, trim: (v, u) => (Math.abs(u - .5) < .07 ? .88 : v > .95 ? .8 : 1) });
        for (const s of [-1, 1]) panel(c + s * (w / 2 - .055), y0 - H * .70, Z + .004, sl, (v) => .075 - .022 * v, { nx: 4, ny: 6, folds: .8, deep: .020, sag: 0, hex, hang: h, lean: s * .10, off: -.004, trim: (v) => (v > .9 ? .85 : .93) }); pegs([x + .05, x + w - .05], h); }
      else if (k < .90) { w = .42; const c = x + w / 2, h = hang(c), hex = dyed, y0 = at(c) + .012, H = .86 + rnd() * .12; panel(c, y0, Z, .27, (v) => w / 2 * (1 + .06 * v), { ny: 4, folds: 1.2, deep: .020, sag: .02, hex, hang: h, trim: (v) => (v < .13 ? .75 : 1) });                                                                // trousers, by the waist
        for (const s of [-1, 1]) panel(c + s * w * .275, y0 - .25, Z + s * .008, H - .25, (v) => .118 - .028 * v, { nx: 4, ny: 8, folds: .9, deep: .026, sag: 0, hex, hang: h, lean: s * .025, trim: (v, u) => (.96 - .12 * (Math.abs(u - .5) < .15 ? 1 : 0)) }); pegs([x + .03, x + w - .03], h); }
      else { w = .30; for (const q of [0, .16]) { const c = x + .06 + q, h = hang(c, 1.6); panel(c, at(c) + .008, Z, .30, (v) => (v > .7 ? .055 : .042), { nx: 3, ny: 6, folds: .7, deep: .012, sag: 0, hex: dyed, hang: h, lean: .06, trim: (v) => (v < .15 ? .7 : 1) }); pegs([c], h); } }                                                          // socks
      x += w + .05 + rnd() * .22 + (rnd() < .16 ? .5 : 0);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aHang', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += .3;
  const m = inkMaterial(null, 'wash', (s) => { s.uniforms.uWind = timeU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aHang; uniform float uWind;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float hD = max(aHang.y, 0.) * step(aHang.y, 5.), hK = pow(hD, 1.25) * aHang.w, hT = uWind, hA = position.x * .55 - position.z * .35;                          // the draught comes down the street in slow pushes; between them things swing out on their own time
      float hG = .5 + .5 * sin(hT * .37 - hA * .8) * sin(hT * .23 + 1.7), hS = sin(hT * 1.55 + aHang.z) * .6 + sin(hT * 2.6 + aHang.z * 1.7 - hD * 2.4) * .3, hW = sin(hT * 1.05 + aHang.z * 2.3) * .22 * hK;
      objectNormal = normalize(objectNormal + vec3(-hW, 0., 0.) * sign(objectNormal.z) + vec3(0., hS * .16 * hK, 0.));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += (.10 * hG + .085 * hS * (.45 + hG)) * hK + aHang.x * hW + .012 * sin(hT * 3.4 + aHang.z + aHang.x * 9. - hD * 7.) * hK; transformed.y += .05 * hG * hK * hK; transformed.x += .02 * sin(hT * 1.3 + aHang.z) * hK;');
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .05;'); });
  m.side = THREE.DoubleSide; m.name = 'ink'; const mesh = new THREE.Mesh(g, m); mesh.name = 'washing'; mesh.receiveShadow = true; mesh.userData.noCollide = true; return mesh;
}
