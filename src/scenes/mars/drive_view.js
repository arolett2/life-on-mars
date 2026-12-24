// Where one looks from while driving: the seat, from behind, or low beside the front wheel. V goes round. In the two outside views the player's own suit sits at the wheel.
import * as THREE from 'three';
import { Acting } from '../../lib/people_acting.js';
const clamp = THREE.MathUtils.clamp, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (k, dt) => 1 - Math.exp(-k * dt), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const EYE = V(-0.42, 1.73, 0.42), HIPS = V(-0.42, 1.115, 0.16);
export const VIEWS = ['seat', 'behind', 'wheel'];

export function createViews(ctx, R, D, set, height) {
  const cam = ctx.engine.camera, body = R.body, p = V(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(), b = V(), at = V(), aim = V(), m = new THREE.Matrix4(), UP = V(0, 1, 0);
  const W = { kind: 'seat', get on() { return R.driving && W.kind !== 'seat'; }, driver: null, fov: 0, load: null };
  let lean = 0, turn = 0, wide = 0, dip = 0, dipV = 0, sPitch = 0, sRoll = 0, yaw = 0, orbit = 0, tip = 0, idle = 9, bright = 0, fresh = true, was = 0, g = V(0, -1, 0);
  const base = () => (ctx.instance?.look?.fov === undefined ? 60 : 60);

  // ---- whoever sits at the wheel
  const grips = [-1, 1].map((s) => { const o = new THREE.Object3D(); o.position.set(s * 0.152, 0.012, 0); set.byName.DYN_steer.add(o); return o; });
  W.load = async () => {
    if (W.driver || !ctx.people?.spawnPerson) return; const f = await ctx.people.spawnPerson(ctx, 'suited_02', { parent: body, pos: [0, 0, 0], anim: 'sit_chair_breathe_01', seat: 0.42, shadow: false, dust: 1, look: false }); if (!f?.root || !f.meshes) return;
    for (const x of f.meshes) { x.castShadow = true; x.frustumCulled = false; if (x.userData.part === 'fabric' && x.userData.baseMat) { const c = x.userData.baseMat.clone(); c.onBeforeCompile = x.userData.baseMat.onBeforeCompile; c.customProgramCacheKey = x.userData.baseMat.customProgramCacheKey; c.userData = x.userData.baseMat.userData; c.color.set('#c9632c'); x.material = x.userData.baseMat = c; } }
    const act = new Acting(f); act.air = { pos: HIPS.clone(), q: new THREE.Quaternion() }; act.recline = 0.10; act.leanMax = 0.34; act.feet = { L: V(), R: V() }; grips.forEach((o, i) => act.reach(i ? 'R' : 'L', { pos: o, kind: 'grip', f: [0, 0, 1], t: [0, 1, 0] }, 0.1, { lift: 0 })); f.act = act; f.root.visible = false; W.driver = f; };
  function sit(dt) {
    const f = W.driver; if (!f) return; f.root.visible = W.on; if (!W.on) return; const A = f.act; body.getWorldQuaternion(q);
    // what the body feels: thrown about by the ground, pressed into the turn. Nothing at all in the air
    a.copy(D.bodyAcc).multiplyScalar(-1 / 3.71); if (a.length() > 2.2) a.setLength(2.2); g.lerp(a, ease(9, dt)); A.load.copy(g); A.shake = clamp(Math.abs(R.v) / 40, 0, 0.5) * (D.air ? 0 : 1);
    for (const [k, x] of [['L', -0.53], ['R', -0.31]]) A.feet[k].set(x, 0.885, -0.30 - (k === 'R' ? 0.05 * D.load : 0)).applyMatrix4(body.matrixWorld);
    grips.forEach((o, i) => { const s = i ? 1 : -1, h = A.hands[i ? 'R' : 'L'].b; if (!h) return; o.getWorldQuaternion(q); h.f = a.set(-s * 0.25, 0.25, -0.93).normalize().applyQuaternion(q).toArray(); h.t = a.set(-s * 0.35, 0.2, -0.9).applyQuaternion(q).normalize().toArray(); h.f = b.set(-s * 0.72, -0.62, -0.32).normalize().applyQuaternion(q).toArray(); });
  }

  W.next = () => { W.kind = VIEWS[(VIEWS.indexOf(W.kind) + 1) % VIEWS.length]; fresh = true; R.look.yaw = 0; R.look.pitch = W.kind === 'seat' ? -0.08 : 0; orbit = tip = 0; ctx.store.set('drive.view', W.kind); };
  W.begin = () => { W.kind = VIEWS.includes(ctx.store.get('drive.view', 'seat')) ? ctx.store.get('drive.view', 'seat') : 'seat'; fresh = true; wide = 0; sPitch = R.pitch; sRoll = R.roll; W.load().catch((x) => console.warn('driver: ' + x.message)); };
  W.end = () => { const L = ctx.engine.look; if (L) { L.fov = base(); L.visor = 0.2; if (bright) L.exposure = bright; } if (W.driver) W.driver.root.visible = false; };

  const clear = (from, to) => { a.subVectors(to, from); const d = a.length(), h = ctx.player.raycast?.(from.clone(), a.clone().normalize(), d + 0.3); return h ? clamp((h.distance - 0.35) / d, 0.15, 1) : 1; };
  W.update = (dt, moved) => {
    const L = ctx.engine.look, go = Math.abs(R.v), first = fresh; fresh = false; if (L) { bright ||= L.exposure; L.exposure = bright * (W.kind === 'seat' ? 1 : 0.76); } /* the camera outside is set for the sunlit car in front of it, not for the dark ground */ if (moved) idle = 0; else idle += dt; const turning = D.w.y, lat = clamp(R.v * turning / 4, -1, 1);
    if (W.kind === 'seat') {
      // the head: leans into the turn, looks a little into the curve, rides out the small shakes. The horizon moves less than the cab does
      lean += (lat - lean) * ease(3.2, dt); turn += (clamp(D.st * 0.42 + turning * 0.13, -0.24, 0.24) * clamp(go / 4, 0, 1) - turn) * ease(2.6, dt); const k = first ? 1 : ease(7, dt), kr = first ? 1 : ease(5, dt); sPitch += (R.pitch - sPitch) * k; sRoll += (R.roll - sRoll) * kr;
      const push = clamp(-(D.bodyAcc.y - 0) * 0.0042, -0.05, 0.03) * (D.air ? 0.4 : 1); dipV += ((push - dip) * 90 - dipV * 13) * Math.min(dt, 0.04); dip += dipV * Math.min(dt, 0.04); dip = clamp(dip, -0.06, 0.05);
      a.copy(EYE); a.x -= lean * 0.055; a.y += dip; p.copy(a).applyMatrix4(body.matrixWorld); cam.position.copy(p);
      // the way the cab points, with the calmed pitch and roll of the head
      e.set(sPitch * 0.62, R.yaw, sRoll * 0.42, 'YXZ'); cam.quaternion.setFromEuler(e).multiply(q.setFromEuler(e.set(R.look.pitch, R.look.yaw + turn * Math.cos(R.look.yaw), lean * 0.045, 'YXZ')));
      wide += (clamp((go - 7) / 18, 0, 1) - wide) * ease(1.4, dt); if (L) { L.fov = base() + 8 * wide; L.visor = 0.2; }
    } else if (W.kind === 'behind') {
      // follows where she is going rather than where her nose points, so that a slide is seen
      const flat = Math.hypot(D.v.x, D.v.z), dir = flat > 2 && R.v > 0 ? Math.atan2(-D.v.x, -D.v.z) : R.yaw, to = R.yaw + clamp(wrap(dir - R.yaw), -0.7, 0.7) * 0.6; if (first) { yaw = to; at.copy(R.pos); was = R.y; } yaw += wrap(to - yaw) * ease(3.4, dt);
      if (idle > 1.6 && go > 2) { R.look.yaw *= Math.exp(-1.8 * dt); R.look.pitch *= Math.exp(-1.8 * dt); } R.look.pitch = clamp(R.look.pitch, -0.9, 0.35);
      at.x = R.pos.x; at.z = R.pos.z; was += (R.y - was) * ease(D.air ? 3 : 6, dt); at.y = was; wide += (clamp(go / 24, 0, 1) - wide) * ease(1.5, dt); const w = yaw + R.look.yaw, el = clamp(0.24 - R.look.pitch, 0.03, 1.25), far = 5.9 + 1.5 * wide; aim.set(at.x, at.y + 1.25, at.z); p.set(Math.sin(w) * Math.cos(el), Math.sin(el), Math.cos(w) * Math.cos(el)).multiplyScalar(far).add(aim); const k = clear(aim, p); p.lerpVectors(aim, p, k);
      let low = -1e9; for (const s of [0, 0.35, 0.7]) low = Math.max(low, height(p.x + (at.x - p.x) * s, p.z + (at.z - p.z) * s) - s * 0.5); if (first) tip = 0; const lift = Math.max(0, low + 0.55 - p.y); tip += (lift - tip) * (lift > tip ? ease(16, dt) : ease(2.5, dt)); p.y += Math.max(tip, height(p.x, p.z) + 0.3 - p.y); cam.position.copy(p);
      aim.x -= Math.sin(yaw) * 1.6 * Math.cos(R.look.yaw); aim.z -= Math.cos(yaw) * 1.6 * Math.cos(R.look.yaw); cam.quaternion.setFromRotationMatrix(m.lookAt(p, aim, UP)); if (L) { L.fov = 52 + 8 * wide; L.visor = 0; }
    } else {
      // a camera on an arm bolted to the frame, a hand's breadth over the ground
      if (idle > 2.5 && go > 2) { R.look.yaw *= Math.exp(-1.5 * dt); R.look.pitch *= Math.exp(-1.5 * dt); } const kr = first ? 1 : ease(9, dt); sPitch += (R.pitch - sPitch) * kr; sRoll += (R.roll - sRoll) * kr; if (first) was = R.y; was += (R.y - was) * ease(16, dt);
      e.set(sPitch * 0.8, R.yaw, sRoll * 0.7, 'YXZ'); q.setFromEuler(e); p.set(-2.15, 0.80, 0.62).applyQuaternion(q); p.x += R.pos.x; p.y += was; p.z += R.pos.z; aim.set(R.pos.x, was + 0.9, R.pos.z); const k = clear(aim, p); if (k < 1) p.lerpVectors(aim, p, Math.max(k, 0.55)); p.y = Math.max(p.y, height(p.x, p.z) + 0.24); cam.position.copy(p);
      cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(e.set(-0.085 + R.look.pitch, -0.30 + R.look.yaw, 0, 'YXZ'))); wide += (clamp(go / 24, 0, 1) - wide) * ease(1.5, dt); if (L) { L.fov = 58 + 7 * wide; L.visor = 0; }
    }
    sit(dt); };
  W.dispose = () => { W.driver?.dispose?.(); };
  return W;
}
