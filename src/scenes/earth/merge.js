// Draw-call diet. The sets arrive as one mesh per material NAME; here meshes that differ only by tint are joined (the tint moves into vertex colours),
// lamps and other emissives become one unlit mesh with HDR vertex colours, and every zone casts its sun shadow through a single position-only proxy.
import * as THREE from 'three';
import { cloneMaterial } from '../../core/shading.js';

const v = new THREE.Vector3(), nm = new THREE.Matrix3(), rel = new THREE.Matrix4(), inv = new THREE.Matrix4(), c = new THREE.Color();
const visibleUnder = (o, top) => { for (let u = o; u && u !== top.parent; u = u.parent) if (!u.visible) return false; return true; };

// everything about a library material except its tint
function keyOf(m, lit) {
  if (/^emissive/.test(m.name) && !m.emissiveMap) return 'glow';
  const L = m.userData.lom; if (!L || !m.userData.slot || m.transparent) return null; const r = (x, s = 20) => Math.round(x * s) / s, u = (k) => (L[k] ? L[k].value : 0);
  return [m.userData.slot, lit, r(u('uRough'), 5), r(u('uMetal')), r(u('uTile'), 100), r(u('uMacro'), 4), r(u('uStreak'), 4), r(u('uWear'), 5), r(u('uWet')), r(u('uDust')), m.side, m.envMap ? m.envMap.uuid : 0, r(m.envMapIntensity), Object.keys(m.defines).sort().join()].join('|');
}

function join(list, top, { uv = true, uv1 = false, normal = true, colour = null } = {}) {
  let nv = 0, ni = 0; for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = normal ? new Int16Array(nv * 4) : null, T = uv ? new Float32Array(nv * 2) : null, T1 = uv1 ? new Float32Array(nv * 2) : null, C = colour ? (colour === 'hdr' ? new Float32Array(nv * 3) : new Uint16Array(nv * 4)) : null, I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let a = 0, k = 0; top.updateWorldMatrix(true, false); inv.copy(top.matrixWorld).invert();
  for (const o of list) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, t1 = g.attributes.uv1, cnt = p.count; o.updateWorldMatrix(true, false); rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel); const flip = rel.determinant() < 0;
    if (colour === 'hdr') c.copy(o.material.emissive).multiplyScalar(o.material.emissiveIntensity); else if (colour) c.copy(o.material.color);
    for (let i = 0; i < cnt; i++) { const j = a + i; v.fromBufferAttribute(p, i).applyMatrix4(rel).toArray(P, j * 3); if (N) { v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N[j * 4] = v.x * 32767; N[j * 4 + 1] = v.y * 32767; N[j * 4 + 2] = v.z * 32767; } if (T && t) { T[j * 2] = t.getX(i); T[j * 2 + 1] = t.getY(i); } if (T1) { T1[j * 2] = t1.getX(i); T1[j * 2 + 1] = t1.getY(i); }
      if (C) { if (colour === 'hdr') c.toArray(C, j * 3); else { C[j * 4] = c.r * 65535; C[j * 4 + 1] = c.g * 65535; C[j * 4 + 2] = c.b * 65535; C[j * 4 + 3] = 65535; } } }
    const m = g.index ? g.index.count : cnt, at = (i) => (g.index ? g.index.getX(i) : i) + a; for (let i = 0; i < m; i += 3) { I[k++] = at(i); I[k++] = at(flip ? i + 2 : i + 1); I[k++] = at(flip ? i + 1 : i + 2); } a += cnt; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (N) G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); if (T) G.setAttribute('uv', new THREE.BufferAttribute(T, 2)); if (T1) G.setAttribute('uv1', new THREE.BufferAttribute(T1, 2)); if (C) G.setAttribute('color', colour === 'hdr' ? new THREE.BufferAttribute(C, 3) : new THREE.BufferAttribute(C, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere(); G.computeBoundingBox(); return G;
}

// joins the meshes under `top` (default: all visible static ones) in place; returns the new meshes. Originals stay as invisible colliders.
export function mergeTints(top, { filter = () => true, zone = () => '' } = {}) {
  const groups = new Map(), out = []; top.updateWorldMatrix(true, true);
  top.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || !visibleUnder(o, top) || !filter(o)) return; const lit = o.material.lightMap && o.geometry.attributes.uv1 ? o.material.lightMap.uuid : '', key = keyOf(o.material, lit); if (!key) return; const k = `${key}#${zone(o)}#${o.receiveShadow}`; (groups.get(k) || groups.set(k, []).get(k)).push(o); });
  groups.forEach((list, k) => { const glow = k.startsWith('glow'), m0 = list[0].material; let m;
    if (glow) { m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.name = 'glow'; } else if (list.length === 1) return; else { m = cloneMaterial(m0); m.name = m0.name; m.color.set(0xffffff); m.vertexColors = true; }
    const o = new THREE.Mesh(join(list, top, { uv: !glow, uv1: !!m.lightMap, normal: !glow, colour: glow ? 'hdr' : 'tint' }), m); o.name = 'NC_joined'; o.receiveShadow = list[0].receiveShadow && !glow; o.userData = { ...list[0].userData, name: 'NC_joined', zone: zone(list[0]), casters: list.filter((q) => q.castShadow) }; list.forEach((q) => { q.visible = false; }); top.add(o); out.push(o); });
  return out;
}

