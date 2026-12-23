// The gates of the lift, as things one sees move: a pair in the cage and one at each landing, all sliding straight up behind their lintels. And the ropes, which end at the cage wherever it is.
import * as THREE from 'three';
import { mergeTints } from './merge.js';
const ease = (k) => k * k * (3 - 2 * k), UP = 1.74, ROOF = 2.95, TOP = 88.5;

// cage: the moving group, standing at its lower stop. pad: the root the painted-on ropes are in. at: { x, z, y0, y1 }
export function createLiftGates({ cage, pad, parent, at, mats, probe }) {
  const find = (n) => { let r = null; cage.traverse((o) => { if (!r && (o.userData.name === n || o.name === n)) r = o; }); return r; };
  const own = ['DYN_gateS', 'DYN_gateN'].map(find), y = own.map((g) => (g ? g.position.y : 0)); own.forEach((g) => g && mergeTints(g));
  const land = own.map((g, i) => { if (!g) return null; const c = g.clone(); c.name = c.userData.name = 'DYN_landgate' + i; c.position.set(at.x + g.position.x, (i ? at.y1 : at.y0) + y[i], at.z + g.position.z + (i ? -0.2 : 0.2)); parent.add(c); return c; });
  // the modelled ropes stop in mid air at 80 m: their lower ends go up into the machine room, four that follow the cage take their place
  const v = new THREE.Vector3(); pad.updateMatrixWorld(true); pad.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); let n = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.y - 80) < 0.02 && Math.abs(Math.abs(v.x - at.x) - 0.15) < 0.02 && Math.abs(Math.abs(v.z - at.z) - 0.1) < 0.02) { v.y = 88.4; v.applyMatrix4(o.matrixWorld.clone().invert()); p.setXYZ(i, v.x, v.y, v.z); n++; } } if (n) p.needsUpdate = true; });
  const rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 7).translate(0, 0.5, 0), mats.getMat('metal_dark~rough=.5'), 4), M = new THREE.Matrix4(); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b], i) => rope.setMatrixAt(i, M.makeTranslation(a * 0.15, 0, b * 0.1))); rope.frustumCulled = false; rope.userData.noCollide = true; rope.position.set(at.x, 0, at.z); if (probe) { rope.material = rope.material.clone(); rope.material.envMap = probe.texture; } parent.add(rope);
  return { set(h, gate) { rope.position.y = h + ROOF; rope.scale.y = Math.max(0.1, TOP - h - ROOF); own.forEach((g, i) => { const d = UP * ease(gate[i]); if (g) g.position.y = y[i] + d; if (land[i]) land[i].position.y = (i ? at.y1 : at.y0) + y[i] + d; }); } };
}
