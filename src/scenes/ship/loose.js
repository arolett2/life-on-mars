// Cloth, pens and papers that hang in the air while nothing weighs anything. While she stands on Mars they obey: cloth hangs from its hook towards the stern,
// what floated lies on the grating, the berth curtain is tied up. Also the two webbing straps that keep the table's things on the table on any day, and the
// piece of hull behind the port racks opposite the big window.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyProbe, cloneMaterial } from '../../core/shading.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); // what pointed to the cabin floor points to the stern

export function createHull(set, getMat) { // called before the probes are taken and the meshes sorted by room
  const own = [], add = (w, h, pos, turn, k) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); const mat = cloneMaterial(getMat('metal_painted@8A8F88')); mat.name = 'hull_back'; mat.userData.dim = k; const m = new THREE.Mesh(g, mat); m.position.copy(pos); m.rotation.y = turn; m.name = 'NC_w_hull'; m.userData.name = m.name; m.receiveShadow = true; m.castShadow = true; mat.shadowSide = THREE.DoubleSide; set.root.add(m); own.push(g, mat); };
  add(1.62, 2.40, V(-1.335, 1.13, 4.55), Math.PI / 2, 0.3);
  return { dispose() { own.forEach((x) => x.dispose()); } };
}

export function createLoose({ ctx, set, ops }) {
  const C = ops.carver, own = [], cut = (name, zone, min, max, mat, at, free = true) => C.cut({ zone, min, max, mat, name: 'loose_' + name, at, free });
  const jacket = cut('jacket', 'w', [-0.965, 1.18, 4.88], [-0.80, 1.86, 5.50], /^vc_fabric|^art_paper/, [-0.90, 1.79, 5.18]);
  const towelA = cut('towel_a', 'w', [0.93, 0.78, 6.14], [1.04, 1.30, 6.50], /^vc_fabric/, [1.02, 1.26, 6.32]), towelB = cut('towel_b', 'w', [-1.04, 0.85, 2.74], [-0.97, 1.30, 3.10], /^vc_fabric/, [-1.02, 1.26, 2.92]);
  const penA = cut('pen_a', 'w', [-0.36, 1.24, 3.86], [-0.23, 1.41, 4.02], /^vc_plastic|^metal_brushed/, [-0.30, 1.32, 3.94]), penB = cut('pen_b', 'w', [0.09, 1.60, 5.47], [0.15, 1.70, 5.68], /^vc_plastic|^metal_brushed/, [0.12, 1.645, 5.57]);
  const curtain = cut('curtain', 'wb', [-0.40, 0.28, 6.36], [-0.17, 2.005, 6.56], /^vc_fabric|^fabric/, [-0.27, 2.0, 6.45]);
  const lie = (from, to) => new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  // where each of them is while the ship stands on her legs
  const PLACE = [[jacket, V(-0.965, 0.70, 4.80), DOWN], [towelA, null, DOWN], [towelB, null, DOWN], [penA, V(-0.52, 0.62, 5.440), lie(V(0.055, 0.095, 0.075), V(0.7, 0.7, 0))], [penB, V(0.62, 1.55, 5.440), lie(V(0.004, 0.045, 0.13), V(0.3, -1, 0))]];
  const straps = new THREE.Group(); set.root.parent.add(straps);
  return {
    bind(probes) { const w = probes.find(([z]) => z === 'w')[1], web = cloneMaterial(ctx.mats.getMat('fabric@2f3a31')), steel = cloneMaterial(ctx.mats.getMat('metal_brushed')); own.push(web, steel); for (const g of [jacket, towelA, towelB, penA, penB, curtain]) g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = g === jacket || g === towelA || g === towelB; } });
      // the laptop's strap across the edge of its keyboard, and the elastic the bottle stands in
      const bit = (g, mat, parent, x, y, z, rx = 0, rz = 0) => { own.push(g); const u = g.attributes.uv, m = new THREE.Mesh(g, mat); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.3, u.getY(i) * 0.03); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); parent.add(m); };
      const lap = new THREE.Group(); lap.position.set(-0.65, 0.9925, 4.33); lap.rotation.y = 100 * Math.PI / 180; straps.add(lap); bit(new THREE.BoxGeometry(0.316, 0.0016, 0.024), web, lap, 0, 0.0195, 0.100); for (const k of [-1, 1]) { bit(new THREE.BoxGeometry(0.0016, 0.021, 0.024), web, lap, k * 0.158, 0.010, 0.100); bit(new THREE.BoxGeometry(0.030, 0.0016, 0.024), web, lap, k * 0.172, 0.0010, 0.100); bit(new THREE.BoxGeometry(0.012, 0.005, 0.030), steel, lap, k * 0.180, 0.0028, 0.100); }
      bit(new THREE.CylinderGeometry(0.0318, 0.0318, 0.022, 28, 1, true), web, straps, -0.62, 1.052, 4.77); bit(new THREE.BoxGeometry(0.004, 0.060, 0.020), web, straps, -0.6545, 1.022, 4.77); bit(new THREE.BoxGeometry(0.034, 0.0020, 0.022), web, straps, -0.668, 0.9935, 4.77); 
      // two things to draw instead of eight
      straps.updateMatrixWorld(true); const inv = straps.matrixWorld.clone().invert(), parts = [web, steel].map((mat) => { const l = []; straps.traverse((o) => { if (o.isMesh && o.material === mat) l.push(o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); }); const g = mergeGeometries(l); own.push(g); l.forEach((x) => x.dispose()); return new THREE.Mesh(g, mat); }); straps.clear(); for (const m of parts) { m.receiveShadow = true; applyProbe(m, w); straps.add(m); } },
    reset(phase) { const down = phase === 'landed' || phase === 'home'; for (const [g, p, q] of PLACE) { g.position.copy(down && p ? p : g.userData.p0); g.quaternion.copy(g.userData.q0); if (down) g.quaternion.premultiply(q); } curtain.visible = !down; },
    straps, dispose() { own.forEach((x) => x.dispose()); straps.removeFromParent(); },
  };
}
