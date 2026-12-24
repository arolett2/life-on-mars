// The rims of the places one can walk: nothing here stops a walker without a thing to see, and nobody falls out of the world. Used by earth.js and city.js.
import * as THREE from 'three';

/** Remembers firm ground; whoever drops below `floor` is standing there again a moment later. Call the result once a frame. */
export function firmGround(ctx, floor = -8) {
  const p = ctx.player, last = new THREE.Vector3().copy(p.pos), next = last.clone(); let t = 0;
  return (dt) => {
    if (p.mode !== 'walk') return; t += dt;
    if (p.pos.y < floor) { p.pos.copy(last); p.vel.set(0, 0, 0); ctx.ui.fade?.(1, 0); ctx.ui.fade?.(0, 0.9); t = 0; } else if (p.grounded && t > 0.7) { t = 0; last.copy(next); next.copy(p.pos); } // the one before the last: never the lip itself
  };
}

/** Takes thin boxes out of the invisible collision meshes. boxes: [[minx, miny, minz, maxx, maxy, maxz], ...] in world space. Returns the number of triangles removed. */
export function openWalls(colliders, boxes) {
  const v = new THREE.Vector3(); let n = 0;
  for (const o of colliders) {
    if (!/^COL_/.test(o.userData.name || o.name || '')) continue; o.updateWorldMatrix(true, false); const g = o.geometry, at = g.attributes.position, ix = g.index, len = ix ? ix.count : at.count, keep = [], inside = (i, q) => { v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld); return v.x > q[0] - 0.05 && v.y > q[1] - 0.05 && v.z > q[2] - 0.05 && v.x < q[3] + 0.05 && v.y < q[4] + 0.05 && v.z < q[5] + 0.05; };
    for (let i = 0; i < len; i += 3) { const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); if (boxes.some((q) => t.every((k) => inside(k, q)))) n++; else keep.push(...t); }
    if (keep.length < len) { o.geometry = g.clone(); o.geometry.setIndex(keep); o.geometry.boundingBox = null; }
  }
  return n;
}

/** A fence of posts and rails along lines of [x, z] points: two draw calls, however long. rails: [[height, thickness], ...]. Returns { group, colliders }. */
export function fence(lines, { mat, railMat = mat, step = 3.6, post = [0.07, 2.5, 0.07], rails = [[0.1, 0.016], [1.25, 0.016], [2.45, 0.016]], every = 1, ground = () => 0, high = 3 } = {}) {
  const posts = [], bars = [], group = new THREE.Group(), colliders = [], a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), s = new THREE.Vector3(), hid = new THREE.MeshBasicMaterial({ visible: false });
  for (const l of lines) for (let k = 0; k + 1 < l.length; k++) {
    const [x0, z0] = l[k], [x1, z1] = l[k + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), P = []; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; P.push([x, ground(x, z), z]); }
    P.forEach(([x, y, z], i) => { if (i < n || k + 2 === l.length) posts.push(m.clone().compose(a.set(x, y + post[1] / 2 - 0.15, z), q.identity(), s.set(post[0], post[1] + 0.3, post[2])).clone()); });
    for (let i = 0; i < n; i += every) { const j = Math.min(n, i + every); for (const [h, w] of rails) { a.set(P[i][0], P[i][1] + h, P[i][2]); b.set(P[j][0], P[j][1] + h, P[j][2]); const d = b.clone().sub(a), len = d.length(); bars.push(m.clone().compose(a.clone().addScaledVector(d, 0.5), q.setFromUnitVectors(X, d.normalize()).clone(), s.set(len, w, w))); } }
    const c = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, high + 4, 0.12), hid); c.position.set((x0 + x1) / 2, high / 2 - 1, (z0 + z1) / 2); c.rotation.y = -Math.atan2(z1 - z0, x1 - x0); c.updateMatrixWorld(true); colliders.push(c);
  }
  const box = new THREE.BoxGeometry(1, 1, 1); for (const [list, mt] of railMat === mat ? [[[...posts, ...bars], mat]] : [[posts, mat], [bars, railMat]]) { const i = new THREE.InstancedMesh(box, mt, list.length); list.forEach((x, k) => i.setMatrixAt(k, x)); i.computeBoundingSphere(); i.castShadow = false; i.receiveShadow = true; group.add(i); }
  return { group, colliders };
}
