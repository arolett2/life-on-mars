// Takes away the triangles of a set that lie wholly inside a box (world coordinates). Before the meshes are joined and before the colliders are built.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function trim(root, min, max) {
  const box = new THREE.Box3(V(...min), V(...max)), v = V(0, 0, 0), bb = new THREE.Box3(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !bb.setFromObject(o).intersectsBox(box)) return; const g = o.geometry, p = g.attributes.position, I = g.index; if (!I) return; const ins = new Uint8Array(p.count); for (let i = 0; i < p.count; i++) ins[i] = box.containsPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)) ? 1 : 0;
    const a = I.array, out = []; for (let t = 0; t < a.length; t += 3) if (!(ins[a[t]] && ins[a[t + 1]] && ins[a[t + 2]])) out.push(a[t], a[t + 1], a[t + 2]); if (out.length < a.length) g.setIndex(new THREE.BufferAttribute(new a.constructor(out), 1)); });
}
// A palm of the old shore stood where pad seven was poured later: she would land on it.
export const clearPad = (ext) => trim(ext, [179.5, 0.2, -301.5], [188.5, 15, -292]);
