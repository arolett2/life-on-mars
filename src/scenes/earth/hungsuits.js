// The suits on the rack: the very suit you put on, hanging empty. One model baked into still meshes, seven times, instead of the smooth dolls of the room's first build.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloneMaterial, applyProbe } from '../../core/shading.js';
import { takeOut } from './suitup.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const RACK = [['c9632c', 0.06], ['c9632c', 0], ['e6e2d6', -0.12], ['c9632c', 0.09], ['e6e2d6', 0.03], ['c9632c', -0.07], ['c9632c', 0.1]], SELF = 1, X0 = 19.95, STEP = 1.53, Z = -9.44, NECK = 1.6, SHELF = 2.085;

// the dolls go, before the room's meshes are joined; and the one on the bench
export function clearRack(root) { RACK.forEach((_, i) => { const x = X0 + i * STEP; for (const [a, b] of [[[x - 0.55, 0.105, -9.95], [x + 0.6, 1.812, -9.02]], [[x - 0.1, 2.083, -9.5], [x + 0.32, 2.6, -8.9]]]) takeOut(root, a, b, 'gone').removeFromParent(); }); takeOut(root, [25.2, 0.4675, -12.5], [25.8, 1, -11.9], 'gone').removeFromParent(); }

// corners and their directions of a body as it stands now, in the space of its inner group, only those the index uses
function bake(mesh, index, inner, slack) {
  const g = mesh.userData.full.geometry, n = g.attributes.position.count, map = new Int32Array(n).fill(-1), I = new Uint32Array(index.length), src = []; index.forEach((i, k) => { if (map[i] < 0) { map[i] = src.length; src.push(i); } I[k] = map[i]; });
  const P = new Float32Array(src.length * 3), N = new Float32Array(src.length * 3), p = V(0, 0, 0), q = V(0, 0, 0), d = V(0, 0, 0), M = inner.matrixWorld.clone().invert().multiply(mesh.matrixWorld), pos = g.attributes.position, nor = g.attributes.normal, E = 0.02 / (M.getMaxScaleOnAxis() || 1);
  src.forEach((i, k) => { p.fromBufferAttribute(pos, i); d.fromBufferAttribute(nor, i); q.copy(p).addScaledVector(d, E); mesh.applyBoneTransform(i, p); mesh.applyBoneTransform(i, q); p.applyMatrix4(M); q.applyMatrix4(M); d.subVectors(q, p).normalize(); if (!(d.lengthSq() > 0.5)) d.set(0, 0, 1);
    if (slack) p.addScaledVector(d, -0.011 - 0.007 * Math.sin(p.y * 23 + p.x * 9) * Math.sin(p.y * 11 + p.z * 17)); p.toArray(P, k * 3); d.toArray(N, k * 3); }); // nobody is in it
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  for (const k of ['uv', '_ao', 'color']) { const a = g.attributes[k]; if (!a) continue; const A = new Float32Array(src.length * a.itemSize); src.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) A[j * a.itemSize + c] = a.getComponent(i, c); }); out.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize)); }
  out.setIndex(new THREE.BufferAttribute(I, 1)); return out;
}

