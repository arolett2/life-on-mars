// Aboard on Mars. She stands on her tail, so the bow is up and the wardroom is a shaft: the crew has laid three gratings across it and hooked a ladder through them.
// One walks on the gratings at 3.71 m/s², climbs by hand, stops wherever one likes on the ladder, goes out through the airlock and comes back; sitting down in the seat is how one leaves.
import * as THREE from 'three';
import { applyProbe, cloneMaterial } from '../../core/shading.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = (k) => k * k * (3 - 2 * k), UPRIGHT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), G = 3.71;
const RAIL = (z) => 0.52 - 0.06 * (z - 1); // the ladder leans a little: how far its rungs stand from the cabin floor, which is a wall now
// z of each floor, eye above it, where feet may go, the opening for the ladder (x, y), where one stands after climbing off, what it is called
export const DECKS = [
  { z: 1.86, eye: 1.56, x: [-0.60, 0.70], y: [0.46, 1.84], hole: [-0.34, 0.34, 0.47, 1.16], off: [0.1, 1.46] },
  { z: 5.45, eye: 1.56, x: [-0.72, 0.86], y: [0.36, 1.92], hole: [-0.34, 0.34, 0.12, 0.92], off: [0.15, 1.25] },
  { z: 7.18, eye: 1.42, x: [0.08, 0.72], y: [0.40, 1.92], hole: null, off: [0.30, 1.15] },
];

