// A layer of acting over the motion-capture clips of people.js, for somebody who does things: hands that really touch what they use, a body that hangs free in the air,
// and the weight of acceleration on face and limbs.
//
//   const a = new Acting(person)                 people.js calls it every frame through person.acting
//   a.air = { pos: Vector3 of the hips, q: Quaternion }      where the hips are in the world, whatever the clip does (null: people.js places the feet as usual)
//   a.pose = { glide: 0..1, perch: 0..1 }        shapes of the body in weightlessness, mixed over the clip
//   a.reach('L', { pos, f, t, pole, kind, curl, bone }, sec, { lift })   the hand goes there and stays: pos in the world, f where the fingers point, t where the thumb points
//        kind: 'grip' (closed round something; r: its radius, then the fingers close until they lie on it) | 'palm' (flat on it) | 'tip' (the end of the forefinger) | 'pinch'.     bone: pos, f, t and pole belong to that bone, in body axes (x left, y up, z front)
//   a.free('L', sec)   back to what the clip does          a.touching('L') true when it has arrived
//   a.load             what the body feels, in g, the way things fall (0, -1, 0 is standing on Earth)       a.shake  0..1.5
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mj = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V(), PI_Y = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
// how far each finger closes, thumb first
export const CURL = { rest: [0.25, 0.35, 0.42, 0.48, 0.5], flat: [0.05, 0.06, 0.04, 0.05, 0.08], grip: [0.95, 1.35, 1.4, 1.42, 1.4], hook: [0.5, 1.15, 1.2, 1.2, 1.15], point: [0.75, 0.10, 1.25, 1.35, 1.35], pinch: [0.75, 0.72, 0.78, 0.9, 1.0], hold: [0.7, 0.85, 0.9, 0.95, 0.95] };
const KIND = { grip: 'grip', palm: 'flat', tip: 'point', pinch: 'pinch' };
const FAN = [0.25, 0.42, 0.45, ...Array(4).fill([0.62, 1.0, 0.75]).flat()], flat = (C) => (C.length === 15 ? C : FAN.map((x, i) => x * C[Math.floor(i / 3)])); // one number per finger -> one per joint
const spring = (s, to, w, z, dt) => { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * w * w - 2 * z * w * s.v) * h; s.x += s.v * h; } return s.x; };
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// bones of the face that give way under load, in the axes of the head: up, front, left
const SOFT = ['LCheek', 'RCheek', 'LMasseter', 'RMasseter', 'LMouthCorner', 'RMouthCorner', 'LCaninus', 'RCaninus', 'LMouthBottom', 'RMouthBottom', 'LOuterEyebrow', 'ROuterEyebrow', 'MNose', 'MUpperLip', 'LUpperlip', 'RUpperlip', 'MBottomLip', 'MJaw', 'LEyeBlinkBottom', 'REyeBlinkBottom'];

