// One shadow caster for a whole set. Drawing the shadows of the pad object by object costs more than two hundred draw calls a frame; their outlines never change, so the triangles of everything that casts are joined into one mesh per side rule.
// joinShadows(root): root's meshes stop casting, one invisible mesh in root casts for all of them. Moves and hides with root.
import * as THREE from 'three';
export function joinShadows(root) {
  const inv = new THREE.Matrix4(), m = new THREE.Matrix4(), v = new THREE.Vector3(), sets = new Map(); root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
  root.traverseVisible((o) => { const M = o.material; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow || Array.isArray(M) || M.transparent || M.alphaTest > 0 || M.alphaMap || o.customDepthMaterial || M.colorWrite === false || M.displacementMap || !o.geometry.index) return; const k = (M.shadowSide ?? 'as') + '|' + M.side; if (!sets.has(k)) sets.set(k, { M, list: [] }); sets.get(k).list.push(o); });
  for (const { M, list } of sets.values()) { if (list.length < 2) continue; let nI = 0; for (const o of list) nI += o.geometry.index.count; const P = [], I = new Uint32Array(nI); let at = 0, n = 0;
    for (const o of list) { const g = o.geometry, A = g.attributes.position, X = g.index, map = new Map(); m.multiplyMatrices(inv, o.matrixWorld); const flip = m.determinant() < 0; const start = at;
      for (let i = 0; i < X.count; i++) { const a = X.getX(i); let b = map.get(a); if (b === undefined) { b = n++; map.set(a, b); v.fromBufferAttribute(A, a).applyMatrix4(m); P.push(v.x, v.y, v.z); } I[at++] = b; } if (flip) for (let i = start; i < at; i += 3) { const x = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = x; } o.castShadow = false; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: M.side }); mat.shadowSide = M.shadowSide; mat.onBeforeCompile = () => {}; const c = new THREE.Mesh(g, mat); c.name = 'shadow caster'; c.castShadow = true; c.receiveShadow = false; c.userData.noCollide = true;
    c.onBeforeRender = () => g.setDrawRange(0, 0); c.onAfterRender = () => g.setDrawRange(0, Infinity); root.add(c); } // nothing of it is drawn in the picture itself
}
