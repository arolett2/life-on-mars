// The two front seats go over on their backs before an entry and come up again under the parachutes: four times the weight is pressed into the chest instead of being pulled down the spine, and whoever lies like that has the windows over the knees.
// Taken out of the big meshes while the ship loads, before carver.finish(). A small motor on a worm drive: it takes its time, and at the end there is a stop one hears.
//   couch.go(1, over)   down; over(): when true, they come up again by themselves        couch.go(0)   up        couch.set(k)   at once, behind a dark picture
//   couch.k 0..1        couch.eye(pos, player)   puts the player's head where the headrest has gone. The eyes stay free the whole time
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), BACK = 48 * Math.PI / 180, FORWARD = 0.26, HIP = V(0, 0.52, -0.60), SEC = 7.5, clamp = THREE.MathUtils.clamp;
export function createCouches({ ctx, carver, crew }) {
  const seats = [-0.62, 0.62].map((x) => carver.cut({ zone: 'f', m: new THREE.Matrix4().makeTranslation(x, HIP.y, HIP.z), name: 'couch' + (x < 0 ? '_l' : '_r'), min: [-0.36, -0.16, -0.42], max: [0.36, 0.98, 0.52], mat: /^(vc_)?(fabric|leather|metal_painted|metal_brushed|plastic)/ }));
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), q = new THREE.Quaternion(), e0 = V(), e1 = V(); let k = 0, from = 0, to = 0, t = 1, over = null, nod = 0, motor = null;
  const ease = (x) => { const r = 0.09; x = clamp(x, 0, 1); const v = 1 / (1 - r); return x < r ? v * x * x / (2 * r) : x > 1 - r ? 1 - v * (1 - x) * (1 - x) / (2 * r) : v * (x - r / 2); }; // a motor: it runs up at once, turns evenly, and stops against its stop
  function place() { // M: from a point of the upright seat (x from its middle line) to where that point is now
    q.setFromAxisAngle(X, BACK * k); M.makeTranslation(0, HIP.y + 0.05 * k, HIP.z - FORWARD * k).multiply(T.makeRotationFromQuaternion(q)).multiply(T.makeTranslation(0, -HIP.y, -HIP.z)); for (const s of seats) { s.position.set(s.userData.p0.x, HIP.y + 0.05 * k, HIP.z - FORWARD * k); s.quaternion.copy(q); s.updateMatrixWorld(true); }
    crew.lie(k, M, q); }
  const sound = (on) => { try { motor?.stop?.(on ? 0 : 0.15); motor = on ? ctx.audio.play('lift_motor', { loop: true, arc: false, vol: 0.16, rate: 1.7, filter: 1500 }) : null; } catch { motor = null; } };
  const api = { seats, get k() { return k; }, get moving() { return t < 1; },
    go(x, end = null) { over = end; if (x === to) return; from = k; to = x; t = 0; sound(true); }, set(x) { over = null; if (motor) sound(false); from = to = k = x; t = 1; nod = x; place(); },
    update(dt) { if (over?.()) api.go(0); if (t < 1 && dt > 0) { t = Math.min(1, t + dt / SEC); k = from + (to - from) * ease(t); place(); if (t >= 1) { sound(false); try { ctx.audio.play('lever', { vol: 0.4 }); ctx.audio.play('cloth', { vol: 0.35, delay: 0.1 }); } catch { /* silent */ } ctx.engine.shake(0.25); } } },
    eye(pos, player) { if (k > 0) { e0.set(0, pos[1], pos[2]); e1.copy(e0).applyMatrix4(M).sub(e0); pos[1] += e1.y; pos[2] += e1.z; } const d = k - nod; if (d) { nod = k; if (Math.abs(d) < 0.5) player.pitch += d * 0.14; } } }; // the head goes back with the seat, the eyes hold on to the windows and give a little
  place(); return api;
}