export class Acting {
  constructor(p) {
    this.p = p; p.acting = this; p.root.rotation.order = 'YXZ'; this.neck = 1; this.load = V(0, -1, 0); this.shake = 0; this.air = null; this.pose = {}; this.poseW = {}; this.slide = 0; this.slideW = 0; this.recline = 0; this.head = 0; this.leanV = V(); this.leanMax = 1.1; this.feet = null; this.feetW = 0;
    this.hands = {}; for (const s of 'LR') this.hands[s] = { w: 0, w0: 0, w1: 0, k: 1, sec: 1, a: null, b: null, cur: null, lift: 0 };
    this.sp = {}; for (const k of ['back', 'down', 'side', 'free', 'jig']) this.sp[k] = { x: k === 'down' ? 1 : 0, v: 0 }; this.br = 0; this.effort = 0; this.puff = 0; this.strain = 0;
    this.soft = SOFT.map((n) => p.fb['Bip01_' + n]).filter(Boolean).map((b) => ({ b, n: b.name.slice(6), p0: b.position.clone(), jaw: b.parent.name === 'Bip01_MJaw' ? b.parent.quaternion.clone().invert() : null, side: /^L|_L/.test(b.name.slice(6)) ? 1 : /^R/.test(b.name.slice(6)) ? -1 : 0 }));
    this.off = {}; this.poses = {}; this.hair = null; for (const m of p.meshes) if (m.userData.part === 'opacity' && m.userData.baseMat?.userData.uHair) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(V()), h = b.getSize(V()); m.userData.baseMat.userData.uHairC.value.set(c.x, c.y, c.z, Math.max(h.x, h.y, h.z) / 2); this.hair = m.userData.baseMat.userData.uHair.value; const k = m.skeleton.bones.findIndex((x) => x.name === 'Bip01_Head'), M = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[Math.max(0, k)], m.bindMatrix).invert(); { const E = V(), H = V(), g = m.geometry.attributes.position; let far = 0; for (const e of ['Bip01_LEye', 'Bip01_REye']) { const i = m.skeleton.bones.findIndex((x) => x.name === e); if (i >= 0) E.addScaledVector(V().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[i], m.bindMatrix).invert()), 0.5); } if (E.lengthSq() > 0) { for (let i = 0; i < g.count; i += 3) far = Math.max(far, H.fromBufferAttribute(g, i).distanceTo(E)); m.userData.baseMat.userData.uHairC.value.set(E.x, E.y, E.z, far); this.hairK = Math.max(h.x, h.y, h.z) / 2 / far; } } /* measured from the eyes: lashes and brows, which hang on the same cards, stay put, and only what is far from them lifts */ this.hairAx = [[0, 0, 1], [1, 0, 0], [0, 1, 0]].map((a) => V(...a).transformDirection(M)); } if (p.hair) { this.hairOff = V(); this.hairTo = [[0, 0, 1], [1, 0, 0], [0, 1, 0]].map((a) => V(...a).applyQuaternion(p.restW[p.ix.Head])); } /* hair drawn strand by strand (people/hair.js) */ this.hs = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 0, v: 0 } };
  }
  // ------------------------------------------------------------- the hands
  reach(side, g, sec = 0.6, { lift = 0.05 } = {}) {
    const h = this.hands[side]; h.a = h.cur && h.w > 0.02 ? { ...h.cur, frozen: true } : null; h.b = { f: [0, 0, 1], t: [side === 'L' ? -1 : 1, 0, 0], pole: [side === 'L' ? 0.6 : -0.6, -0.8, -0.3], local: !!g.bone, kind: 'grip', ...g }; h.b.curlA = flat(Array.isArray(g.curl) ? g.curl : g.r && !g.curl ? this.p.wrap(side, g.r).C : CURL[g.curl || KIND[h.b.kind]]); h.k = 0; h.sec = Math.max(0.05, sec); h.lift = lift; h.w0 = h.w; h.w1 = 1; return h;
  }
  free(side, sec = 0.7) { const h = this.hands[side]; if (h.w1 === 0) return; h.a = null; h.w0 = h.w; h.w1 = 0; h.kw = 0; h.k = 1; h.sec = sec; h.going = true; }
  touching(side) { const h = this.hands[side]; return h.w1 === 1 && h.k >= 0.97; }
  // the point of the hand that does the touching, from the wrist, in the axes of the hand at rest
  offset(side, kind, curl, r) {
    if (r && kind === 'grip') return this.p.wrap(side, r).at; curl = flat(curl);
    const p = this.p, key = side + kind + curl.join(); if (this.off[key]) return this.off[key]; const H = p.handRest[side], palm = H.grip.dot(H.f); let o;
    if (kind === 'grip') o = H.grip.clone(); else if (kind === 'palm') o = H.f.clone().multiplyScalar(palm * 0.72).addScaledVector(H.n, 0.022);
    else { const tip = (k) => { const ax = (k ? v1.crossVectors(H.f, H.n) : v1.crossVectors(H.t, H.n)).normalize().clone(), x = V(), q = p.restW[p.ix[side + ' Hand']].clone(); for (const seg of ['', '1', '2']) { const i = p.ix[`${side} Finger${k}${seg}`]; x.add(v2.copy(p.offs[i]).applyQuaternion(q)); const amt = curl[k * 3 + (+seg)]; q1.copy(p.restW[i]).invert(); q2.setFromAxisAngle(v3.copy(ax).applyQuaternion(q1), amt); q.multiply(q1.fromArray(p.rest, i * 4)).multiply(q2); } return x.add(V(0.024, 0, 0).applyQuaternion(q)); };
      o = tip(1); if (kind === 'pinch') o.lerp(tip(0), 0.5); else o.addScaledVector(H.n, 0.006); }
    return (this.off[key] = o);
  }
  toModel(g, side) { // a goal in the axes of the body as it is this frame
    const p = this.p; if (g.frozen) return g; let pos, dir;
    if (g.bone) { const i = p.ix[g.bone]; q3.copy(p.W[i]).multiply(q2.copy(p.restW[i]).invert()); const q = q3.clone(); pos = V(...g.pos); if (g.sway) { const T = p.t + (side === 'L' ? 0 : 2.4); pos.x += 0.016 * Math.sin(T * 0.53); pos.y += 0.022 * Math.sin(T * 0.41 + 1); pos.z += 0.012 * Math.sin(T * 0.37 + 2); } pos = pos.applyQuaternion(q).add(p.X[i]).toArray(); dir = (d) => V(...d).applyQuaternion(q).toArray(); }
    else { const w = g.pos.isObject3D ? g.pos.getWorldPosition(v1) : g.pos.isVector3 ? v1.copy(g.pos) : v1.set(...g.pos); pos = p.inner.worldToLocal(w).toArray(); if (g.local) dir = (d) => d; else { p.inner.getWorldQuaternion(q3).invert(); const q = q3.clone(); dir = (d) => V(...d).applyQuaternion(q).toArray(); } }
    return { pos, f: dir(g.f), t: dir(g.t), pole: g.local || !g.poleWorld ? g.pole : dir(g.pole), off: this.offset(side, g.kind, g.curlA, g.r), curlA: flat(g.curlA) };
  }
  hand_(Q, P, dt, side) {
    const h = this.hands[side], p = this.p; if (h.w1 === 0 && h.w <= 0.004) { h.w = 0; h.cur = null; return; }
    if (h.w1 === 0) { h.kw = Math.min(1, (h.kw || 0) + dt / h.sec); h.w = h.w0 * (1 - mj(h.kw)); } else { h.k = Math.min(1, h.k + dt / h.sec); h.w = h.w0 + (1 - h.w0) * mj(h.k * 1.15); }
    p.fk(Q, P); const b = this.toModel(h.b, side); let c = b; if (h.a && h.k < 1) { const a = h.a, k = mj(h.k); c = { pos: mix3(a.pos, b.pos, k), f: mix3(a.f, b.f, k), t: mix3(a.t, b.t, k), pole: mix3(a.pole, b.pole, k), off: a.off.clone().lerp(b.off, k), curlA: a.curlA.map((x, i) => x + (b.curlA[i] - x) * k) }; }
    if (h.k < 1 && h.lift) { const s = Math.sin(Math.PI * mj(h.k)) * h.lift; c = { ...c, pos: [c.pos[0], c.pos[1] + s, c.pos[2] - s * 0.4] }; }
    if (h.press) { h.pk = (h.pk || 0) + dt / 0.26; const s = Math.sin(Math.min(1, h.pk) * Math.PI) * 0.011; c = { ...c, pos: c.pos.map((x, i) => x + c.f[i] * s) }; if (h.pk >= 1) { h.press = false; h.pk = 0; } }
    const w = mj(h.w), sh = this.tremble * 0.004; if (sh > 1e-4) { const T = p.t; c = { ...c, pos: [c.pos[0] + Math.sin(T * 53 + h.lift) * sh * (1 - h.k * 0.7), c.pos[1] + Math.sin(T * 61 + 2) * sh * (1 - h.k * 0.7), c.pos[2]] }; }
    h.cur = c; p.hand(Q, P, side, c.pos, c.f, c.t, c.pole, w, null, 0, c.off); this.fingers(Q, side, c.curlA, w);
    // the wrist can miss when the arm is too short: remembered, so that the back can help next frame
    p.fk(Q, P); const wr = v1.copy(p.X[p.ix[side + ' Hand']]), S = p.X[p.ix[side + ' UpperArm']], to = v2.set(...c.pos).sub(S), far = to.length() - (this.armLen ||= p.X[p.ix['L UpperArm']].distanceTo(p.X[p.ix['L Forearm']]) + p.X[p.ix['L Forearm']].distanceTo(p.X[p.ix['L Hand']]) + 0.05); h.short = far > -0.03 && h.w1 ? Math.min(0.6, far + 0.03) * w : 0; h.dir = to.normalize().clone(); void wr;
  }
  fingers(Q, side, C, w) { const p = this.p, H = p.handRest[side], ax = V().crossVectors(H.f, H.n).normalize(), th = V().crossVectors(H.t, H.n).normalize();
    for (let k = 0; k < 5; k++) for (const seg of ['', '1', '2']) { const i = p.ix[`${side} Finger${k}${seg}`], amt = C[k * 3 + (+seg)]; q1.copy(p.restW[i]).invert(); q2.setFromAxisAngle(v1.copy(k ? ax : th).applyQuaternion(q1), amt); q1.fromArray(p.rest, i * 4).multiply(q2); q3.fromArray(Q, i * 4).slerp(q1, w).toArray(Q, i * 4); } }
  press(side) { const h = this.hands[side]; h.press = true; h.pk = 0; }

  // ------------------------------------------------------------- the body, once per frame, after the clip and before the head
  shape(name) { if (this.poses[name]) return this.poses[name]; const p = this.p, s = p.special('float'), Q = new Float32Array(s.Q), P = [...s.p], R = (...a) => p.rot(Q, P, ...a);
    if (name === 'glide') { R('Spine', 1, 0, 0, -0.10); R('Spine1', 1, 0, 0, -0.08); R('Neck', 1, 0, 0, -0.22); R('Head', 1, 0, 0, -0.25); for (const s2 of 'LR') { const k = s2 === 'L' ? 1 : -1; R(s2 + ' Thigh', 1, 0, 0, 0.80 + 0.10 * k); R(s2 + ' Thigh', 0, 0, 1, -0.08 * k); R(s2 + ' Calf', 1, 0, 0, -0.62 + 0.16 * k); R(s2 + ' Foot', 1, 0, 0, 0.25); } }
    if (name === 'perch') { R('Spine1', 1, 0, 0, 0.05); for (const s2 of 'LR') { const k = s2 === 'L' ? 1 : -1; R(s2 + ' Thigh', 1, 0, 0, 0.06 + 0.17 * k); R(s2 + ' Thigh', 0, 0, 1, 0.07 * k); R(s2 + ' Calf', 1, 0, 0, 0.05 + 0.16 * k); R(s2 + ' Foot', 1, 0, 0, 0.10); } } // half folded, one knee higher than the other
    if (name === 'stand') { R('Spine1', 1, 0, 0, 0.06); for (const s2 of 'LR') { const k = s2 === 'L' ? 1 : -1; R(s2 + ' Thigh', 1, 0, 0, 0.42 + 0.07 * k); R(s2 + ' Calf', 1, 0, 0, -0.50 - 0.1 * k); R(s2 + ' Foot', 1, 0, 0, -0.2); } } // pulled straight by something
    if (name === 'curl') { R('Spine1', 1, 0, 0, 0.12); R('Neck', 1, 0, 0, 0.10); for (const s2 of 'LR') { const k = s2 === 'L' ? 1 : -1; R(s2 + ' Thigh', 1, 0, 0, -0.55 + 0.09 * k); R(s2 + ' Calf', 1, 0, 0, 0.45); } }
    return (this.poses[name] = Q); }
  body(Q, P, dt, T) {
    const p = this.p, R = (...a) => p.rot(Q, P, ...a), S = this.sp; dt = Math.min(dt, 0.1);
    for (const k in this.pose) this.poseW[k] ??= 0; for (const k in this.poseW) { const w = (this.poseW[k] = damp(this.poseW[k] || 0, this.pose[k] || 0, 2.2, dt)); if (w > 0.004) { const s = this.shape(k); for (let i = 0; i < p.n; i++) q1.fromArray(Q, i * 4).slerp(q2.fromArray(s, i * 4), w * this.armW(i)).toArray(Q, i * 4); } }
    // what the body feels, in its own axes: out through the back, down through the seat
    p.root.getWorldQuaternion(q1).multiply(PI_Y).invert(); v1.copy(this.load).applyQuaternion(q1); const back = spring(S.back, -v1.z, 13, 0.55, dt), down = spring(S.down, -v1.y, 13, 0.55, dt); spring(S.side, v1.x, 11, 0.5, dt); const none = spring(S.free, 1 - clamp(this.load.length(), 0, 1), 5, 1, dt);
    if (p.clip?.name === 'sit_chair_idle_relaxed_01') p.hold = 0; else if (S.down.x > 1.4 || S.back.x > 0.8) p.hold = Math.max(p.hold, 2); // no slumping in a pilot's seat, and nobody shifts about under load
    const kb = clamp((back - 0.35) / 2.9, 0, 1.15), kd = clamp((down - 1.15) / 2.2, 0, 1.1), k = Math.max(kb, kd); this.kb = kb; this.kd = kd; this.none = none; const g = clamp(this.load.length() - 1, 0, 3); this.neck = 1 - 0.72 * clamp(k, 0, 1); const n = (f, ph) => Math.sin(T * f + ph) * 0.6 + Math.sin(T * f * 1.73 + ph * 2.1) * 0.4, sh = this.shake; this.tremble = clamp(0.5 * sh + 0.4 * k, 0, 1.5);
    // breath: easy when light, and under load a held chest, a short push out and a gulp of air
    const rate = 0.26 + 0.42 * k; this.br = (this.br + dt * rate) % 1; const b = this.br, out = b < 0.16 ? b / 0.16 : b < 0.28 ? 1 - (b - 0.16) / 0.12 * 0.55 : Math.max(0, 0.45 * (1 - (b - 0.28) / 0.5)); this.puff = out * k; if (k > 0.02) { R('Spine1', 1, 0, 0, (0.022 - 0.05 * out) * k); R('Spine2', 1, 0, 0, -0.02 * k * (1 - out)); }
    this.reclineW = this.snap ? this.recline : damp(this.reclineW || 0, this.recline, 2.6, dt); this.headW = this.snap ? (this.head ? 1 : 0) : damp(this.headW || 0, this.head ? 1 : 0, 2.6, dt); if (this.head) this.headAt = this.head; if (this.snap) { this.held = this.feet && !this.feet.off ? this.feet : null; this.feetW = this.held ? 1 : 0; this.poseW = { ...this.pose }; } this.snap = false;
    if (Math.abs(this.reclineW) > 0.001 || this.slide || this.slideW > 0.002) { // in a seat with a leaning back: hips and spine tip back, the feet stay
      p.fk(Q, P); const f = 'LR'.split('').map((s) => ({ s, x: p.X[p.ix[s + ' Foot']].clone(), q: p.W[p.ix[s + ' Foot']].clone() })); this.slideW = damp(this.slideW, this.slide, 3.2, dt); P[2] += this.slideW; P[1] -= 0.012 * kd; R('Pelvis', 1, 0, 0, -this.reclineW * (1 - clamp(this.slideW / 0.22, 0, 1))); for (const s of f) p.legIK(Q, P, s.s, s.x, s.q); }
    if (kb > 0.01) { R('Neck', 1, 0, 0, -0.10 * kb); R('Head', 1, 0, 0, 0.03 * kb); } if (kd > 0.01) { R('Spine', 1, 0, 0, 0.05 * kd); R('Spine2', 1, 0, 0, 0.05 * kd); R('Neck', 1, 0, 0, 0.13 * kd); }
    for (const s of 'LR') { const h = this.hands[s], c = (h.cl = damp(h.cl || 0, h.short ? clamp(h.short * 5, 0, 1) * (1 - 0.7 * k) : 0, h.short ? 6 : 1.6, dt)); if (c > 0.01 && h.dir) { const sg = s === 'L' ? 1 : -1; R(s + ' Clavicle', 0, 1, 0, -sg * 0.38 * c * Math.max(0, h.dir.z)); R(s + ' Clavicle', 0, 0, 1, sg * 0.30 * c * clamp(h.dir.y + 0.1, -0.6, 1)); } } // the shoulder goes along
    const cl = 0.13 * none - 0.10 * kd; R('L Clavicle', 0, 0, 1, cl); R('R Clavicle', 0, 0, 1, -cl);
    if (sh > 0.01) { R('Spine1', 1, 0, 0, n(47, 1) * 0.004 * sh); R('Neck', 0, 0, 1, n(39, 2) * 0.010 * sh); R('Head', 1, 0, 0, n(58, 5) * 0.010 * sh); R('Head', 0, 1, 0, n(33, 7) * 0.008 * sh); }
    // a jolt throws the loose parts forward and lets them swing back
    const jolt = clamp(-S.back.x, 0, 1.5); if (jolt > 0.02) { R('Neck', 1, 0, 0, 0.30 * jolt); R('Spine1', 1, 0, 0, 0.10 * jolt); }
    // leaning to help an arm that is too short
    { const L = this.leanV, want = v1.set(0, 0, 0); for (const s of 'LR') { const h = this.hands[s]; if (h.short) { v2.copy(h.dir); want.x += v2.x * h.short; want.z += v2.z * h.short; want.y += (s === 'L' ? 1 : -1) * h.short * clamp(v2.z * 1.2 - Math.abs(v2.x) * 0.8, 0.45, 1); } } this.bentW = damp(this.bentW || 0, (this.bent || 0) * (1 - k), this.bent ? 3.8 : 2.2, dt); const kk = 1 - Math.exp(-9 * dt), m = (this.air && this.air.free ? 0.62 : this.leanMax) * (1 - 0.8 * k); L.x += clamp(want.x * 9, -m, m) * kk * 0.5; L.z += clamp(want.z * 9, -m, m) * kk * 0.5; L.y += clamp(want.y * 7, -m, m) * kk * 0.5; const e = Math.exp(-0.9 * dt * (want.lengthSq() < 1e-6 ? 3.5 : 1)); L.multiplyScalar(e); L.x = clamp(L.x, -m, m); L.z = clamp(L.z, -0.15, m); L.y = clamp(L.y, -m, m); L.clampLength(0, 1.25 * m); if (this.bentW > 0.004) { for (const [nm, w] of [['Spine', 0.45], ['Spine1', 0.3], ['Spine2', 0.2]]) R(nm, 1, 0, 0, this.bentW * w); R('Neck', 1, 0, 0, -this.bentW * 0.45); }
      if (Math.abs(L.x) + Math.abs(L.y) + Math.abs(L.z) > 0.003) { for (const [nm, w] of [['Spine', 0.45], ['Spine1', 0.35], ['Spine2', 0.2]]) { R(nm, 1, 0, 0, L.z * w); R(nm, 0, 0, 1, -L.x * w); R(nm, 0, 1, 0, -L.y * w * 0.8); } R('Neck', 1, 0, 0, -L.z * 0.6); } }
    if (this.headW > 0.004) { // the head against its cushion: never inside it, and under load pressed to it. head: how far the front of the cushion lies behind the hips
      const sc = p.def.scale || 1, hd = p.ix.Head, i0 = p.ix.Spine; for (let n2 = 0; n2 < 2; n2++) { p.fk(Q, P); v1.set(0.088, 0.012, 0).applyQuaternion(p.W[hd]).add(p.X[hd]); const pen = P[2] - this.slideW - this.headAt / sc + 0.112 - v1.z, w = (pen > 0 ? 1 : clamp((kb - 0.12) * 1.6, 0, 1)) * this.headW; if (Math.abs(pen * w) < 0.001) break; const a = clamp(pen * w / Math.max(0.3, v1.y - p.X[i0].y), -0.3, 0.45); R('Spine', 1, 0, 0, a * 0.55); R('Spine2', 1, 0, 0, a * 0.35); R('Neck', 1, 0, 0, a * 0.35); R('Head', 1, 0, 0, -a * 0.8); } }
    if (none > 0.3 && this.air?.free) { const k = (none - 0.3) / 0.7, held = this.feet && !this.feet.off ? this.feet : {}; for (const s of 'LR') if (!held[s]) { const g = s === 'L' ? 0 : 2.3; R(s + ' Thigh', 1, 0, 0, k * 0.11 * n(0.47, g)); R(s + ' Thigh', 0, 0, 1, k * 0.05 * n(0.39, g + 1)); R(s + ' Calf', 1, 0, 0, k * 0.16 * n(0.47, g - 0.9)); R(s + ' Foot', 1, 0, 0, k * 0.10 * n(0.53, g + 2)); } R('Spine', 0, 1, 0, k * 0.045 * n(0.33, 4)); R('Spine1', 0, 0, 1, k * 0.03 * n(0.41, 1)); for (const s of 'LR') if (this.hands[s].w1 === 0) { const g = s === 'L' ? 1 : 3.7; R(s + ' UpperArm', 1, 0, 0, k * 0.09 * n(0.44, g)); R(s + ' Forearm', 1, 0, 0, k * 0.12 * n(0.44, g - 0.8)); R(s + ' Hand', 1, 0, 0, k * 0.12 * n(0.51, g + 1)); } } // what is not held on to swings a little by itself
    if (this.air) this.place(P);
    p.blob.visible = p.o.shadow !== false && !(this.air && this.air.free); p.inner.updateWorldMatrix(true, false);
    { const on = this.feet && !this.feet.off; if (on) this.held = this.feet; this.feetW = clamp(this.feetW + (on ? 0.75 : -1.1) * dt, 0, 1); if (!on && this.feetW <= 0) this.held = null; if (this.held) p.fk(Q, P); if (this.held) for (const s of 'LR') { const x = this.held[s]; if (!x) continue; const i = p.ix[s + ' Foot'], to = p.inner.worldToLocal(v1.copy(x)).clone(), cur = p.X[i].clone().lerp(to, mj(this.feetW)), q = p.W[i].clone(); p.legIK(Q, P, s, cur, q); p.fk(Q, P); } }
    void g;
  }
  arms(Q, P, dt) { this.hand_(Q, P, Math.min(dt, 0.25), 'L'); this.hand_(Q, P, Math.min(dt, 0.25), 'R'); }
  armW(i) { this.armSet ||= new Set(['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map((n) => this.p.ix[s + ' ' + n]))); return this.armSet.has(i) ? 0.3 : 1; }
  place(P) { // the hips go exactly where they are wanted; feet, chest and head follow from the pose
    const p = this.p, A = this.air, sc = p.def.scale || 1, r = p.root; r.quaternion.copy(A.q); p.yaw = r.rotation.y; p.wantYaw = null; v1.set(P[0], P[1], P[2]).multiplyScalar(sc).applyQuaternion(p.inner.quaternion).add(p.inner.position); if (!A.free) p.inner.position.set(0, 0, 0), p.inner.rotation.set(0, Math.PI, 0), v1.set(-P[0] * sc, P[1] * sc, -(P[2] - this.slideW) * sc); else v1.sub(p.inner.position.clone().multiplyScalar(A.drift ?? 0.5)); r.position.copy(A.pos).sub(v1.applyQuaternion(r.quaternion)); if (!A.free) { r.position.x -= this.leanV.x * 0.075; r.position.z -= this.leanV.z * 0.05; } } // in the seat the hips go a little way too

  // ------------------------------------------------------------- the face
  face(t, dt, T) {
    const kb = this.kb || 0, kd = this.kd || 0, k = clamp(Math.max(kb, kd), 0, 1.1), n = (f, p) => Math.sin(T * f + p); if (k > 0.01) {
      for (const m of ['MouthSmileLeft', 'MouthSmileRight']) t[m] = (t[m] || 0) * (1 - 0.85 * Math.min(1, k)); const add = (m, x) => { t[m] = (t[m] || 0) + x; };
      add('EyeSquintLeft', 0.72 * k); add('EyeSquintRight', 0.78 * k); add('CheekSquintLeft', 0.34 * kb); add('CheekSquintRight', 0.34 * kb); add('BrowDownLeft', 0.62 * k); add('BrowDownRight', 0.56 * k); add('BrowInnerUp', 0.10 * k); add('MouthFrownLeft', 0.30 * kb + 0.34 * kd); add('MouthFrownRight', 0.32 * kb + 0.34 * kd); add('JawOpen', 0.09 * kd + 0.08 * this.puff); add('v_PP', 0.42 * kb * (1 - 0.8 * Math.min(1, this.puff))); add('MouthPressLeft', 0.55 * kb); add('MouthPressRight', 0.52 * kb); add('v_U', 0.22 * this.puff);
      for (const m in t) if (m[1] === '_' && m !== 'v_E' && m !== 'v_U') t[m] *= 1 - 0.35 * Math.min(1, k);
    } void n;
  }
  lids(set, bl) { set.EyeBlinkLeft = Math.max(set.EyeBlinkLeft, 0.25); set.EyeBlinkRight = Math.max(set.EyeBlinkRight, 0.235); set.EyeLookUpLeft *= 0.4; set.EyeLookUpRight *= 0.4; // at ease, the lid lies on the iris
    if ((this.sleepy || 0) + (this.sleepW || 0) > 0.002) { this.sleepW = damp(this.sleepW || 0, this.sleepy || 0, this.sleepy ? 1.2 : 5, 1 / 60); set.EyeBlinkLeft = Math.max(set.EyeBlinkLeft, this.sleepW); set.EyeBlinkRight = Math.max(set.EyeBlinkRight, this.sleepW); set.EyeLookDownLeft *= 1 - this.sleepW; set.EyeLookDownRight *= 1 - this.sleepW; }
    const k = clamp(Math.max(0.92 * (this.kb || 0), this.kd || 0), 0, 1.1); if (k > 0.01) { set.EyeBlinkLeft = Math.max(set.EyeBlinkLeft, bl, 0.17 + 0.05 * k); set.EyeBlinkRight = Math.max(set.EyeBlinkRight, bl, 0.165 + 0.07 * k); set.EyeLookDownLeft *= 1 - 0.7 * Math.min(1, k); set.EyeLookDownRight *= 1 - 0.7 * Math.min(1, k); } /* narrowed by the muscles round them, not dropped: a dropped lid is a tired one */ }
  settle() { // skin and fat slide over the bone: towards the ears when lying on the back, down the jaw when sitting up; a little up and full when nothing weighs
    const kb = clamp(((this.sp.back.x) - 0.15) / 3, -0.4, 1.2), kd = clamp((this.sp.down.x - 1) / 2.2, -0.4, 1.1), z = this.none || 0, T = this.p.t, j = (this.shake * 0.35 + 0.12 * Math.max(kb, 0) * Math.min(1, this.shake * 3)), q = (p) => (Math.sin(T * 71 + p) * 0.6 + Math.sin(T * 97 + p * 3) * 0.4) * j;
    if (this.hair || this.hairOff) { const H = this.hs, dt = clamp(T - (this.ht ?? T), 0, 0.1); this.ht = T; const side = spring(H.x, 0.06 * this.sp.side.x + 0.025 * z * Math.sin(T * 0.7), 7, 0.18, dt), up = spring(H.y, 0.09 * z - 0.014 * Math.max(kd, 0) + 0.015 * z * Math.sin(T * 0.9 + 1), 7, 0.18, dt) + 0.02 * q(6), front = spring(H.z, -0.06 * Math.max(kb, 0) + 0.02 * z * Math.sin(T * 0.6 + 2), 8, 0.2, dt);
      if (this.hair) { const A = this.hairAx; v1.set(0, 0, 0).addScaledVector(A[0], side).addScaledVector(A[1], up).addScaledVector(A[2], front).multiplyScalar(this.hairK || 1); this.hair.set(v1.x, v1.y, v1.z, 0); }
      if (this.hairOff) { const A = this.hairTo; this.hairOff.set(0, 0, 0).addScaledVector(A[0], side * 0.7).addScaledVector(A[1], up * 0.25).addScaledVector(A[2], front * 0.7); } }
    // lying in the thrust, everything soft runs back past the ears: the face gets broad and flat, the corners of the mouth are drawn out, the lower lids pulled down and to the side. It is skin, so it gives easily at first and then hardly any more
    const B = kb > 0 ? 1.55 * kb / (1 + 0.45 * kb) : kb, W = (x) => x * 1.6;
    for (const s of this.soft) { let u = 0, f = 0, o = 0; const nm = s.n;
      if (/Cheek/.test(nm)) { u = W(-0.0004 * B) - 0.0068 * kd + 0.0022 * z + 0.0009 * q(1); f = W(-0.0062 * B) + 0.0012 * z + 0.0011 * q(2); o = W(0.0060 * B) + 0.0014 * z; }
      else if (/Masseter/.test(nm)) { u = -0.0050 * kd + 0.0010 * z + 0.0008 * q(3); f = W(-0.0064 * B) + 0.0008 * q(4); o = W(0.0062 * B) + 0.0010 * z; }
      else if (/MouthCorner/.test(nm)) { u = W(-0.0014 * B) - 0.0050 * kd; f = W(-0.0060 * B) + 0.0007 * q(5); o = W(0.0072 * B); }
      else if (/Caninus/.test(nm)) { u = W(0.0003 * B) - 0.0036 * kd + 0.0010 * z; f = W(-0.0044 * B); o = W(0.0042 * B); }
      else if (/MouthBottom/.test(nm)) { u = W(0.0001 * B) - 0.0036 * kd; f = W(-0.0040 * B); o = W(0.0046 * B); }
      else if (/OuterEyebrow/.test(nm)) { u = W(-0.0006 * B) - 0.0024 * kd; f = W(-0.0024 * B); o = W(0.0034 * B); }
      else if (/pperlip|UpperLip/.test(nm)) { u = W(-0.0004 * B) - 0.0016 * kd; f = W(-0.0024 * B); o = W(0.0018 * B); }
      else if (/BottomLip/.test(nm)) { u = W(0.0006 * B) - 0.0022 * kd; f = W(-0.0022 * B); }
      else if (/MNose/.test(nm)) { u = -0.0008 * kd; f = W(-0.0012 * B); }
      else if (/MJaw/.test(nm)) { u = -0.0022 * kd; f = W(-0.0026 * B); }
      else if (/BlinkBottom/.test(nm)) { u = W(0.0002 * B) - 0.0016 * kd; f = W(-0.0009 * B); o = W(0.0014 * B); }
      v1.set(u, f, o * (s.side || 0)); if (s.jaw) v1.applyQuaternion(s.jaw); s.b.position.copy(s.p0).add(v1); }
  }
}
export default Acting;
