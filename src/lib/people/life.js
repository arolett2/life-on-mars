// What people do while nothing happens: they look at you and away again, at each other, at the floor; something passes over the face; the weight moves over; a hand sees to a sleeve.
import * as THREE from 'three';
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), sstep = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, pick = (a) => a[Math.floor(Math.random() * a.length)], V = new THREE.Vector3(), U = new THREE.Vector3(), q = new THREE.Quaternion(), wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// small things in the face: which muscles, how long
const FACE = {
  brow: [{ BrowInnerUp: 0.42, BrowOuterUpLeft: 0.42, BrowOuterUpRight: 0.30 }, 0.5], brow1: [{ BrowOuterUpRight: 0.45, BrowInnerUp: 0.12 }, 0.4], frown: [{ BrowDownLeft: 0.42, BrowDownRight: 0.36, EyeSquintLeft: 0.28, EyeSquintRight: 0.28 }, 1.2],
  press: [{ MouthPressLeft: 0.75, MouthPressRight: 0.62, v_PP: 0.20 }, 0.7], cornerL: [{ MouthSmileLeft: 0.42, CheekSquintLeft: 0.30 }, 0.5], cornerR: [{ MouthSmileRight: 0.38, CheekSquintRight: 0.28 }, 0.5], purse: [{ v_U: 0.34, BrowDownLeft: 0.12 }, 0.6],
  swallow: [{ v_PP: 0.50, JawOpen: 0.05, MouthPressLeft: 0.3, MouthPressRight: 0.3 }, 0.16], part: [{ JawOpen: 0.11, v_E: 0.16 }, 0.7], down: [{ MouthFrownLeft: 0.36, MouthFrownRight: 0.30, BrowInnerUp: 0.15 }, 0.8], squint: [{ EyeSquintLeft: 0.42, EyeSquintRight: 0.38, CheekSquintLeft: 0.16, CheekSquintRight: 0.14 }, 1.0],
  smile: [{ MouthSmileLeft: 0.42, MouthSmileRight: 0.36, CheekSquintLeft: 0.32, CheekSquintRight: 0.30, EyeSquintLeft: 0.20, EyeSquintRight: 0.18 }, 1.5],
}, OFTEN = ['brow', 'brow1', 'frown', 'press', 'press', 'cornerL', 'cornerR', 'purse', 'swallow', 'swallow', 'part', 'part', 'down', 'squint'];
export class Life {
  constructor(p) { this.p = p; this.t = 0; this.you = true; this.left = null; this.y = this.pt = 0; this.at = null; this.ev = []; this.next = rnd(0.5, 2.5); this.met = 0; this.busy = 0; this.f = null; this.fw = 0; this.fn = rnd(3, 12); this.sv = 0; this.sd = 0; this.st = rnd(-1, 1); this.sn = rnd(1, 5); }
  // where the head goes when nobody has claimed it. can: you are close enough to be looked at. -> null: at you; or [yaw, pitch] in the body's own axes, once round for every other place
  regard(dt, can, others) {
    const p = this.p; if (p.sp.on) this.busy = 9; this.busy -= dt; if (this.busy > 0) { this.you = true; this.left = rnd(1, 2); return can ? null : false; } // who talks with you stays with you
    if (!can) { if (this.you) { this.you = false; this.left = 0; } } else if (this.left === null || (!this.was && this.met <= 0)) { this.you = true; this.left = rnd(1.6, 2.8); this.met = 25; this.say(rnd() < 0.6 ? 'smile' : 'brow'); } this.met -= can ? 0 : dt; this.was = can;
    this.left = (this.left ?? 0) - dt; if (this.left < 0) {
      this.you = can && !this.you && rnd() < 0.62; if (this.you) { this.left = rnd(1.5, 3.4); if (rnd() < 0.35) this.say(pick(['brow', 'cornerL', 'smile'])); }
      else { this.at = null; this.left = rnd(3, 7.5); const r = rnd(); if (r < 0.45 && others) { let b = null, bd = 9; const f = p.yaw; for (const o of others) { if (o === p || !o.root.visible || o.root.parent !== p.root.parent) continue; const dx = o.root.position.x - p.root.position.x, dz = o.root.position.z - p.root.position.z, d = Math.hypot(dx, dz) * rnd(0.6, 1.4); if (d > 0.5 && d < bd && Math.abs(wrapA(Math.atan2(-dx, -dz) - f)) < 1.25) { bd = d; b = o; } } this.at = b; }
        const pose = p.pose; if (!this.at) { if (pose === 'paper' || pose === 'polish') { this.y = rnd(0, 0.25); this.pt = rnd(-0.75, -0.5); } else if (r < 0.62) { this.y = rnd(-0.5, 0.5); this.pt = rnd(-0.62, -0.35); } /* down, at nothing */ else { this.y = (rnd() < 0.5 ? -1 : 1) * rnd(0.25, 1.05); this.pt = rnd(-0.16, 0.06); } }
        if (rnd() < 0.3) p.blink.t = 0; } }
    if (this.you) return null; if (this.at) { this.at.headPos(V); p.inner.worldToLocal(V); V.sub(U.copy(p.X[p.ix.Head]).setY(p.X[p.ix.Head].y + 0.09)); return [Math.atan2(V.x, V.z), Math.atan2(V.y, Math.hypot(V.x, V.z))]; } return [this.y, this.pt];
  }
  say(k) { if (this.ev.length < 3) this.ev.push({ k, t: 0 }); }
  face(t, dt) {
    this.next -= dt; if (this.next < 0) { this.next = rnd(1.1, 3.8); this.say(pick(OFTEN)); } const k = 1 - this.p.sp.w * 0.8;
    for (const e of this.ev) { e.t += dt; const [m, hold] = FACE[e.k], a = sstep(e.t / 0.22) * (1 - sstep((e.t - 0.22 - hold) / 0.5)) * k; for (const n in m) t[n] = (t[n] || 0) + m[n] * a; e.end = e.t > hold + 0.75; } this.ev = this.ev.filter((e) => !e.end);
  }
  // seated: leaning over to the other side, sitting up, sinking down again
  seat(Q, P, dt) { const p = this.p; this.sn -= dt; if (this.sn < 0) { this.sn = rnd(4, 9); this.st = Math.abs(this.sv) < 0.35 ? (rnd() < 0.5 ? -1 : 1) * rnd(0.6, 1) : rnd(-1, 1); this.lt = rnd(-1, 1); } const h = Math.min(dt, 0.05); this.sd += ((this.st - this.sv) * 5 - this.sd * 4.2) * h; this.sv += this.sd * h; this.lv = (this.lv || 0) + ((this.lt || 0) - (this.lv || 0)) * (1 - Math.exp(-1.6 * h));
    P[0] += 0.010 * this.sv; p.rot(Q, P, 'Pelvis', 0, 0, 1, 0.032 * this.sv); p.rot(Q, P, 'Spine', 1, 0, 0, 0.050 * this.lv); p.rot(Q, P, 'Spine1', 0, 0, 1, -0.068 * this.sv); p.rot(Q, P, 'Spine2', 0, 1, 0, 0.07 * this.sv); }
  // a hand that sees to something and goes back to where it was
  hands(Q, P, dt, T, sit) {
    const p = this.p, free = !p.sp.on && !p.walking && p.pose !== 'polish' && !(sit && p.clip.name.startsWith('sit_table')) && !/^(documents|clipboard|work|work_table|wave|think|sit_think|drink|crouch|crouch_work)$/.test(p.family || ''); this.fn -= dt;
    if (!this.f && this.fn < 0) { this.fn = rnd(7, 17); if (!free) return; const both = !p.dk && p.pose !== 'paper' && p.pose !== 'counter' && p.pose !== 'wall'; const kinds = sit ? ['chin', 'thigh'] : both ? ['chin', 'cuff', 'hem', 'hem'] : ['chin']; this.f = { k: pick(kinds), s: p.dk ? 'L' : p.pose === 'paper' || p.pose === 'wall' || rnd() < 0.6 ? 'R' : 'L', t: 0, d: rnd(1.6, 3.4) }; }
    const f = this.f; if (!f) return; f.t += dt; const out = f.t > 0.8 + f.d || !free; this.fw = Math.max(0, Math.min(1, this.fw + (out ? -dt / 0.85 : dt / 0.8))); if (out && this.fw <= 0) { this.f = null; return; } const w = sstep(this.fw), arc = 0.10 * Math.sin(Math.PI * w) / Math.max(w, 0.25), g = f.s === 'L' ? 1 : -1, n = Math.sin(T * 5.2) * sstep((f.t - 0.9) / 0.3); p.fk(Q, P); const hy = p.X[p.ix.Pelvis].y, bx = p.X[p.ix.Pelvis].x;
    if (f.k === 'chin') { const H = p.handRest[f.s], ih = p.ix.Head; q.copy(p.W[ih]).multiply(p.restW[ih].clone().invert()); const m = V.set(0.004 * g, -0.012 + 0.004 * n, 0.100).applyQuaternion(q).add(p.X[ih]); const palm = H.grip.dot(H.f); p.hand(Q, P, f.s, [m.x, m.y - 0.01 * (1 - w), m.z + arc], [-0.42 * g, 0.86, -0.12], [0.84 * g, 0.42, 0.06], [0.55 * g, -0.85, 0.12], w, 0.62, 0.14, H.f.clone().multiplyScalar(palm * 1.36).addScaledVector(H.n, 0.050)); }
    else if (f.k === 'hem') { const pull = 0.022 * sstep((f.t - 0.8) / 0.35) * (1 - sstep((f.t - 1.5) / 0.3)); for (const s of 'LR') { const k = s === 'L' ? 1 : -1; p.hand(Q, P, s, [bx + 0.165 * k, hy + 0.005 - pull, 0.125 + arc * 0.4], [-0.18 * k, -0.93, 0.18], [-0.35 * k, 0.12, 0.90], [0.85 * k, 0.05, -0.55], w, 0.95, 0.04); } }
    else if (f.k === 'cuff') { const o = f.s === 'L' ? 'R' : 'L', k = -g, y = hy + 0.17; p.hand(Q, P, o, [bx + 0.055 * k, y, 0.255 + arc * 0.5], [-0.80 * k, 0.10, 0.45], [-0.12 * k, 0.95, -0.10], [0.80 * k, -0.62, -0.10], w, 0.5, 0.06); p.fk(Q, P); const h = p.X[p.ix[o + ' Hand']], e = p.X[p.ix[o + ' Forearm']]; const u = V.copy(e).sub(h).normalize(); const at = [h.x + u.x * (0.035 + 0.012 * n), h.y + u.y * 0.035 + 0.006, h.z + u.z * 0.035 + 0.022 + arc * 0.3]; p.hand(Q, P, f.s, at, [-0.72 * g, -0.30, 0.42], [-0.25 * g, 0.92, 0.25], [0.80 * g, -0.60, -0.05], w, 0.80, 0.05); }
    else if (f.k === 'thigh') { for (const s of 'LR') { const k = s === 'L' ? 1 : -1, H = p.X[p.ix[s + ' Thigh']], K = p.X[p.ix[s + ' Calf']], d = V.copy(K).sub(H).normalize().clone(), l = 0.27 + 0.055 * Math.sin((f.t - 0.8) * 2.6); p.hand(Q, P, s, [H.x + d.x * l + 0.006 * k, H.y + d.y * l + 0.088 + arc * 0.3, H.z + d.z * l], [d.x - 0.15 * k, d.y - 0.08, d.z], [-0.92 * k, 0.12, 0.05], [0.80 * k, -0.35, -0.55], w, 0.34, 0.10); } }
  }
}
