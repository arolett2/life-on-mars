// The sun's shadow map needs shapes, not materials. The walls and everything fixed to them are about eighty meshes only because of their many paints:
// for the shadow they are drawn as one shape for each room. The shape is there for the shadow map alone and is never drawn into the picture.
import * as THREE from 'three';

export function createCasters(root, scene) {
  root.updateMatrixWorld(true); const rooms = new Map(), made = [], v = new THREE.Vector3();
  root.traverse((o) => { const m = o.material; if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || o.isInstancedMesh || !/^NC_[bfnw]_lm_/.test(o.name) || m.transparent || m.alphaTest || !o.visible) return; const k = o.name[3] + (m.shadowSide ?? 'x' + m.side); if (!rooms.has(k)) rooms.set(k, []); rooms.get(k).push(o); });
  for (const [k, list] of rooms) {
    if (list.length < 2) continue; let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const P = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const o of list) { const p = o.geometry.attributes.position, x = o.geometry.index; for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); const n = x ? x.count : p.count; for (let i = 0; i < n; i++) I[b + i] = a + (x ? x.getX(i) : i); a += p.count; b += n; o.castShadow = false; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const src = list[0].material, m = new THREE.MeshBasicMaterial({ side: src.side, colorWrite: false, depthWrite: false }); m.shadowSide = src.shadowSide; m.name = 'casters'; const o = new THREE.Mesh(g, m); o.name = 'casters_' + k; o.castShadow = true; o.matrixAutoUpdate = false;
    o.onBeforeShadow = () => g.setDrawRange(0, Infinity); o.onBeforeRender = () => g.setDrawRange(0, -1); /* less than nothing: no call at all */ scene.add(o); made.push(o);
  }
  return { meshes: made, dispose() { for (const o of made) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } } };
}

// Every key, knob and needle of the flight deck is a thing of its own, so that it can move. From the node and the wardroom nobody can work them:
// from there one copy for each material is drawn instead, made anew from where they stand each time you leave the deck.
export function createFar(parts, scene) {
  const by = new Map(), made = [], v = new THREE.Vector3(), N = new THREE.Matrix3(); let far = false;
  for (const g of parts) { if (g.userData.free || !g.name.startsWith('NC_f_')) continue; for (const o of g.children) if (o.isMesh) { const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } }
  for (const [k, list] of by) if (list.length < 3) by.delete(k);
  function build() { for (const list of by.values()) { let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; } const g = new THREE.BufferGeometry(), first = list[0].geometry.attributes, I = new Uint32Array(ni);
      for (const n in first) { const z = first[n].itemSize, A = new Float32Array(nv * z); let a = 0; for (const o of list) { const s = o.geometry.attributes[n]; if (s) A.set(s.array, a * z); a += o.geometry.attributes.position.count; } g.setAttribute(n, new THREE.BufferAttribute(A, z)); }
      let a = 0, b = 0; for (const o of list) { const x = o.geometry.index; for (let i = 0; i < x.count; i++) I[b + i] = a + x.getX(i); a += o.geometry.attributes.position.count; b += x.count; } g.setIndex(new THREE.BufferAttribute(I, 1));
      const m = new THREE.Mesh(g, list[0].material); m.name = 'far_' + list[0].material.name; m.receiveShadow = list[0].receiveShadow; m.matrixAutoUpdate = false; m.visible = false; m.userData.list = list; scene.add(m); made.push(m); } }
  function place() { for (const m of made) { const P = m.geometry.attributes.position, Q = m.geometry.attributes.normal; let a = 0; for (const o of m.userData.list) { const p = o.geometry.attributes.position, q = o.geometry.attributes.normal, on = o.visible && o.parent.visible; o.updateWorldMatrix(true, false); N.getNormalMatrix(o.matrixWorld); for (let i = 0; i < p.count; i++) { if (on) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); else v.set(0, 0, 0); v.toArray(P.array, (a + i) * 3); if (q) v.fromBufferAttribute(q, i).applyMatrix3(N).normalize().toArray(Q.array, (a + i) * 3); } a += p.count; } P.needsUpdate = true; if (Q) Q.needsUpdate = true; m.geometry.computeBoundingSphere(); } }
  build();
  return { update(z, may) { const f = may && (far ? z > 0.8 : z > 1.0); if (f === far) return; far = f; if (f) place(); for (const m of made) { m.visible = f; for (const o of m.userData.list) o.layers.mask = f ? 0 : 1; } },
    get far() { return far; }, meshes: made, dispose() { for (const o of made) { o.removeFromParent(); o.geometry.dispose(); } } };
}
