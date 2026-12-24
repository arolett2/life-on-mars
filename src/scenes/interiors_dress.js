// Helpers for interiors.js: fewer draw calls (tints become vertex colours), dirt and contact shadows (one mesh a room), and which rooms can be seen from where.
import * as THREE from 'three';
import { cloneMaterial } from '../core/shading.js';

// ---------------------------------------------------------------- merge meshes whose materials differ only in tint
const ATTR = [['position', 3], ['normal', 3], ['uv', 2], ['uv1', 2]];
export function mergeTints(set) {
  const groups = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); set.root.updateMatrixWorld(true);
  set.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const n = o.material.name || '', g = o.geometry; if (/art=|^emissive|^screen/.test(n)) return;
    for (let u = o; u && u !== set.root; u = u.parent) if ((u.userData.name || u.name || '').startsWith('DYN_')) return;
    const [head, opts = ''] = n.split('~'), key = [head.split('@')[0], opts, o.material.lightMap?.uuid || '', o.castShadow, !!g.attributes.uv1].join('|');
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue; let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const out = {}, attrs = ATTR.filter(([k]) => list[0].geometry.attributes[k]); for (const [k, s] of attrs) out[k] = new Float32Array(nv * s); const col = new Float32Array(nv * 3), idx = new Uint32Array(ni); let a = 0, b = 0;
    for (const o of list) {
      const g = o.geometry, c = o.material.color, count = g.attributes.position.count; nm.getNormalMatrix(o.matrixWorld);
      for (const [k, s] of attrs) { const t = g.attributes[k], q = out[k]; if (!t) continue; for (let i = 0; i < count; i++) { const j = (a + i) * s;
        if (s === 3) { v.fromBufferAttribute(t, i); if (k === 'position') v.applyMatrix4(o.matrixWorld); else v.applyMatrix3(nm).normalize(); q[j] = v.x; q[j + 1] = v.y; q[j + 2] = v.z; } else { q[j] = t.getX(i); q[j + 1] = t.getY(i); } } }
      for (let i = 0; i < count; i++) { const j = (a + i) * 3; col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b; }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[b++] = a + g.index.getX(i); else for (let i = 0; i < count; i++) idx[b++] = a + i;
      a += count;
    }
    const g = new THREE.BufferGeometry(); for (const [k, s] of attrs) g.setAttribute(k, new THREE.BufferAttribute(out[k], s)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = cloneMaterial(list[0].material); m.color.setRGB(1, 1, 1); m.vertexColors = true; if (m.sheenColor) m.sheenColor.setRGB(0.30, 0.27, 0.24); m.name = list[0].material.name;
    const o = new THREE.Mesh(g, m), f = list[0]; o.castShadow = f.castShadow; o.receiveShadow = f.receiveShadow; o.name = 'NC_merged'; set.root.add(o); o.matrixWorld.copy(set.root.matrixWorld);
    o.applyMatrix4(new THREE.Matrix4().copy(set.root.matrixWorld).invert()); for (const p of list) { p.removeFromParent(); p.geometry.dispose(); } saved += list.length - 1;
  }
  return saved;
}

