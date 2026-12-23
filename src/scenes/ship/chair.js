// The seat in flight: float up to it, sit down, look out over the panel, get up again. Any day, as often as one likes.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = (k) => k * k * (3 - 2 * k);
export function createChair({ ctx, scene, S, add, sfx, seat, freeFloat, busy }) {
  const { player, engine, interact, story } = ctx, hidden = new THREE.MeshBasicMaterial({ visible: false }), box = (p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), hidden); m.position.set(...p); scene.add(m); return m; }; let sat = false, tw = null;
  const back = box([-0.62, 1.02, -0.62], [0.55, 0.8, 0.45]), buckle = box([-0.62, 0.66, -0.9], [0.5, 0.3, 0.6]), SEAT = V(-0.62, 1.34, -0.84), UP = V(-0.18, 1.45, -0.55);
  const glide = (to, yaw, pitch, sec, done) => { const c = engine.camera; tw = { a: c.position.clone(), qa: c.quaternion.clone(), b: to, qb: new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), t: 0, sec, done }; player.vel.set(0, 0, 0); player.setController(ctl); };
  const ctl = { keys: 'E to use', update(dt) { if (!tw) return; tw.t += dt; const k = Math.min(1, tw.t / tw.sec), s = smooth(k), c = engine.camera; c.position.lerpVectors(tw.a, tw.b, s); c.quaternion.slerpQuaternions(tw.qa, tw.qb, s); player.pos.set(c.position.x, c.position.y - 1.68, c.position.z); if (k >= 1) { const d = tw.done; tw = null; player.setController(null); d(); } } };
  add('sit', back, { label: 'Sit down in your seat', range: 1.7 }); const it = interact.items[interact.items.length - 1], on0 = it.enabled;
  it.enabled = () => on0() && player.mode === 'float' && !busy(); it.onUse = () => { sfx('cloth', { vol: 0.6 }); sfx('seatbelt', { delay: 1.3, vol: 0.5 }); glide(SEAT, 0, -0.12, 1.5, () => { sat = true; seat(); }); };
  interact.add(buckle, { label: 'Get up', range: 1.5, through: true, enabled: () => sat && player.mode === 'seat' && !tw && !busy() && !story.speaking, onUse: () => { sat = false; sfx('seatbelt'); sfx('cloth', { vol: 0.5, delay: 0.4 }); glide(UP, 0.35, 0, 1.3, () => freeFloat([UP.x, UP.y, UP.z], 0.35)); } });
  return { get sat() { return sat; }, reset() { sat = false; if (player.controller === ctl) player.setController(null); tw = null; } };
}