// decals and other flat things that share one material object
export function mergeSame(list) {
  const by = new Map(); list.forEach((o) => { if (o.isMesh && !o.children.length && o.parent) { const k = o.material.uuid + o.parent.uuid + o.receiveShadow; (by.get(k) || by.set(k, []).get(k)).push(o); } }); const out = [];
  by.forEach((l) => { if (l.length < 2) { out.push(l[0]); return; } const top = l[0].parent, o = new THREE.Mesh(join(l, top), l[0].material); o.receiveShadow = l[0].receiveShadow; o.renderOrder = l[0].renderOrder; top.add(o); l.forEach((q) => top.remove(q)); out.push(o); }); return out;
}

// One shadow caster per zone. The proxy material is only switched on while the sun's shadow map is drawn.
// Casters cut into 24 m strips across the light, so a shadow box only draws what can throw a shadow into it. Bolts, washers and things lying on the ground are left out.
function slices(g, sun, indoor, wide = 24) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, d = sun.position.clone().sub(sun.target.position).setY(0).normalize(), sets = new Map(), at = (i) => (I ? I.getX(i) : i), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), small = indoor ? .0004 : .006;
  for (let i = 0; i < n; i += 3) { const q = [at(i), at(i + 1), at(i + 2)]; a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]); c.fromBufferAttribute(P, q[2]); if (!indoor && Math.max(a.y, b.y, c.y) < .35) continue; const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); if (L < (indoor ? .05 : .22) || e.subVectors(b, a).cross(f.subVectors(c, a)).length() * .5 < small && L < .6) continue;
    const k = indoor ? 0 : Math.floor(((a.x + b.x + c.x) / 3 * d.z - (a.z + b.z + c.z) / 3 * d.x) / wide), s = sets.get(k) || sets.set(k, { i: [], box: new THREE.Box3() }).get(k); s.i.push(...q); s.box.expandByPoint(a).expandByPoint(b).expandByPoint(c); }
  return [...sets.values()].map((s) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', P); o.setIndex(P.count > 65535 ? new THREE.Uint32BufferAttribute(s.i, 1) : new THREE.Uint16BufferAttribute(s.i, 1)); o.boundingBox = s.box; o.boundingSphere = s.box.getBoundingSphere(new THREE.Sphere()); return o; });
}
export function shadowProxies(scene, sun, zones) {
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); mat.name = 'shadow-proxy'; mat.visible = false; const out = {};
  for (const [name, { top, meshes }] of Object.entries(zones)) { const src = []; for (const o of meshes) { if (o.userData.casters) src.push(...o.userData.casters); else if (o.castShadow) src.push(o); o.castShadow = false; } const all = [...new Set(src)]; if (!all.length) continue; all.forEach((o) => { o.castShadow = false; }); out[name] = slices(join(all, top, { uv: false, normal: false }), sun, name === 'hall' || name === 'suit', name === 'ext' ? 56 : 24).map((g) => { const p = new THREE.Mesh(g, mat); p.castShadow = true; p.userData.noCollide = true; p.name = 'shadow_' + name; top.add(p); return p; }); }
  const up = sun.shadow.updateMatrices.bind(sun.shadow), before = scene.onBeforeRender; sun.shadow.updateMatrices = (l) => { mat.visible = true; up(l); }; scene.onBeforeRender = function (...a) { mat.visible = false; before.apply(this, a); }; // the render list is built first, then the shadow map
  scene.onAfterRender = () => { mat.visible = false; }; return out;
}
