// The page "cameras" with a real picture: when somebody sets S.cams = { texture, names, count, current, setCamera(n) }, the picture lies over the middle screens, above the row of tabs.
// Works with the camera object of ./launch/cameras.js. It has pictures only from the pad to the end of the climb; otherwise the page itself says NO PICTURE.
import * as THREE from 'three';
export function createPictures(S, set) {
  const list = [];
  set.root.traverse((o) => { const n = o.isMesh && o.material.name; if (n === 'scr_nav' || n === 'scr_asc') list.push({ o, k: n.slice(4), quad: null }); });
  function build(e) {
    // the screen is flat and its uv runs from the top left corner: read the plane from three of its corners
    const g = e.o.geometry, P = g.attributes.position, U = g.attributes.uv, V = (i) => new THREE.Vector3().fromBufferAttribute(P, i), far = (i) => { let b = 0, d = -1; for (let j = 0; j < P.count; j++) { const x = Math.abs(U.getX(j) - U.getX(i)) + Math.abs(U.getY(j) - U.getY(i)); if (x > d) { d = x; b = j; } } return b; };
    const a = 0, b = far(a); let c = -1, area = 0; for (let j = 0; j < P.count; j++) { const s = Math.abs((U.getX(b) - U.getX(a)) * (U.getY(j) - U.getY(a)) - (U.getY(b) - U.getY(a)) * (U.getX(j) - U.getX(a))); if (s > area) { area = s; c = j; } } if (c < 0) return null;
    const u0 = U.getX(a), v0 = U.getY(a), ux = U.getX(b) - u0, vx = U.getY(b) - v0, uy = U.getX(c) - u0, vy = U.getY(c) - v0, det = ux * vy - uy * vx, A = V(a), B = V(b).sub(A), C = V(c).sub(A), at = (u, v) => { u -= u0; v -= v0; const s = (u * vy - uy * v) / det, t = (ux * v - u * vx) / det; return A.clone().addScaledVector(B, s).addScaledVector(C, t); };
    const q = [[0.03, 0.10], [0.97, 0.10], [0.97, 0.87], [0.03, 0.87]].map((p) => at(...p)), n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(), face = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0), flip = n.dot(face) < 0; if (flip) n.negate(); q.forEach((p) => p.addScaledVector(n, 0.0012));
    const geo = new THREE.BufferGeometry().setFromPoints(q); geo.setAttribute('normal', new THREE.Float32BufferAttribute([n, n, n, n].flatMap((x) => x.toArray()), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    const m = e.o.material.clone(); m.name = 'camera picture'; m.emissiveMap = S.cams.texture; const mesh = new THREE.Mesh(geo, m); mesh.name = 'camera picture'; mesh.userData.noCollide = true; mesh.layers.mask = e.o.layers.mask; e.o.add(mesh); return mesh;
  }
  return {
    get live() { return !!S.cams?.texture && ['launch', 'ascent'].includes(S.phase); },
    update() { for (const e of list) { const on = this.live && S.page?.[e.k] === 'cameras' && S.power > 0.05; if (on && !e.quad) e.quad = build(e) || { material: {}, dispose() {} }; if (e.quad) { e.quad.visible = on; e.quad.material.emissiveIntensity = e.o.material.emissiveIntensity * 0.7; } } },
    dispose() { list.forEach((e) => { e.quad?.geometry?.dispose(); e.quad?.material?.dispose?.(); }); },
  };
}
