// Cloth, pens and papers that hang in the air while nothing weighs anything. While she stands on Mars they obey: cloth hangs from its hook towards the stern,
// what floated lies on the grating, the berth curtain is tied up. Also the two webbing straps that keep the table's things on the table on any day, and the
// piece of hull behind the port racks opposite the big window.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyProbe, cloneMaterial } from '../../core/shading.js';
import { frame } from './parts.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); // what pointed to the cabin floor points to the stern

export function createHull(set, getMat) { // called before the probes are taken and the meshes sorted by room
  const own = [], add = (w, h, pos, turn, k) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); const mat = cloneMaterial(getMat('metal_painted@8A8F88')); mat.name = 'hull_back'; mat.userData.dim = k; const m = new THREE.Mesh(g, mat); m.position.copy(pos); m.rotation.y = turn; m.name = 'NC_w_hull'; m.userData.name = m.name; m.receiveShadow = true; m.castShadow = true; mat.shadowSide = THREE.DoubleSide; set.root.add(m); own.push(g, mat); };
  add(1.62, 2.40, V(-1.335, 1.13, 4.55), Math.PI / 2, 0.3);
  // the round pane of the big window sits in a turned ring: the model's own edge under it has corners
  { const g = new THREE.LatheGeometry([[0.366, 0.004], [0.364, -0.004], [0.360, -0.007], [0.312, -0.007], [0.307, -0.004], [0.304, 0.002], [0.302, 0.012], [0.302, 0.040]].map(([r, y]) => new THREE.Vector2(r, y)), 128), mat = cloneMaterial(getMat('metal_painted@BDC2B8')), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2.1, u.getY(i) * 0.12); mat.name = 'bezel'; mat.side = THREE.DoubleSide; mat.userData.dim = 0.5; const m = new THREE.Mesh(g, mat); m.position.set(1.72, 1.16, 4.55); m.rotation.z = -Math.PI / 2; m.name = 'NC_w_bezel'; m.userData.name = m.name; m.receiveShadow = m.castShadow = true; set.root.add(m); own.push(g, mat); }
  return { dispose() { own.forEach((x) => x.dispose()); } };
}