// ---------------------------------------------------------------- decals: dark, unlit and transparent, so they darken whatever light is there
const CELL = 256, KINDS = ['blob', 'ring', 'spill', 'scuff', 'wear', 'leak', 'oil', 'tyre', 'drip', 'hand', 'soot', 'cracks', 'edge', 'prints', 'dust', 'crumbs'];
let atlas = null; const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function drawAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = CELL * 4; const g = c.getContext('2d'), S = CELL;
  const soft = (x, y, r, a, col = '10,7,5', in_ = 0) => { const q = g.createRadialGradient(x, y, in_, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.55, `rgba(${col},${a * 0.45})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const D = {
    blob() { soft(S / 2, S / 2, S * 0.49, 1); },
    ring(r) { g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = r() * 6.28; g.strokeStyle = `rgba(20,10,5,${0.2 + r() * 0.5})`; g.lineWidth = 3 + r() * 6; g.beginPath(); g.arc(S / 2, S / 2, S * (0.375 + r() * 0.02), a, a + 0.3 + r() * 1.6); g.stroke(); } soft(S / 2, S / 2, S * 0.36, 0.12); },
    spill(r) { for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = r() ** 1.4 * S * 0.3; g.fillStyle = `rgba(16,8,4,${0.10 + r() * 0.12})`; g.beginPath(); g.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.7, 8 + r() * 34, 8 + r() * 22, r() * 3, 0, 7); g.fill(); } },
    scuff(r) { for (let i = 0; i < 46; i++) { const x = S * (0.14 + r() * 0.6), y = S * (0.12 + r() * 0.75); g.strokeStyle = `rgba(12,9,7,${0.10 + r() * 0.35})`; g.lineWidth = 0.7 + r() * 4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + (r() - 0.5) * 12, x + 12 + r() * 46, y + (r() - 0.5) * 24); g.stroke(); } },
    wear(r) { for (let i = 0; i < 90; i++) { const x = r() * S, y = S * (0.5 + (r() + r() - 1) * 0.36); soft(Math.min(S * 0.8, Math.max(S * 0.2, x)), y, 16 + r() * 34, 0.10, '14,9,6'); } },
    // three clusters side by side, none touching its neighbour: a decal takes one or two of them, either way round, so no two walls carry the same stain. Every run begins where the damp came
    // through, at a height of its own and softly, wanders a little and thins out
    leak(r) { for (let q = 0; q < 3; q++) for (let i = 0; i < 17; i++) { const k = r(), x0 = S * (q + 0.17 + 0.66 * (0.5 + (r() + r() - 1) * 0.5)) / 3, y0 = S * (0.02 + 0.30 * r() * r() + 0.10 * Math.abs(x0 / S * 3 - q - 0.5)), l = (S - y0) * (0.25 + 0.70 * k * k), w0 = 1.2 + r() ** 2 * 7, a = 0.05 + r() * 0.17, ph = r() * 6; let x = x0;
      for (let y = 0; y < l; y += 2) { const t = y / l; x += (r() - 0.5) * 0.7 + Math.sin(y * 0.05 + ph) * 0.10; const w = w0 * (0.5 + 0.5 * Math.min(1, t * 6)) * (1 - 0.55 * t), f = Math.min(1, y / 16) * (1 - t) ** 0.8; g.fillStyle = `rgba(30,20,13,${a * f * 0.55})`; g.fillRect(x - w, y0 + y, 2 * w, 2); g.fillStyle = `rgba(30,20,13,${a * f})`; g.fillRect(x - w * 0.45, y0 + y, w * 0.9, 2); } }
      for (let q = 0; q < 3; q++) for (let i = 0; i < 7; i++) soft(S * (q + 0.3 + r() * 0.4) / 3, S * (0.10 + r() * 0.14), 10 + r() * 16, 0.07, '30,20,13'); },
    oil(r) { for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = r() * S * 0.27; g.fillStyle = `rgba(7,5,4,${0.12 + r() * 0.15})`; g.beginPath(); g.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.8, 10 + r() * 34, 9 + r() * 26, r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = S * (0.34 + r() * 0.13); g.fillStyle = 'rgba(7,5,4,.6)'; g.beginPath(); g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 1 + r() * 4, 0, 7); g.fill(); } },
    tyre(r) { for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { g.save(); g.translate((i + 0.5 + (s > 0 ? 0.5 : 0)) * S / 16.5, S / 2 + s * S * 0.17); g.rotate(s * 0.45); g.fillStyle = `rgba(10,8,7,${0.25 + r() * 0.5})`; g.fillRect(-3.4, -S * 0.15, 6.8, S * 0.3); g.restore(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.6})`; g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 22, 0, 7); g.fill(); } },
    drip(r) { for (let i = 0; i < 60; i++) { const x = S * (0.5 + (r() + r() - 1) * 0.44), y = S * (0.5 + (r() + r() - 1) * 0.44); g.fillStyle = `rgba(12,8,6,${0.3 + r() * 0.5})`; g.beginPath(); g.ellipse(x, y, 1 + r() ** 3 * 11, 1 + r() ** 3 * 9, 0, 0, 7); g.fill(); } },
    hand(r) { for (let i = 0; i < 70; i++) soft(S * (0.18 + r() * 0.64), S * (0.5 + (r() + r() - 1) * 0.30), 10 + r() * 34, 0.09, '18,12,8'); },
    soot(r) { for (let i = 0; i < 40; i++) soft(S * (0.5 + (r() - 0.5) * 0.3 * (1 + i / 20)), S * (0.92 - i / 52), 26 + i * 1.5, 0.16, '8,7,6'); },
    cracks(r) { const go = (x, y, a, n, w) => { g.strokeStyle = 'rgba(10,8,6,.75)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); if (r() < 0.13 && w > 0.8) { g.stroke(); go(x, y, a + (r() < 0.5 ? 0.8 : -0.8), n - i, w * 0.6); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); }; go(18, S * 0.4, 0.15, 19, 1.8); },
    edge() { const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(8,6,5,0)'); q.addColorStop(0.55, 'rgba(8,6,5,.28)'); q.addColorStop(1, 'rgba(8,6,5,1)'); g.fillStyle = q; g.fillRect(0, 0, S, S); },
    prints(r) { for (let i = 0; i < 5; i++) { g.save(); g.translate(S * (0.12 + i * 0.19), S * (i % 2 ? 0.36 : 0.64)); g.rotate((r() - 0.5) * 0.3); g.fillStyle = `rgba(22,15,10,${0.5 - i * 0.07})`; g.beginPath(); g.ellipse(9, 0, 15, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-14, 0, 9, 7.5, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.7)'; for (let k = -6; k < 7; k++) g.fillRect(k * 4, -11, 1.7, 22); g.restore(); } },
    dust(r) { for (let i = 0; i < 46; i++) soft(S * (0.2 + r() * 0.6), S * (0.2 + r() * 0.6), 20 + r() * 36, 0.11, '120,72,44'); },
    crumbs(r) { for (let i = 0; i < 80; i++) { const x = S * (0.5 + (r() + r() - 1) * 0.42), y = S * (0.5 + (r() + r() - 1) * 0.42), k = 1 + r() * 3; g.fillStyle = r() < 0.4 ? 'rgba(150,104,56,.95)' : 'rgba(84,52,26,.95)'; g.fillRect(x, y, k * 1.4, k); } },
  };
  KINDS.forEach((k, i) => { g.save(); g.beginPath(); g.rect((i % 4) * S + 1, Math.floor(i / 4) * S + 1, S - 2, S - 2); g.clip(); g.translate((i % 4) * S, Math.floor(i / 4) * S); D[k](rnd(i * 977 + 31)); g.restore(); g.globalCompositeOperation = 'source-over'; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let decalMat = null;
export function decalMaterial() {
  if (decalMat) return decalMat; atlas = drawAtlas();
  // dirt has no light of its own: it takes a share of what the surface sends back. (Laid over as a colour, red dust shone like a lamp wherever the floor was darker than the paint.)
  decalMat = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, name: 'int_decals', fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  decalMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ vec3 c = gl_FragColor.rgb; float m = max(c.r, max(c.g, c.b)); c = mix(c, pow(c / max(m, 1e-4), vec3(.42)) * .80, smoothstep(.08, .16, m)); gl_FragColor.rgb = c * gl_FragColor.a; }'); }; decalMat.customProgramCacheKey = () => 'int-decals-lit'; return decalMat;
}
// list: [kind, [x,y,z] in three metres, width, height, turn (deg about the normal), alpha, wall yaw in deg or null for floors and tables]
export function decalMesh(list) {
  const P = [], U = [], C = [], I = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(); let k = 0;
  for (const [kind, p, w, h, turn = 0, a = 0.6, wall = null] of list) {
    const i = KINDS.indexOf(kind); if (i < 0) { console.warn('decal kind', kind); continue; } const t = THREE.MathUtils.degToRad(turn), c = Math.cos(t), s = Math.sin(t);
    if (wall === null) { X.set(c, 0, -s); Y.set(s, 0, c).negate(); N.set(0, 1, 0); } else { const y = THREE.MathUtils.degToRad(wall); X.set(Math.cos(y), 0, -Math.sin(y)); Y.set(0, 1, 0); N.set(Math.sin(y), 0, Math.cos(y)); const x0 = X.clone(), y0 = Y.clone(); X.copy(x0).multiplyScalar(c).addScaledVector(y0, s); Y.copy(y0).multiplyScalar(c).addScaledVector(x0, -s); }
    let u0 = ((i % 4) + 0.01) / 4, v1 = 1 - (Math.floor(i / 4) + 0.01) / 4, u1 = u0 + 0.245, v0 = v1 - 0.245;
    { const h = (n) => { const q = Math.sin(p[0] * 12.9 + p[1] * 78.2 + p[2] * 37.7 + n * 19.1) * 43758.5; return q - Math.floor(q); };   // the same stamp the other way round, or a part of it
      if (kind === 'leak') { const [m, n] = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3]][Math.floor(h(1) * 5)], o = u0; u0 = o + 0.245 * m / 3; u1 = o + 0.245 * n / 3; }
      if (h(2) > .5 && !/^(edge|prints|tyre|ring|blob)$/.test(kind)) [u0, u1] = [u1, u0]; if (h(3) > .5 && /^(spill|scuff|wear|oil|drip|hand|dust|crumbs)$/.test(kind)) [v0, v1] = [v1, v0]; }
    for (const [q, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0] + X.x * q * w / 2 + Y.x * r * h / 2 + N.x * 0.0015, p[1] + X.y * q * w / 2 + Y.y * r * h / 2 + N.y * 0.0015, p[2] + X.z * q * w / 2 + Y.z * r * h / 2 + N.z * 0.0015); U.push(q < 0 ? u0 : u1, r < 0 ? v0 : v1); C.push(1, 1, 1, a); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, decalMaterial()); m.renderOrder = 1; m.name = 'decals'; return m;
}

// The books of the archive are one mesh round the whole hall. In parts (left, right, back; ground floor and gallery) only the shelves that can be seen are drawn: a third of them through the open door
export function shelves(root, name = /art=int_spines/) {
  const add = [], v = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !name.test(o.material.name) || !o.geometry.index || o.geometry.index.count < 3e5) return; const g = o.geometry, A = g.attributes.position, ix = g.index, L = new Map();
    for (let t = 0; t < ix.count; t += 3) { v.fromBufferAttribute(A, ix.getX(t)).applyMatrix4(o.matrixWorld); const k = (v.x < -6 ? 0 : v.x > 6 ? 1 : 2) + (v.y > 4 ? 3 : 0); if (!L.has(k)) L.set(k, []); L.get(k).push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
    let first = true; for (const l of L.values()) { const h = new THREE.BufferGeometry(), at = new Map(), I = l.map((i) => { let n = at.get(i); if (n === undefined) at.set(i, n = at.size); return n; }), from = [...at.keys()]; for (const k in g.attributes) { const a = g.attributes[k], d = new a.array.constructor(from.length * a.itemSize); from.forEach((i, n) => { for (let c = 0; c < a.itemSize; c++) d[n * a.itemSize + c] = a.isInterleavedBufferAttribute ? a.data.array[i * a.data.stride + a.offset + c] : a.array[i * a.itemSize + c]; }); h.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize, a.normalized)); }
      h.setIndex(I); h.computeBoundingBox(); h.computeBoundingSphere(); if (first) { o.geometry = h; first = false; } else { const q = new THREE.Mesh(h, o.material); q.name = o.name; q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); add.push([o.parent, q]); } } g.dispose(); });
  add.forEach(([p, q]) => p.add(q));
}

