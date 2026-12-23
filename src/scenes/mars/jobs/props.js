// Things one holds and uses on the surface: loads a Blender set and paints each moving part with two or three finishes, so that a drill costs a dozen draws and not fifty.
import * as THREE from 'three';
import { loadSet } from '../../../core/set.js';
import { cloneMaterial } from '../../../core/shading.js';
const BARE = { metal_brushed: 'C9C6BE', aluminium: 'C4C2BB', brass: 'B08A4A' }, PAINT = { metal_dark: '34332F', plastic_black: '1E1D1B', metal_plate: '6E6A62' };
const shared = new Map();
function finish(ctx, key) { let m = shared.get(key); if (!m) { m = cloneMaterial(ctx.mats.getMat(key, { local: true })); m.vertexColors = true; shared.set(key, m); } return m; }
export function dropFinishes() { shared.forEach((m) => m.dispose()); shared.clear(); }

function merge(ctx, list, frame) { // meshes -> one mesh per finish, in the frame of `frame`
  const by = new Map(), inv = frame.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const o of list) { const [head, opt = ''] = (o.userData.mat || o.material.name).split('~'), [slot, tint] = head.split('@'); let key, c;
    if (BARE[slot]) { key = 'metal_brushed@FFFFFF~dust=.22'; c = tint || BARE[slot]; } else if (PAINT[slot] || slot === 'metal_painted') { key = 'metal_painted@FFFFFF~dust=.3,wear=.42'; c = tint || PAINT[slot] || 'FFFFFF'; } else { key = slot + '@FFFFFF' + (opt ? '~' + opt : ''); c = tint || 'FFFFFF'; if (/^(emissive|glass|concrete)/.test(slot)) key = null; }
    if (!key) { (by.get(o) || by.set(o, []).get(o)).push({ o }); continue; } (by.get(key) || by.set(key, []).get(key)).push({ o, c: new THREE.Color('#' + c) }); }
  const out = [];
  for (const [key, L] of by) {
    if (typeof key !== 'string') { const o = L[0].o; o.updateWorldMatrix(true, false); const m = new THREE.Mesh(o.geometry, o.material); m.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); m.receiveShadow = !o.material.transparent; m.name = o.userData.name || ''; out.push(m); continue; }
    let nv = 0, ni = 0; for (const { o } of L) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const { o, c } of L) { o.updateWorldMatrix(true, false); M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const { position: p, normal: n, uv } = o.geometry.attributes, ix = o.geometry.index, flip = M.determinant() < 0;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(Q, (a + i) * 3); if (uv) { U[(a + i) * 2] = uv.getX(i); U[(a + i) * 2 + 1] = uv.getY(i); } c.toArray(C, (a + i) * 3); }
      for (let i = 0; i < ix.count; i += 3) { I[b + i] = ix.getX(i) + a; I[b + i + 1] = ix.getX(i + (flip ? 2 : 1)) + a; I[b + i + 2] = ix.getX(i + (flip ? 1 : 2)) + a; } a += p.count; b += ix.count; o.geometry.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, finish(ctx, key)); m.castShadow = m.receiveShadow = true; out.push(m);
  }
  return out;
}
/** -> { root, parts: {name: Group with its origin at the pivot}, markers }. Everything that does not move hangs on root. */
export async function loadProp(ctx, file) {
  await ctx.mats.preload(['metal_brushed@FFFFFF', 'metal_painted@FFFFFF']); const set = await loadSet(ctx.assetURL(`sets/${file}.glb`), ctx), root = new THREE.Group(), parts = {}, still = []; root.name = file; set.root.updateMatrixWorld(true);
  const groups = new Map(); set.root.traverse((o) => { if (!o.isMesh) return; let u = o, d = null; while (u && u !== set.root) { const n = u.userData.name || u.name || ''; if (n.startsWith('DYN_')) d = u; u = u.parent; } if (d) (groups.get(d) || groups.set(d, []).get(d)).push(o); else still.push(o); });
  if (still.length) root.add(...merge(ctx, still, set.root)); for (const [d, l] of groups) { const g = new THREE.Group(); d.getWorldPosition(g.position); g.updateMatrixWorld(true); g.add(...merge(ctx, l, g)); g.userData.home = g.position.clone(); parts[(d.userData.name || d.name).slice(4)] = g; root.add(g); }
  return { root, parts, markers: set.markers, dispose() { root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); set.dispose(); } };
}
/** The same thing as one piece in the pose it has now: for the rover and the hand, where nothing on it moves. Returns a Group to show instead of the parts. */
export function bake(ctx, root, skip = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), g = new THREE.Group(), v = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix3(); root.traverse((o) => { if (o.isMesh && o.geometry.attributes.color && !skip.includes(o)) { const k = /^rubber/.test(o.material.name) ? 'rubber' : o.material.uuid; (by.get(k) || by.set(k, []).get(k)).push(o); } });
  for (const l of by.values()) { const A = { position: [], normal: [], uv: [], color: [] }, I = []; for (const o of l) { const n = A.position.length / 3, G = o.geometry.attributes; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); for (let i = 0; i < G.position.count; i++) { v.fromBufferAttribute(G.position, i).applyMatrix4(M); A.position.push(v.x, v.y, v.z); v.fromBufferAttribute(G.normal, i).applyMatrix3(N).normalize(); A.normal.push(v.x, v.y, v.z); } A.uv.push(...G.uv.array); A.color.push(...G.color.array); for (const i of o.geometry.index.array) I.push(i + n); }
    const q = new THREE.BufferGeometry(); for (const k in A) q.setAttribute(k, new THREE.Float32BufferAttribute(A[k], k === 'uv' ? 2 : 3)); q.setIndex(I); const m = new THREE.Mesh(q, l[0].material); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
/** A canvas on a small plane that glows a little, for screens and dials. */
export function panel(w, h, px, glow = 1.6) { const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow })); m.name = 'screen'; return { mesh: m, g: cv.getContext('2d'), cv, touch() { t.needsUpdate = true; }, dispose() { t.dispose(); m.geometry.dispose(); m.material.dispose(); } }; }