export function createLoose({ ctx, set, ops }) {
  const C = ops.carver, own = [], cut = (name, zone, min, max, mat, at, free = true) => C.cut({ zone, min, max, mat, name: 'loose_' + name, at, free });
  const jacket = cut('jacket', 'w', [-0.965, 1.18, 4.88], [-0.80, 1.86, 5.50], /^vc_fabric|^art_paper/, [-0.90, 1.79, 5.18]);
  const towelA = cut('towel_a', 'w', [0.93, 0.78, 6.14], [1.04, 1.30, 6.50], /^vc_fabric/, [1.02, 1.26, 6.32]), towelB = cut('towel_b', 'w', [-1.04, 0.85, 2.74], [-0.97, 1.30, 3.10], /^vc_fabric/, [-1.02, 1.26, 2.92]);
  const penA = cut('pen_a', 'w', [-0.36, 1.24, 3.86], [-0.23, 1.41, 4.02], /^vc_plastic|^metal_brushed/, [-0.30, 1.32, 3.94]), penB = cut('pen_b', 'w', [0.09, 1.60, 5.47], [0.15, 1.70, 5.68], /^vc_plastic|^metal_brushed/, [0.12, 1.645, 5.57]);
  // the strap of the camera under the ceiling hangs from its two eyelets
  const CAM = frame([0.62, -3.95, 1.93], [0.5, 0.866, 0], [-0.4066, 0.2347, 0.8829]), loop = C.cut({ zone: 'w', m: CAM, min: [-0.125, -0.185, -0.045], max: [0.115, 0.045, 0.055], at: [0, 0.03, 0], mat: /^vc_fabric~scale=\.2$/, name: 'loose_camstrap', free: true });
  // the rail round the big window: a steel tube on eight feet. The model has it as a ring of straight pieces, which looked like a slack cable
  { const [rail] = C.cut({ zone: 'w', min: [1.03, 0.30, 3.68], max: [1.075, 2.02, 5.42], mat: /^vc_metal_painted/, name: 'ring', free: true, each: true, only: (s) => s.y > 1.4 && s.z > 1.4 }); if (rail) { const old = rail.children[0], a = old.geometry.attributes, parts = [new THREE.TorusGeometry(0.790, 0.0115, 14, 144).rotateY(Math.PI / 2)]; for (let i = 0; i < 8; i++) { const w = (i + 0.5) * Math.PI / 4, foot = new THREE.CylinderGeometry(0.0085, 0.0085, 0.052, 12).rotateZ(Math.PI / 2).translate(0.026, 0, 0), plate = new THREE.CylinderGeometry(0.021, 0.023, 0.006, 20).rotateZ(Math.PI / 2).translate(0.044, 0, 0); for (const g of [foot, plate]) parts.push(g.translate(0, Math.sin(w) * 0.790, Math.cos(w) * 0.790)); }
    const g = mergeGeometries(parts), n = g.attributes.position.count, u = g.attributes.uv; parts.forEach((x) => x.dispose()); for (let i = 0; i < n; i++) u.setXY(i, u.getX(i) * 2.4, u.getY(i) * 0.06); if (a.color) { const c = new Float32Array(n * a.color.itemSize); for (let i = 0; i < n; i++) for (let k = 0; k < a.color.itemSize; k++) c[i * a.color.itemSize + k] = a.color.getComponent(0, k); g.setAttribute('color', new THREE.BufferAttribute(c, a.color.itemSize)); } if (a.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); old.geometry.dispose(); old.geometry = g; rail.position.set(1.028, 1.16, 4.55); rail.userData.p0 = rail.position.clone(); } }
  const curtain = cut('curtain', 'wb', [-0.40, 0.28, 6.36], [-0.17, 2.005, 6.56], /^vc_fabric|^fabric/, [-0.27, 2.0, 6.45]);
  // the orange line through both hatches and the thin one beside it: slack while nothing weighs anything, in long lazy bows that wander; straight down to the stern on Mars
  const lines = ['n', 'w', 'f'].flatMap((zone) => C.cut({ zone, min: [-0.56, 0.48, -0.40], max: [-0.30, 0.76, 2.45], mat: /^vc_(plastic|rubber)|^(plastic|rubber)/, name: 'loose_line', free: true, each: true, only: (s) => s.z > 2 })).map((g) => { const m = g.children[0], a = m.geometry.attributes.position; m.frustumCulled = false; return { m, a, p0: a.array.slice(), z0: g.position.z }; });
  let lineK = -1; const bow = (t, k) => { for (const l of lines) { const P = l.a.array, Q = l.p0; for (let i = 0; i < Q.length; i += 3) { const s = Math.min(1, Math.max(0, (Q[i + 2] + l.z0 + 0.25) / 2.55)), e = 4 * s * (1 - s) * k; P[i] = Q[i] + e * (0.075 + 0.060 * Math.sin(6.3 * s + 0.5) + 0.014 * Math.sin(t * 0.31 + 5 * s)); P[i + 1] = Q[i + 1] + e * (0.070 + 0.085 * Math.sin(7.4 * s + 2.2) + 0.018 * Math.sin(t * 0.23 + 1.7 - 6 * s)); } l.a.needsUpdate = true; } };
  const lie = (from, to) => new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  // where each of them is while the ship stands on her legs
  const PLACE = [[loop, null, lie(V(0.4066, -0.8829, 0.2347), V(0.866, 0, 0.5))], [jacket, V(-0.965, 0.70, 4.80), DOWN], [towelA, null, DOWN], [towelB, null, DOWN], [penA, V(-0.52, 0.62, 5.440), lie(V(0.055, 0.095, 0.075), V(0.7, 0.7, 0))], [penB, V(0.62, 1.55, 5.440), lie(V(0.004, 0.045, 0.13), V(0.3, -1, 0))]];
  const straps = new THREE.Group(); set.root.parent.add(straps);
  return {
    bind(probes) { const w = probes.find(([z]) => z === 'w')[1], web = cloneMaterial(ctx.mats.getMat('fabric@2f3a31')), steel = cloneMaterial(ctx.mats.getMat('metal_brushed')); own.push(web, steel); for (const g of [jacket, towelA, towelB, penA, penB, curtain]) g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = g === jacket || g === towelA || g === towelB; } });
      // the laptop's strap across the edge of its keyboard, and the elastic the bottle stands in
      const bit = (g, mat, parent, x, y, z, rx = 0, rz = 0) => { own.push(g); const u = g.attributes.uv, m = new THREE.Mesh(g, mat); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.3, u.getY(i) * 0.03); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); parent.add(m); };
      const lap = new THREE.Group(); lap.position.set(-0.65, 0.9925, 4.33); lap.rotation.y = 100 * Math.PI / 180; straps.add(lap); bit(new THREE.BoxGeometry(0.316, 0.0016, 0.024), web, lap, 0, 0.0195, 0.100); for (const k of [-1, 1]) { bit(new THREE.BoxGeometry(0.0016, 0.021, 0.024), web, lap, k * 0.158, 0.010, 0.100); bit(new THREE.BoxGeometry(0.030, 0.0016, 0.024), web, lap, k * 0.172, 0.0010, 0.100); bit(new THREE.BoxGeometry(0.012, 0.005, 0.030), steel, lap, k * 0.180, 0.0028, 0.100); }
      bit(new THREE.CylinderGeometry(0.0318, 0.0318, 0.022, 28, 1, true), web, straps, -0.62, 1.052, 4.77); bit(new THREE.BoxGeometry(0.004, 0.060, 0.020), web, straps, -0.6545, 1.022, 4.77); bit(new THREE.BoxGeometry(0.034, 0.0020, 0.022), web, straps, -0.668, 0.9935, 4.77); 
      // two things to draw instead of eight
      straps.updateMatrixWorld(true); const inv = straps.matrixWorld.clone().invert(), parts = [web, steel].map((mat) => { const l = []; straps.traverse((o) => { if (o.isMesh && o.material === mat) l.push(o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); }); const g = mergeGeometries(l); own.push(g); l.forEach((x) => x.dispose()); return new THREE.Mesh(g, mat); }); straps.clear(); for (const m of parts) { m.receiveShadow = true; applyProbe(m, w); straps.add(m); } },
    reset(phase) { const down = phase === 'landed' || phase === 'home'; for (const [g, p, q] of PLACE) { g.position.copy(down && p ? p : g.userData.p0); g.userData.v?.set(0, 0, 0); g.quaternion.copy(g.userData.q0); if (down) g.quaternion.premultiply(q); } curtain.visible = !down; const up = phase === 'transit' || phase === 'homeTransit' ? 1 : 0; if (up !== lineK) { lineK = up; bow(0, up); } },
    sway(t) { if (lineK) bow(t, 1); },
    straps, pens: [penA, penB], dispose() { own.forEach((x) => x.dispose()); straps.removeFromParent(); },
  };
}