// ---------------------------------------------------------------- openings: a room is drawn when the eye is in it, or can look in through its door or window
const PORT = { // axis the opening faces, plane, side the outside is on, ranges
  bar: { a: 'x', at: -6.0, out: 1, u: [-28.8, -22.9], y: [0, 2.6] }, shop: { a: 'x', at: 6.0, out: -1, u: [-14.2, -9.8], y: [0, 3.7] },
  flat: { a: 'x', at: -22.0, out: 1, u: [-61, -55.6], y: [0, 8.8] }, arch: { a: 'z', at: -95.0, out: 1, u: [-1.5, 1.5], y: [0, 3.6], deep: 1.2 /* the passage through the wall: the room begins a metre behind its front */ },
};
const S0 = new THREE.Vector3();
const S2 = new THREE.Vector3();
export function canSee(id, eye, inside, cam = null) {   // cam: also only while that door or window is in the picture
  const p = PORT[id]; if (id === inside) return true; const u = p.a === 'x' ? 'z' : 'x', d = (eye[p.a] - p.at) * p.out; if (d < -(p.deep || 0.1)) return false; if (!inside) return true;
  const q = PORT[inside]; if (!q || (eye[q.a] - q.at) * q.out > -.06) return true; /* on the sill everything outside is in sight */ const qu = q.a === 'x' ? 'z' : 'x';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { S0[p.a] = p.at; S0[u] = p.u[0] + (p.u[1] - p.u[0]) * i / 4; S0.y = p.y[0] + (p.y[1] - p.y[0]) * j / 2; const k = (q.at - eye[q.a]) / (S0[q.a] - eye[q.a]); if (!(k > 0 && k < 1)) continue; const w = eye[qu] + (S0[qu] - eye[qu]) * k, h = eye.y + (S0.y - eye.y) * k; if (w > q.u[0] - 0.3 && w < q.u[1] + 0.3 && h > q.y[0] - 0.5 && h < q.y[1] + 0.5) { if (!cam) return true; S2.copy(S0).applyMatrix4(cam.matrixWorldInverse); const d = -S2.z; if (d > 0) { const f = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1); if (Math.abs(S2.y) < d * f + 1 && Math.abs(S2.x) < d * f * cam.aspect + 0.8) return true; } } }
  return false;
}

