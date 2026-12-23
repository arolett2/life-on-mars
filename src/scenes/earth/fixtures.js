// The suit room was baked with legs under its benches and a drain in its floor, but neither reached the model: the benches hung in the air over a black smudge. Here they are.
import * as THREE from 'three';
import { applyProbe } from '../../core/shading.js';
import { mergeTints } from './merge.js';

export function createFixtures(ctx, { probe }) {
  const { mats } = ctx, group = new THREE.Group(), steel = mats.getMat('aluminium~rough=.42'), iron = mats.getMat('metal_dark~rough=.75'), rubber = mats.getMat('rubber'), pit = new THREE.MeshBasicMaterial({ color: 0x050606 }), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
  for (const x of [21.6, 25.0]) for (const s of [-0.85, 0.85]) { // a bent tube at each end, with rubber feet, and a rail between them
    const path = new THREE.CurvePath(), a = V(0, 0.012, -12.03), b = V(0, 0.36, -12.03), c = V(0, 0.412, -12.082), d = V(0, 0.412, -12.348), e = V(0, 0.36, -12.4), f = V(0, 0.012, -12.4);
    path.add(new THREE.LineCurve3(a, b)); path.add(new THREE.QuadraticBezierCurve3(b, V(0, 0.412, -12.03), c)); path.add(new THREE.LineCurve3(c, d)); path.add(new THREE.QuadraticBezierCurve3(d, V(0, 0.412, -12.4), e)); path.add(new THREE.LineCurve3(e, f));
    put(new THREE.TubeGeometry(path, 60, 0.018, 12), steel, x + s); for (const z of [-12.03, -12.4]) put(new THREE.CylinderGeometry(0.021, 0.025, 0.03, 16), rubber, x + s, 0.015, z);
    if (s < 0) put(new THREE.CylinderGeometry(0.011, 0.011, 1.7, 10).rotateZ(Math.PI / 2), steel, x, 0.16, -12.4);
  }
  { // the drain: a frame, bars, dark below
    const x = 24.35, z = -13.75, w = 0.36; put(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), pit, x, 0.002, z);
    for (const q of [-1, 1]) { put(new THREE.BoxGeometry(w + 0.03, 0.008, 0.03), iron, x, 0.003, z + q * w / 2); put(new THREE.BoxGeometry(0.03, 0.008, w + 0.03), iron, x + q * w / 2, 0.003, z); }
    for (let i = 1; i < 12; i++) put(new THREE.BoxGeometry(0.013, 0.007, w), iron, x - w / 2 + i * w / 12, 0.003, z);
  }
  mergeTints(group, { filter: (o) => o.material !== pit }); applyProbe(group, probe, 1);
  return { group, dispose() { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); pit.dispose(); } };
}
