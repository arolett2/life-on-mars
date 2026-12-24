// She came down on pad seven an hour before the hall opened its doors to anybody: the ship as she stands after the return, seen from the windows and from close by. The model is the one that flew (landing/vessel.js), with her engines cold.
import * as THREE from 'three';
import { createVessel } from '../landing/vessel.js';

export async function createHomeShip(ctx, { pad, y, join }) {
  const group = new THREE.Group(); group.name = 'home';
  try {
    const none = () => ({ object3D: new THREE.Group(), update() {}, dispose() {} }), at = new THREE.Vector3(pad[0], y, pad[1]), vessel = await createVessel(ctx, group, { burn: [], fire: none });
    const o = { m: 1e5, pos: at, quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.35), air: new THREE.Vector3(0, 1, 0), legs: 1, shield: false, chute: false, edge: 0, thrust: 0, glow: 0, out: false };
    vessel.update(o, { position: at }, 0, 0); for (const x of [vessel.shield, vessel.chute, vessel.entry.object3D]) x.removeFromParent(); group.updateMatrixWorld(true); const gone = []; group.traverse((x) => { if (x.isMesh && !x.visible || x.isLight) gone.push(x); }); gone.forEach((x) => x.removeFromParent());
    vessel.root.traverse((x) => { x.castShadow = false; }); const small = []; vessel.root.traverse((x) => { if (x.userData.fine) small.push(x); }); join(vessel.root, { zone: (x) => (small.includes(x) ? 'fine' : '') }); const fine = small.filter((x) => x.visible); vessel.root.traverse((x) => { if (x.userData.zone === 'fine') fine.push(x); }); // she stands still now: one mesh for each material, and rivets and rails only for somebody who walks up to her
    return { group, vessel, update(dt, t, cam) { const near = cam.position.distanceTo(at) < 90; fine.forEach((x) => { x.visible = near; }); }, dispose() { vessel.dispose(); } };
  } catch (e) { console.warn('home ship:', e.message); return { group, update() {}, dispose() {} }; }
}