// peep(...): of a room looked into from outside only what the eye can reach through its opening is drawn; from another room through both openings. Boxes are laid on the plane of the opening.
const rectOf = (p, eye, box) => { // the shadow the box throws from the eye onto the opening's plane; null: it reaches this side of the plane
  const u = p.a === 'x' ? 'z' : 'x', e = eye[p.a] - p.at; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let i = 0; i < 8; i++) { const v = i & 1 ? box.max : box.min, w = i & 2 ? box.max : box.min, h = i & 4 ? box.max.y : box.min.y, d = v[p.a] - p.at; if (d * e > -.02 * Math.abs(e)) return null; const k = e / (e - d), x = eye[u] + (w[u] - eye[u]) * k, y = eye.y + (h - eye.y) * k; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
  return [a0, a1, b0, b1]; };
const meets = (p, r) => !r || (r[1] > p.u[0] - .25 && r[0] < p.u[1] + .25 && r[3] > p.y[0] - .25 && r[2] < p.y[1] + .25);
export function peep(id, eye, inside, box) { // id: the room the thing is in, or null for the open city
  const p = id && PORT[id], q = inside && PORT[inside]; if (id === inside) return true;
  if (p && (eye[p.a] - p.at) * p.out > (p.deep ? 3 : .3) && !meets(p, rectOf(p, eye, box))) return false;
  return !(q && !q.deep && (eye[q.a] - q.at) * q.out < -.3 && !meets(q, rectOf(q, eye, box)));
}

