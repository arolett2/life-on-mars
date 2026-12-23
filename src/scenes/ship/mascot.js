// The knitted lark on its string: a small verlet chain that shows which way "down" is, and that there is none in transit.
import * as THREE from 'three';
const N = 6, LEN = 0.15;
export function createMascot(scene, body, hook, S) {
  const p = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3(hook.x, hook.y - (i / N) * LEN, hook.z)), o = p.map((v) => v.clone()), seg = LEN / N;
  const geo = new THREE.CylinderGeometry(0.0009, 0.0009, 1, 5), mat = new THREE.MeshStandardMaterial({ color: 0xb03a22, roughness: 0.9 }), line = new THREE.InstancedMesh(geo, mat, N); line.frustumCulled = false; line.castShadow = true; scene.add(line);
  if (body?.parent) scene.attach(body);
  const a = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), spin = new THREE.Quaternion(), target = new THREE.Quaternion(), wn = new THREE.Vector3(0, -0.447, 0.894), wp = new THREE.Vector3(0, 1.92, -2.30); // window plane it must not pass
  let yaw = 0.7, spinV = 0.1;
  const step = (h, t) => {
    const g = S.acc.length(), free = g < 0.3; a.copy(S.acc);
    if (free) a.set(Math.sin(t * 0.31) * 0.035, 0.03 + Math.sin(t * 0.23 + 1) * 0.04, 0.03 + Math.cos(t * 0.27) * 0.03); // cabin air
    const damp = free ? 0.996 : 0.990;
    for (let i = 1; i <= N; i++) { d.subVectors(p[i], o[i]).multiplyScalar(damp); o[i].copy(p[i]); p[i].add(d).addScaledVector(a, h * h * (i === N ? 1 : free ? 0.4 : 1)); if (!free && S.thrust > 0) { p[i].x += Math.sin(t * 61 + i) * 0.00009 * g / 9.8; p[i].y += Math.sin(t * 53) * 0.00008 * g / 9.8; } }
    for (let k = 0; k < 14; k++) { for (let i = 0; i < N; i++) { d.subVectors(p[i + 1], p[i]); const L = d.length() || 1e-6; if (free && L < seg) continue; d.multiplyScalar((L - seg) / L); if (i) { const w = i === N - 1 ? 0.15 : 0.5; p[i].addScaledVector(d, 1 - w); p[i + 1].addScaledVector(d, -w); } else p[1].sub(d); } p[0].copy(hook); }
    d.subVectors(p[N], wp); const w = d.dot(wn) - 0.06; if (w < 0) p[N].addScaledVector(wn, -w);
  };
  const place = (dt, t) => {
    for (let i = 0; i < N; i++) { d.subVectors(p[i], p[i + 1]); const L = d.length() || 1e-6; q.setFromUnitVectors(up, d.multiplyScalar(1 / L)); m.compose(a.addVectors(p[i], p[i + 1]).multiplyScalar(0.5), q, one.set(1, L, 1)); line.setMatrixAt(i, m); } line.instanceMatrix.needsUpdate = true; one.set(1, 1, 1);
    if (!body) return; const free = S.acc.length() < 0.3; spinV += (Math.sin(t * 0.17) * 0.15 - spinV) * Math.min(1, dt * 0.5); yaw += spinV * dt; d.subVectors(p[N - 1], p[N]).normalize(); target.setFromUnitVectors(up, d); if (free) target.slerp(q.identity(), 0.25); spin.setFromAxisAngle(up, yaw + 2.4); target.multiply(spin); body.quaternion.slerp(target, dt ? 1 - Math.exp(-dt * (free ? 1.2 : 14)) : 1); body.position.copy(p[N]);
  };
  let acc = 0;
  return {
    update(dt, t) { acc = Math.min(acc + dt, 0.1); while (acc > 1 / 120) { step(1 / 120, t); acc -= 1 / 120; } place(dt, t); },
    reset() { const v = S.phase === 'transit' || S.phase === 'reentry' ? new THREE.Vector3(0.25, 0.55, 0.8) : S.phase === 'launch' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, -1, 0); v.normalize(); p.forEach((x, i) => { x.copy(hook).addScaledVector(v, (i / N) * LEN * (S.phase === 'transit' ? 0.8 : 1)); o[i].copy(x); }); },
    settle() { if (S.acc.length() < 0.3) { p.forEach((x, i) => { const f = i / N; x.copy(hook).add(d.set(0.03 * f + 0.02 * Math.sin(f * 5), 0.02 * Math.sin(f * 7) - 0.03 * f, 0.12 * f)); o[i].copy(x); }); } else for (let i = 0; i < 900; i++) { p.forEach((x, j) => o[j].lerp(x, 0.02)); step(1 / 120, 0); } place(0, 0); },
    dispose() { geo.dispose(); mat.dispose(); line.dispose(); },
  };
}
