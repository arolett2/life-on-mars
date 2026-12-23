// The edge of the helmet as you see it from inside: far too close to be sharp. A rubber seal that fades into the view, behind it the pale lining, lit by the place you stand in.
// It hangs on the camera, a moment behind the head when you turn.
import * as THREE from 'three';
import { applyProbe } from '../core/shading.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;

export function createRim(ctx, scene, probe) {
  // offset outwards from the edge of the glass, depth, opacity, grey
  const prof = [[-0.013, 0, 0, 0.05], [-0.008, 0, 0.14, 0.05], [-0.003, 0.0, 0.5, 0.055], [0.002, 0.001, 0.86, 0.07], [0.007, 0.002, 0.985, 0.13], [0.012, 0.004, 1, 0.34], [0.02, 0.008, 1, 0.52], [0.034, 0.016, 1, 0.5], [0.05, 0.026, 1, 0.38], [0.15, 0.06, 1, 0.16]];
  const N = 96, P = [], I = [], S = [], U = [], C = [], g = new THREE.BufferGeometry(), z = -0.17, hw = 1.33, hh = 0.765, e = 2 / 3.0, pw = (v) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = pw(Math.cos(a)), s = pw(Math.sin(a)); prof.forEach(([o, d, al, k], j) => { const l = Math.hypot(c, s) || 1; P.push(c * hw * -z + c / l * o * 1.3, s * hh * -z + s / l * o * 1.3 + 0.0015, z + d); U.push(i / 6, j / 4); C.push(k, k * 0.985, k * 0.95, al); }); }
  const M = prof.length; for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; (j < 5 ? S : I).push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex([...S, ...I]); g.addGroup(0, S.length, 0); g.addGroup(S.length, I.length, 1); g.computeVertexNormals(); // the lining is solid and writes its depth, only the seal fades
  const m = new THREE.Mesh(g, [true, false].map((soft) => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: soft, depthWrite: !soft, roughness: 0.85, side: THREE.DoubleSide }))), last = new THREE.Quaternion(), d = new THREE.Quaternion(), off = V(0, 0, 0), t = V(0, 0, 0); m.renderOrder = 50; m.frustumCulled = false; m.visible = false; m.name = 'own_rim'; scene.add(m); if (probe) applyProbe(m, probe, 1.1);
  return { mesh: m, update(lid, cam, dt, fov = 68) {
    m.visible = lid > 0.02; if (!m.visible) return; d.copy(last).invert().multiply(cam.quaternion); last.copy(cam.quaternion); const v = dt > 0 ? 1 / dt : 0; t.set(clamp(-d.y * v * 0.0022, -0.006, 0.006), clamp(d.x * v * 0.0022, -0.005, 0.005) + (1 - lid) * 0.16, 0); off.lerp(t, 1 - Math.exp(-dt * 9));
    const k = Math.tan(fov * Math.PI / 360) / Math.tan(34 * Math.PI / 180), w = k * cam.aspect / 1.7778; m.scale.set(w, k, 1); m.quaternion.copy(cam.quaternion); m.position.copy(off).applyQuaternion(cam.quaternion).add(cam.position); m.updateMatrixWorld(true);
  }, dispose() { m.removeFromParent(); g.dispose(); m.material.forEach((x) => x.dispose()); } };
}