// Tumblers and jugs: clear glass is seen by its edge and by what it mirrors; face on there is next to nothing. The plain see-through of the kit is a milky film over the whole wall instead
export function clearGlass(root) {
  const seen = new Set(); root.traverse((o) => { const m = o.isMesh && o.material, k = m && /^glass~opacity=\.(\d+)/.exec(m.name || ''); if (!k || +('.' + k[1]) < .08 || +('.' + k[1]) > .3 || seen.has(m)) return; seen.add(m); const was = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.fragmentShader = s.fragmentShader.replace(/clamp\(max\(opacity, [^)]+\) \+/, 'clamp(.02 + .34 * pow(max(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 0.), 2.2) +').replace('totalDiffuse * gA', 'totalDiffuse * vec3(.50, .58, .56) * gA'); };
    m.customProgramCacheKey = function () { return key.call(this) + '|clear'; }; m.needsUpdate = true; });
}

// ---------------------------------------------------------------- the city's sun shines through roofs onto anything that takes no shadow (all glass): indoors it is switched off
const SUN = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
export function noSun(root) {
  const seen = new Set(); root.traverse((o) => {
    const m = o.isMesh && o.material; if (!m || !m.transparent || m.isMeshBasicMaterial || seen.has(m)) return; seen.add(m); const was = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin).replaceAll(SUN, '#if 0'); };
    m.customProgramCacheKey = function () { return key.call(this) + '|nosun'; }; m.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- stone of our own: name slot~own=<file>,tile=<m>[,rough=][,cw=,ch=]; cw x ch = slab size in metres, every slab cut from another part of the block
const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
export function ownStone(m, map, name) {
  if (!m.userData.lom) return; const k = (q, d) => +(new RegExp('[~,]' + q + '=([\\d.]+)').exec(name)?.[1] ?? d); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  m.userData.lom = { ...m.userData.lom, tC: { value: map }, tN: { value: flat(128, 128, 255) }, tO: { value: flat(255, Math.round(k('rough', 0.16) * 255), 0) }, uTile: { value: k('tile', 1.2) }, uRough: { value: 1 }, uMetal: { value: 0 }, uMacro: { value: k('macro', 0.35) } };
  m.defines = { ...m.defines }; delete m.defines.LOM_STOCH; delete m.defines.LOM_CELL; delete m.defines.LOM_DETAIL;
  if (k('cw', 0)) { m.defines.LOM_CELL = ''; m.userData.lom.uCell = { value: new THREE.Vector4(k('cw', 1), k('ch', 1), 16, 16) }; } else if (!k('plain', 0)) m.defines.LOM_STOCH = '';
  m.needsUpdate = true;
}
// ---------------------------------------------------------------- net curtain: thin cloth seen edge-on is denser, so folds draw themselves; its light is painted, so no sun or lamp can make it glow
export function netCurtain(name) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#' + (/@(\w{6})/.exec(name)?.[1] || 'EDE9DE')).multiplyScalar(+(/lit=([\d.]+)/.exec(name)?.[1] || 0.2)), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, name });
  m.userData.net = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNn, vVv; varying vec2 vNu;').replace('#include <project_vertex>', '#include <project_vertex>\nvNn = normalMatrix * normal; vVv = -mvPosition.xyz; vNu = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNn, vVv; varying vec2 vNu;').replace('#include <opaque_fragment>', `
      vec3 nn = normalize(vNn); float f = abs(dot(nn, normalize(vVv))), hem = smoothstep(.055, .05, vNu.y) + smoothstep(.022, .018, abs(vNu.y - .30)) * .5;
      float a1 = sin(vNu.x * 21.) * .5 + sin(vNu.x * 47. + 1.3) * .3 + sin(vNu.x * 9.1 + .4) * .6; float d = 1. - pow(1. - .40 - .28 * clamp(hem, 0., 1.), 1. / max(mix(f, .75, .55), .3)); d *= 1. + .16 * a1;   // the gathers are uneven: some close, some lie open
      float px = length(fwidth(vNu)) * 260.; vec2 w = abs(fract(vNu * 260.) - .5); d *= mix(.62 + .76 * step(.30, max(w.x, w.y)), 1., clamp(px * 2.2 - .3, 0., 1.));
      outgoingLight *= vec3(1.06, 1., .90) * (.92 + .22 * f + .10 * nn.x) * (1. + .10 * a1) * mix(.86, 1.08, clamp(vNu.y / 1.49, 0., 1.)); diffuseColor.a = clamp(d, 0., .93);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'int-net'; return m;
}