export function createLanded({ ctx, scene, S, crew, sfx, out, sitDown }) {
  const { player, engine, interact, ui, story } = ctx, e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), f = V(0, 0, 0), hit = { point: V(0, 0, 0) }, probe = V(0, 0, 0), cam = () => engine.camera;
  let on = false, deck = 0, at = V(0, 1.2, 0), vx = 0, vy = 0, bob = 0, trod = 0, hop = 0, up = 0, tw = null, rung = null, lastRung = 0, told = 0, low = 0, kneel = 0, rests = null, probes = null, belt = null, hid = false;
  // ------------------------------------------------------------- gratings, ladder, the strap over the case
  const rig = new THREE.Group(), own = []; rig.visible = false; scene.add(rig);
  { const metal = cloneMaterial(ctx.mats.getMat('metal_painted@6d726c~rough=.55,wear=.5')), steel = cloneMaterial(ctx.mats.getMat('metal_brushed')), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 12), M = [], N = [], m = new THREE.Matrix4(), I = new THREE.Quaternion(), YA = V(0, 1, 0);
    const bar = (x0, x1, y0, y1, z, h) => { if (x1 - x0 > 0.002 && y1 - y0 > 0.002) M.push(m.compose(V((x0 + x1) / 2, (y0 + y1) / 2, z + h / 2), I, V(x1 - x0, y1 - y0, h)).clone()); };
    const rod = (a, b, r) => N.push(m.compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(YA, b.clone().sub(a).normalize()), V(r, a.distanceTo(b), r)).clone());
    const SPAN = [[-0.63, 0.63, 0.46, 1.86], [-1.0, 1.0, 0.10, 2.10], [-0.12, 1.0, 0.10, 2.10]];
    DECKS.forEach((d, i) => { const [x0, x1, y0, y1] = SPAN[i], h = d.hole, w = 0.03; for (const y of [y0, y1 - w]) bar(x0, x1, y, y + w, d.z, 0.04); for (const x of [x0, x1 - w]) bar(x, x + w, y0, y1, d.z, 0.04);
      if (h) { for (const x of [h[0] - w, h[1]]) bar(x, x + w, h[2] - w, h[3] + w, d.z - 0.004, 0.05); for (const y of [h[2] - w, h[3]]) bar(h[0], h[1], y, y + w, d.z - 0.004, 0.05); }
      for (let x = x0 + 0.045; x < x1 - 0.02; x += 0.044) if (h && x > h[0] - 0.03 && x < h[1] + 0.03) { bar(x, x + 0.005, y0, h[2], d.z, 0.03); bar(x, x + 0.005, h[3], y1, d.z, 0.03); } else bar(x, x + 0.005, y0, y1, d.z, 0.03);
      for (let y = y0 + 0.1; y < y1; y += 0.11) if (h && y > h[2] - 0.02 && y < h[3] + 0.02) { bar(x0, h[0], y, y + 0.006, d.z + 0.003, 0.012); bar(h[1], x1, y, y + 0.006, d.z + 0.003, 0.012); } else bar(x0, x1, y, y + 0.006, d.z + 0.003, 0.012); });
    for (const s of [-1, 1]) { rod(V(s * 0.2, RAIL(0.82), 0.82), V(s * 0.2, RAIL(7.2), 7.2), 0.016); for (const z of [2.6, 3.9, 6.3]) rod(V(s * 0.2, RAIL(z), z), V(s * 0.2, 0.06, z + 0.05), 0.008); } for (let z = 0.95; z < 7.1; z += 0.28) rod(V(-0.2, RAIL(z), z), V(0.2, RAIL(z), z), 0.012);
    for (const [g, mat, L] of [[box, metal, M], [tube, steel, N]]) { const im = new THREE.InstancedMesh(g, mat, L.length); L.forEach((x, i) => im.setMatrixAt(i, x)); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; rig.add(im); own.push(im, g, mat); } }

  // ------------------------------------------------------------- the body
  const eyeZ = () => DECKS[deck].z - DECKS[deck].eye + low * 0.62;
  const stand = (dz = 0) => place(at.x, at.y, eyeZ() + dz);
  function place(x, y, z) { e.set(player.pitch, player.yaw, 0); q.copy(UPRIGHT).multiply(new THREE.Quaternion().setFromEuler(e)); cam().position.set(x, y, z); cam().quaternion.copy(q); player.pos.set(x, y - 1.68, z); }
  // the walls and the furniture push back: the body is four balls between ankle and head
  function clear(x, y) { const d = DECKS[deck]; f.set(clamp(x, ...d.x), clamp(y, ...d.y), 0); if (player.bvh) for (let n = 0; n < 2; n++) for (const h of [1.45, 1.05, 0.65, 0.3]) { probe.set(f.x, f.y, d.z - h); const c = player.bvh.closestPointToPoint(probe, hit, 0, 0.17); if (c && c.distance < 0.17) { const dx = probe.x - c.point.x, dy = probe.y - c.point.y, l = Math.hypot(dx, dy); if (l > 1e-4) { f.x += dx / l * (0.17 - l) * (l < 0.17 ? 1 : 0); f.y += dy / l * (0.17 - l) * (l < 0.17 ? 1 : 0); } } }
    const o = d.hole; if (o) { const p = 0.06, a = [f.x - (o[0] - p), (o[1] + p) - f.x, f.y - (o[2] - p), (o[3] + p) - f.y]; if (a.every((v) => v > 0)) { if (o[2] - p < d.y[0]) a[2] = 9; const k = a.indexOf(Math.min(...a)); if (k === 0) f.x = o[0] - p; if (k === 1) f.x = o[1] + p; if (k === 2) f.y = o[2] - p; if (k === 3) f.y = o[3] + p; } }
    return f; }
  const keys = (I) => [(I.down('KeyW') || I.down('ArrowUp') ? 1 : 0) - (I.down('KeyS') || I.down('ArrowDown') ? 1 : 0), (I.down('KeyD') || I.down('ArrowRight') ? 1 : 0) - (I.down('KeyA') || I.down('ArrowLeft') ? 1 : 0)];
  // a way through the air on hands and feet: points, where the eyes look, seconds
  const move = (path, looks, sec, done) => { tw = { path: new THREE.CatmullRomCurve3([cam().position.clone(), ...path]), qs: looks && [cam().quaternion.clone(), ...looks], sec, t: 0, done }; };
  // in the seat, until the chapter that begins there takes the camera: the head sinks into its rest, comes up a hair and lies still
  function resting(dt) { rests.t += dt; const u = rests.t, sink = 1 - Math.exp(-u * 7) * (Math.cos(u * 9) + 0.78 * Math.sin(u * 9)); e.set(0.018 * sink, 0, 0); cam().position.set(rests.p.x, rests.p.y, rests.p.z + 0.014 * sink); cam().quaternion.copy(rests.q).multiply(q.setFromEuler(e)); player.pos.set(rests.p.x, rests.p.y - 1.68, rests.p.z); }
  const ctl = { hands: true, get keys() { return rung ? 'W and S to climb, stop wherever you like, E to use' : 'W A S D to walk, C to kneel, E to use'; }, update(dt, I) {
    if (rests) return resting(dt);
    if (I.enabled && !tw?.qs) { player.yaw -= I.mouse.dx * I.sens; player.pitch = clamp(player.pitch - I.mouse.dy * I.sens, -1.5, 1.5); }
    if (tw) { tw.t += dt; const k = clamp(tw.t / tw.sec, 0, 1), s = smooth(k), p = tw.path.getPoint(s); if (tw.qs) { const n = tw.qs.length - 1, i = Math.min(n - 1, Math.floor(s * n)); cam().position.copy(p); cam().quaternion.slerpQuaternions(tw.qs[i], tw.qs[i + 1], smooth(s * n - i)); cam().position.x += Math.sin(tw.t * 5.2) * 0.012 * Math.sin(k * Math.PI); player.pos.set(p.x, p.y - 1.68, p.z); } else place(p.x, p.y, p.z); if (k >= 1) { const d = tw.done; tw = null; d?.(); } return; }
    if (rung) return climb(dt, I);
    if (I.pressed('KeyC')) kneel = kneel ? 0 : 1; if (I.pressed('Space')) { if (kneel || low > 0.05) kneel = 0; else if (!hop && !up) { up = 1.25; sfx('cloth', { vol: 0.3 }); } } if (hop || up) { hop += up * dt; up -= G * dt; if (hop <= 0) { hop = up = 0; sfx('step_metal', { vol: 0.6 }); } } /* a small jump: there is a ceiling */ if (low !== kneel) low += clamp(kneel - low, -dt * 2.4, dt * 2.4);
    const [fw, sd] = keys(I), l = Math.hypot(fw, sd) || 1, sp = (I.down('ShiftLeft') || I.down('ShiftRight') ? 1.7 : 1.15) * (1 - 0.45 * low) * (player.speedScale ?? 1), a = player.yaw, wx = (sd * Math.cos(a) - fw * Math.sin(a)) / l, wy = (-sd * Math.sin(a) - fw * Math.cos(a)) / l; // across the deck: looking ahead at yaw 0 is towards the cabin floor, where the ladder hangs
    const k = 1 - Math.exp(-dt * 7); vx += (wx * sp - vx) * k; vy += (wy * sp - vy) * k; const c = clear(at.x + vx * dt, at.y + vy * dt), d = Math.hypot(c.x - at.x, c.y - at.y); at.set(c.x, c.y, 0); bob += d; if (bob - trod > 0.66) { trod = bob; sfx('step_metal', { vol: 0.5 }); } stand(-Math.abs(Math.sin(bob * 4.7)) * 0.022 * (hop ? 0 : 1) - hop); // long, light steps
  } };
  // ------------------------------------------------------------- the ladder
  const ends = [DECKS[0].z - 1.30, DECKS[2].z - 1.42]; // eye height at the top and at the foot
  function mount(dir) { const d = DECKS[deck], z = eyeZ(); kneel = low = hop = up = 0; vx = vy = 0; sfx('cloth', { vol: 0.5 }); const to = z + dir * 0.35; move([V(0, RAIL(to + 1.2) + 0.44, clamp(to, ...ends))], null, 0.7, () => { rung = { z: clamp(to, ...ends), v: 0, auto: dir, goal: dir > 0 ? deck + 1 : deck - 1 }; lastRung = rung.z; if (!told++) ui.hint('W up, S down. Stop wherever you like', 7); }); void d; }
  function climb(dt, I) { const [fw] = keys(I); if (fw) rung.auto = 0; const want = (fw ? -fw : rung.auto) * 0.85 * (I.down('ShiftLeft') ? 1.4 : 1); rung.v += (want - rung.v) * (1 - Math.exp(-dt * 8)); const z0 = rung.z; rung.z = clamp(rung.z + rung.v * dt, ...ends);
    if (Math.abs(rung.z - lastRung) > 0.28) { lastRung = rung.z; sfx('step_metal', { vol: 0.38, rate: 1.15 }); } const pull = Math.sin((rung.z / 0.28) * Math.PI) * 0.012; place(pull, RAIL(rung.z + 1.2) + 0.44, rung.z);
    for (let i = 0; i < 3; i++) { const t = clamp(DECKS[i].z - DECKS[i].eye, ...ends), past = (z0 - t) * (rung.z - t) <= 0 && Math.abs(rung.v) > 0.05; if ((past && (rung.auto ? rung.goal === i : i !== 1)) || (i !== 1 && Math.abs(rung.z - t) < 0.03 && fw === (i ? -1 : 1))) return leaveRung(i); } } // the middle deck is passed by unless one meant it, or steps off with E
  function leaveRung(i) { rung = null; deck = i; const o = DECKS[i].off; at.set(o[0], o[1], 0); sfx('step_metal', { vol: 0.6 }); move([V(o[0], o[1], eyeZ())], null, 0.7, () => { vx = vy = 0; }); }

  // ------------------------------------------------------------- things to use
  const hidden = new THREE.MeshBasicMaterial({ visible: false }), proxy = (pos, size) => { const g = new THREE.BoxGeometry(...size), m = new THREE.Mesh(g, hidden); m.position.set(...pos); scene.add(m); own.push(g); return m; }; own.push(hidden);
  const free = () => on && !tw && !L.leaving && !story.speaking && S.script === 'landed', use = (obj, o) => interact.add(obj, { through: true, range: 1.9, ...o, enabled: () => free() && (!o.when || o.when()) });
  use(proxy([0, 0.80, 1.9], [0.62, 0.62, 0.10]), { label: 'Climb down', range: 1.9, when: () => !rung && deck === 0, onUse: () => mount(1) });
  use(proxy([0, 0.50, 5.5], [0.62, 0.7, 0.10]), { label: 'Climb down', range: 2.0, when: () => !rung && deck === 1, onUse: () => mount(1) });
  use(proxy([0, 0.36, 3.6], [0.5, 0.14, 1.5]), { label: 'Climb up', range: 1.8, when: () => !rung && deck === 1, onUse: () => mount(-1) });
  use(proxy([0, 0.22, 5.7], [0.5, 0.14, 1.3]), { label: 'Climb up', range: 1.8, when: () => !rung && deck === 2, onUse: () => mount(-1) });
  use(proxy([0, 1.5, 5.42], [1.6, 0.8, 0.08]), { label: 'Step off the ladder', range: 2.4, when: () => rung && Math.abs(rung.z - (DECKS[1].z - DECKS[1].eye)) < 0.7, onUse: () => leaveRung(1) });
  use(proxy([1.12, 1.16, 4.45], [0.2, 1.3, 1.3]), { label: () => (kneel ? 'Get up' : 'Kneel at the big window'), range: 1.6, when: () => !rung && deck === 1, onUse: () => { kneel = kneel ? 0 : 1; sfx('cloth', { vol: 0.5 }); } });
  use(proxy([0, 1.18, 0.0], [1.0, 1.1, 0.12]), { label: 'Climb up to your seat', range: 2.2, when: () => !rung && deck === 0, onUse: () => { kneel = low = 0; L.up(); } });
  use(proxy([1.02, 1.16, 1.0], [0.12, 1.3, 1.3]), { label: 'Down the airlock and out', range: 2.2, when: () => !rung && deck === 0, onUse: () => L.out() });
  use(proxy([0.62, 1.05, -0.45], [0.55, 0.55, 0.5]), { label: 'Call up to Marguerite', range: 2.1, when: () => crew.talkable && crew.seated && !rung && deck === 0 && !story.talking, onUse: () => story.talk?.('ashore') });

  interact.add(proxy([0.62, 1.12, -0.75], [0.5, 0.6, 0.5]), { label: 'Talk to Marguerite', range: 1.9, through: true, enabled: () => S.script === 'home' && !S.count && player.mode === 'seat' && !player.controller && crew.talkable && !story.talking, onUse: () => story.talk?.('ashore') });

  // ------------------------------------------------------------- in and out of the seat, in and out of the ship
  const local = (yaw, pitch) => UPRIGHT.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))), flat = (x, y) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, 'YXZ')), SEAT = V(-0.62, 1.34, -0.84), upQ = flat(0.5, 0.2);
  const take = () => { on = true; L.leaving = false; rig.visible = true; rung = tw = rests = null; vx = vy = hop = up = 0; kneel = low = 0; player.mode = 'walk'; player.gravity = G; player.vel.set(0, 0, 0); player.setController(ctl); };
  const L = { leaving: false, rig, ctl, DECKS, get deck() { return deck; }, get rung() { return rung; }, get moving() { return !!tw; }, get at() { return at; }, look: local,
    // out of the seat and down into the node
    down(done) { const p = cam().position.clone(), c = cam().quaternion.clone(); take(); deck = 0; at.set(0.2, 1.44, 0); player.yaw = -0.9; player.pitch = -0.08; const q1 = local(player.yaw, player.pitch); cam().position.copy(p); cam().quaternion.copy(c); sfx('seatbelt'); sfx('cloth', { delay: 0.5 }); sfx('step_metal', { vol: 0.6, delay: 3.4 }); move([V(-0.42, 1.46, -1.02), V(-0.05, 1.5, -0.9), V(0.1, 1.42, -0.3), V(0.2, 1.44, eyeZ())], [upQ, q1, q1], 3.8, done); },
    // in through the airlock
    enter(done) { take(); deck = 0; at.set(0.42, 1.44, 0); player.yaw = Math.PI / 2; player.pitch = -0.05; sfx('hatch_open', { vol: 0.8 }); place(1.0, 1.3, eyeZ() + 0.1); move([V(0.7, 1.36, eyeZ() + 0.08), V(0.42, 1.44, eyeZ())], null, 2.4, done); },
    up() { if (!free()) return; sfx('cloth'); sfx('hull_creak', { delay: 1.3, vol: 0.5 }); sfx('cloth_2', { delay: 2.1 }); L.leaving = true; move([V(0, 1.22, 0.12), V(0.02, 1.36, -0.42), V(-0.08, 1.52, -0.98), V(-0.42, 1.46, -1.02), SEAT.clone()], [upQ, upQ, flat(-0.12, 0)], 4.0, () => { rests = { t: 0, p: cam().position.clone(), q: cam().quaternion.clone() }; sfx('cloth', { vol: 0.4 }); sitDown(); }); },
    out() { if (!free()) return; L.leaving = true; out(); },
    // put somebody straight onto a deck (pictures and checks)
    put(i, x, y, yaw = 0, pitch = 0) { take(); deck = i; at.set(x, y, 0); player.yaw = yaw; player.pitch = pitch; const c = clear(x, y); at.set(c.x, c.y, 0); stand(); },
    // where loose things come to rest: the first grating below, unless they fall through the opening
    floor(p) { for (const d of DECKS) { if (p.z > d.z + 0.02) continue; const h = d.hole; if (h && p.x > h[0] && p.x < h[1] && p.y > h[2] && p.y < h[3]) continue; if (d === DECKS[0] ? p.z < 1.9 : d === DECKS[2] ? p.x > -0.12 : true) return d.z; } return 7.36; },
    strap(v) { if (belt) belt.visible = v; },
    bind(list, box) { probes = list; const w = probes.find(([z]) => z === 'w')[1]; rig.children.forEach((o) => applyProbe(o, w, 0.8));
      if (box) { // the case, taken from the rack and stood on the table between the jam and the chess set, with webbing over it: up one side, across the top, down the other
        box.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(box), c = b.getCenter(V(0, 0, 0)), inv = new THREE.Matrix4().copy(box.parent.matrixWorld).invert(), M = new THREE.Matrix4().makeTranslation(-0.815, 0.993, 4.605).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z)).multiply(box.matrixWorld); inv.multiply(M).decompose(box.position, box.quaternion, box.scale); box.updateWorldMatrix(true, true);
        b.setFromObject(box); b.max.y -= 0.045; b.getCenter(c); const s = b.getSize(V(0, 0, 0)), cloth = cloneMaterial(ctx.mats.getMat('fabric@2f3a31')), steel = cloneMaterial(ctx.mats.getMat('metal_brushed')), g = new THREE.Group(), W = 0.034, T = 0.0035, X = c.x + 0.135; own.push(cloth, steel);
        const bit = (y, z, sy, sz, mat = cloth, sx = W, r = 0) => { const q2 = new THREE.BoxGeometry(sx, sy, sz); own.push(q2); const u = q2.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * sx, u.getY(i) * Math.max(sy, sz)); const m = new THREE.Mesh(q2, mat); m.position.set(X, y, z); m.rotation.x = r; m.castShadow = m.receiveShadow = true; applyProbe(m, w); g.add(m); };
        const y1 = b.max.y + T / 2, foot = 0.028; bit(y1, c.z, T, s.z + 2 * T); for (const k of [-1, 1]) { const h = s.y + T; bit(b.min.y + h / 2, c.z + k * (s.z / 2 + T / 2 + foot / 2), Math.hypot(foot, h), T, cloth, W, -k * Math.atan2(foot, h)); bit(b.min.y + 0.004, c.z + k * (s.z / 2 + foot + 0.008), 0.006, 0.022, steel, 0.044); } bit(y1 + 0.004, c.z, 0.006, 0.036, steel, 0.046); belt = g; belt.visible = false; scene.add(belt); } },
    stop() { if (!on) return; on = false; if (hid && crew.person) { crew.person.root.visible = true; hid = false; } tw = rung = rests = null; rig.visible = false; if (player.controller === ctl) player.setController(null); },
    update() { const k = S.lamps * (S.lampK ?? 1) + 0.12; rig.children.forEach((o) => { o.material.envMapIntensity = 0.8 * k; }); if (on && !rests && S.script !== 'landed') L.stop(); /* whoever has just sat down stays seated until the next chapter has him */ const her = crew.person?.root; if (her) { if (on && deck === 2 && !rung) { her.visible = false; hid = true; } else if (hid) { her.visible = true; hid = false; } } /* two gratings down nobody sees the flight deck */ },
    get inNode() { return on && deck === 0 && !rung; }, // the lamp of the room one stands in
    dispose() { own.forEach((x) => x.dispose()); },
  };
  return L;
}
