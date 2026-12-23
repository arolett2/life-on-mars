// Look-at interactions and trigger zones.
import * as THREE from 'three';
const o = new THREE.Vector3(), d = new THREE.Vector3(), b = new THREE.Box3(), h = new THREE.Vector3(), c = new THREE.Vector3();
export class Interact {
  constructor(engine, player, input, ui) { Object.assign(this, { engine, player, input, ui }); this.items = []; this.zones = []; this.cur = null; this.hold = 0; }
  clear() { this.items = []; this.zones = []; this.cur = null; this.ui.prompt(null); }
  add(object, opts) { const it = { object, range: 2.2, hold: 0, pad: 0.06, ...opts }; this.items.push(it); it.remove = () => { this.items = this.items.filter((x) => x !== it); }; return it; }
  zone(shape, cb) { const z = { ...shape, ...cb, inside: false }; if (z.min) z.box = new THREE.Box3(new THREE.Vector3(...z.min), new THREE.Vector3(...z.max)); if (z.pos) z.c = new THREE.Vector3(...z.pos); this.zones.push(z); z.remove = () => { this.zones = this.zones.filter((x) => x !== z); }; return z; }
  update(dt) {
    const cam = this.engine.camera; o.setFromMatrixPosition(cam.matrixWorld); d.set(0, 0, -1).applyQuaternion(cam.quaternion); const ray = new THREE.Ray(o.clone(), d.clone()); let best = null, bs = 1e9;
    if (this.input.enabled) for (const it of this.items) {
      if (!it.object.visible || (it.enabled && !it.enabled())) continue;
      b.setFromObject(it.object); if (b.isEmpty()) { it.object.getWorldPosition(c); b.setFromCenterAndSize(c, h.set(0.3, 0.3, 0.3)); } b.expandByScalar(it.pad); b.getCenter(c);
      const hit = b.containsPoint(o) ? o : ray.intersectBox(b, h), to = c.clone().sub(o), L = to.length(), off = Math.acos(Math.min(1, to.divideScalar(L || 1).dot(d))); let s, miss = 0; if (hit && hit.distanceTo(o) < it.range) s = hit.distanceTo(o); else if (L < it.range && off < 0.1734) { s = L; miss = 0.25; } else continue;
      const wall = this.player.raycast(o, d, s - 0.25); if (wall && !it.through && wall.distance < s - 0.3) continue;
      const k = off + 0.1 * s + miss; if (k < bs) { bs = k; best = it; } // what you look straight at wins over what merely stands nearer, so people do not hide the things on their table
    }
    if (best !== this.cur) { this.cur = best; this.hold = 0; } this.ui.prompt(best ? (typeof best.label === 'function' ? best.label() : best.label) : null, best && best.hold ? this.hold / best.hold : 0);
    if (best) { if (best.hold) { if (this.input.down('KeyE')) { this.hold += dt; if (this.hold >= best.hold) { this.hold = -1e9; best.onUse(best); } } else this.hold = 0; } else if (this.input.pressed('KeyE') || this.input.pressed('Mouse0')) best.onUse(best); }
    const p = this.player.pos; h.set(p.x, p.y + 1, p.z);
    for (const z of [...this.zones]) { const inside = z.box ? z.box.containsPoint(h) : z.c.distanceTo(h) < z.r; if (inside !== z.inside) { z.inside = inside; const f = inside ? z.onEnter : z.onExit; if (f) f(z); } }
  }
}