// returns { root, own, ownHelmet }: `own` is Lark's, it leaves the peg when it is put on
export function hangSuits(ctx, own, { scene, probe }) {
  const b = own.b, root = new THREE.Group(), mine = new THREE.Group(), lid = new THREE.Group(); root.name = 'hung_suits'; root.add(mine, lid); scene.add(root);
  const Q = new Float32Array(b.rest), P = [...b.opos]; for (const [s, k] of [['L', 1], ['R', -1]]) b.hand(Q, P, s, [0.29 * k, 0.8, 0.05], [0.05 * k, -1, 0.06], [-0.25 * k, 0, 1], [0.5 * k, 0, -1], 1, 0.35);
  for (let i = 0; i < b.n; i++) b.bones[i].quaternion.fromArray(Q, i * 4); b.bones[0].position.set(...P); b.root.visible = true; own.group.updateMatrixWorld(true); b.meshes[0].skeleton.update();
  const neck = b.X[b.ix.Neck].y, near = {}, far = {}, parts = [];
  for (const m of b.meshes) { const F = m.userData.full, part = m.userData.part, all = F.geometry.index.array, body = m.userData.never ? new Set() : new Set(m.geometry.index.array), low = F.geometry.userData.far?.index.array || all, slack = part === 'fabric'; const isBody = (t, I) => body.has(I[t]) && body.has(I[t + 1]) && body.has(I[t + 2]);
    const pick = (I, want) => { const o = []; for (let t = 0; t < I.length; t += 3) if (isBody(t, I) === want) o.push(I[t], I[t + 1], I[t + 2]); return o; }; parts.push(part);
    near[part] = [bake(m, pick(all, true), b.inner, slack), bake(m, pick(all, false), b.inner, false)]; far[part] = part === 'decal' ? near[part] : [bake(m, pick(low, true), b.inner, slack), bake(m, pick(low, false), b.inner, false)]; }
  const head = new THREE.Box3(); for (const p of parts) { const g = near[p][1]; if (g.index.count) { g.computeBoundingBox(); head.union(g.boundingBox); } } const c = head.getCenter(V(0, 0, 0));
  const at = (i) => new THREE.Matrix4().makeRotationY(Math.PI + RACK[i][1]).setPosition(X0 + i * STEP, NECK - neck, Z), top = (i) => new THREE.Matrix4().makeRotationY(Math.PI + Math.sin(i * 2.4) * 0.45).setPosition(X0 + i * STEP + 0.1, SHELF - head.min.y, -9.21).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z));
  const add = (to, list, part, tint) => { const l = list.filter(([g]) => g.index.count).map(([g, M]) => g.clone().applyMatrix4(M)); if (!l.length) return; const g = mergeGeometries(l); l.forEach((x) => x.dispose()); const m = cloneMaterial(b.meshes.find((x) => x.userData.part === part).userData.full.material); if (tint) m.color.set('#' + tint); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noCollide = true; o.name = 'NC_hung_' + part; to.add(o); };
  const rest = RACK.map((_, i) => i).filter((i) => i !== SELF);
  for (const part of parts) { const tints = part === 'fabric' ? [...new Set(RACK.map((r) => r[0]))] : [null]; for (const t of tints) add(root, rest.filter((i) => !t || RACK[i][0] === t).map((i) => [far[part][0], at(i)]), part, t); add(root, [...rest.map((i) => [far[part][1], top(i)]), [far[part][1], new THREE.Matrix4().makeRotationY(-0.35).setPosition(25.5, 0.468 - head.min.y, -12.2).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z))]], part, part === 'fabric' ? 'e6e2d6' : null); add(mine, [[near[part][0], at(SELF)]], part, part === 'fabric' ? RACK[SELF][0] : null); add(lid, [[near[part][1], top(SELF)]], part, null); }
  // hangers, and what one sees down the neck of an empty suit
  const hook = () => { const w = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.17, -0.06, 0), V(-0.06, 0.0, 0), V(0, 0.045, 0), V(0, 0.2, 0), V(0.0, 0.262, 0.0), V(0, 0.285, 0.028), V(0, 0.262, 0.05)]), 40, 0.0045, 6), o = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.17, -0.06, 0), V(0.06, 0.0, 0), V(0, 0.045, 0)]), 16, 0.0045, 6); return mergeGeometries([w, o]); }, steel = ctx.mats.getMat('chrome'), dark = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.95 });
  const dam = own.damSize ? [(own.damSize[1][0] - own.damSize[0][0]) / 2, (own.damSize[1][2] - own.damSize[0][2]) / 2] : [0.13, 0.13]; void dam;
  const small = (to, ids) => { const h = hook(), a = ids.map((i) => h.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(X0 + i * STEP, NECK, Z))), d = ids.map((i) => new THREE.CircleGeometry(0.115, 24).rotateX(-Math.PI / 2).applyMatrix4(new THREE.Matrix4().makeTranslation(X0 + i * STEP, NECK - 0.035, Z - 0.02))); for (const [l, m] of [[a, steel], [d, dark]]) { const o = new THREE.Mesh(mergeGeometries(l), m); o.userData.noCollide = true; to.add(o); } }; small(root, rest); small(mine, [SELF]);
  applyProbe(root, probe, 1); for (const p of parts) for (const g of [...near[p], ...far[p]]) g.dispose(); root.updateMatrixWorld(true); root.traverse((o) => { o.matrixAutoUpdate = false; if (o.isMesh) { o.geometry.computeBoundingSphere(); o.frustumCulled = true; } });
  return { root, own: mine, ownHelmet: lid, dispose() { root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); root.removeFromParent(); } };
}
