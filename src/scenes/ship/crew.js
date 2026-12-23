// Marguerite aboard. One person for the whole flight: she works in her seat, feels the load, unstraps when the engines are off, pulls herself aft hand over hand and has days of her own.
// createCrew() runs while the ship loads (it takes a few of her switches out of the big meshes); bind() gives it the running game; at() says where a chapter begins; update() runs every frame.
// She is put somewhere only while the picture is dark (at() is called by the chapters behind a fade). Everything else is movement one can watch.
import * as THREE from 'three';
import { Acting } from '../../lib/people_acting.js';
import { F, frame, toggle } from './parts.js';
import { createHarness } from './harness.js';
import { createDays } from './crew_days.js';
import * as T from '../../lib/story/aboard.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, Q = () => new THREE.Quaternion(), XA = V(1, 0, 0), DEG = Math.PI / 180, G0 = 9.81;
const AHEAD = V(0.52, 1.22, -3), mj = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
export const SEAT = V(0.62, 0.575, -0.615), ARM = { L: [0.318, 0.692, -0.865], R: [0.922, 0.692, -0.865] }, CUSHION = 0.118;
// upright: yaw as the player counts it, then tipped forward by `pitch`, then rolled
export const facing = (yaw, pitch = 0, roll = 0) => Q().setFromEuler(new THREE.Euler(-pitch, yaw, roll, 'YXZ'));

export function createCrew({ ctx, S, set, scene, ops, things }) {
  const { player, engine, audio, story } = ctx, C = ops.carver;
  // her own console, on the right of her seat: two switches that move
  const side = F.rot(frame([1.53, 0.72, 0.78], [1, 0, 0], [0, 1, 0]), F.Y, -12), sw = [[0, 0], [1, 2]].map(([i, j], k) => { const x = -0.125 + i * 0.05, y = 0.425 - j * 0.055, g = toggle(C, side, x, y, 'crew_sw' + k); return { g, q0: g.quaternion.clone(), pos: V(x, y, 0.022).applyMatrix4(side), up: true, a: 0, to: 0 }; });
  const GAUGE = V(-0.09, 0.155, 0.012).applyMatrix4(side); // the mask pressure: near enough to tap from where she sits
  const harness = createHarness({ C, scene, S });
  let K = null, p = null, act = null, busy = null, clock = 0, tk = 0, waits = [], seated = true, where = 'none', probe = null, spawnN = 0, beat = '', gazeT = 0, gaze = null, flight = null, env = 1, jobT = 0, off = V(), lastDone = 0, seatPos = SEAT.clone();
  const air = { pos: SEAT.clone(), q: Q(), free: false, drift: 0.35 }, mats = new Set();

  // ------------------------------------------------------------- her own small scripts, on the game clock. A new one ends the old one
  const STOP = Symbol('stop'), mute = (x) => { x.catch(() => {}); return x; };
  const wait = (s) => { const t = tk, at = clock + s; return mute(new Promise((res, rej) => waits.push({ t, at, res, rej }))); }, until = (fn, max = 1e9) => { const t = tk, at = clock + max; return mute(new Promise((res, rej) => waits.push({ t, fn, at, res, rej }))); };
  const run = (name, f) => { tk++; for (const w of waits) w.rej(STOP); waits = []; busy = name; const mine = tk; Promise.resolve().then(f).then(() => { if (tk === mine) busy = null; }, (e) => { if (e !== STOP) console.error('crew ' + name, e); if (tk === mine) busy = null; }); };
  const say = (t, sec) => K.say(t, sec || clamp(1.5 + t.length / 15, 2.4, 6.5), 'Marguerite'), sfx = (id, o) => { try { return audio.play?.(id, o); } catch { return null; } };
  const speak = (t, sec) => { say(t, sec); p?.talk(t); const s = sec || clamp(0.9 + t.length / 17, 1.6, 5.5); quietAt = clock + s; }; let quietAt = 0;
  const eye = () => V().setFromMatrixPosition(engine.camera.matrixWorld);
  const look = (t, sec = 3) => { gaze = t; gazeT = sec; if (p) p.lookAt(t === 'you' ? null : t || false); };

  // ------------------------------------------------------------- hands in the seat
  const rest = (s, sec = 0.8) => act.reach(s, { pos: ARM[s], f: [s === 'L' ? 0.05 : -0.05, -0.10, -1], t: [s === 'L' ? 1 : -1, 0, 0], pole: [s === 'L' ? 0.22 : -0.22, -0.92, 0.35], kind: 'palm', curl: 'hold' }, sec, { lift: 0.03 }), drift = (s, sec = 2.2) => act.reach(s, { bone: 'Spine2', pos: [s === 'L' ? 0.215 : -0.215, s === 'L' ? -0.10 : -0.14, s === 'L' ? 0.36 : 0.33], f: [s === 'L' ? -0.25 : 0.25, 0.22, 0.95], t: [s === 'L' ? -0.35 : 0.35, 0.9, 0], pole: [s === 'L' ? 0.2 : -0.2, -0.92, 0.35], kind: 'palm', curl: 'rest', sway: true }, sec, { lift: 0 }), idle = (s, sec) => (S.acc.length() < 0.8 ? drift(s) : rest(s, sec));
  const lap = (s, sec = 1.0) => act.reach(s, { bone: s + ' Thigh', pos: [s === 'L' ? -0.02 : 0.02, -0.24, 0.085], f: [s === 'L' ? -0.35 : 0.35, -0.94, 0.05], t: [s === 'L' ? -0.9 : 0.9, -0.3, 0], pole: [s === 'L' ? 0.8 : -0.8, -0.4, -0.4], kind: 'palm', curl: 'rest' }, sec, { lift: 0.04 });
  const touch = (s, pos, n, sec = 0.7, o = {}) => { const f = V(...(pos.toArray ? pos.toArray() : pos)).sub(shoulder(s)).normalize().addScaledVector(n, -0.9).normalize(); return act.reach(s, { pos, f: f.toArray(), t: [s === 'L' ? 0.75 : -0.75, 0.66, 0], pole: [s === 'L' ? 0.7 : -0.7, -0.7, -0.2], kind: 'tip', ...o }, sec, { lift: 0.06 }); };
  const shoulder = (s) => { const i = p.ix[s + ' UpperArm'], b = p.bones[i]; return b.getWorldPosition(V()); };
  const flip = (k) => { const w = sw[k]; w.up = !w.up; w.to = w.up ? 0 : -44; sfx('switch_' + (1 + (k % 3)), { vol: 0.45, pos: w.pos }); };
  const UPN = V(-0.2, 0.97, 0).normalize(), PANELN = V(0, 0.388, 0.922), PEDN = V(0, 0.993, 0.121);

  // what she does while nothing is asked of her on the ground: small, true, and never the same twice running
  const JOBS = {
    async gauge() { look(GAUGE, 4); touch('R', GAUGE, UPN, 0.9); await wait(1.05); for (let i = 0; i < 2; i++) { act.press('R'); sfx('switch_8', { vol: 0.16, pos: GAUGE, rate: 1.5 }); await wait(0.34); } await wait(0.9); idle('R'); await wait(0.6); },
    async console() { const k = Math.random() < 0.5 ? 0 : 1; look(sw[k].pos, 4); touch('R', sw[k].pos, UPN, 1.0); await wait(1.25); act.press('R'); await wait(0.1); flip(k); await wait(0.7); look(V(1.5, 0.80, -0.88), 2); await wait(1.2); idle('R'); },
    async ped() { const at = V(0.095 + (Math.random() - 0.5) * 0.05, 0.675, -1.32); look(at, 4); touch('L', at, PEDN, 1.0); for (const d of [1.25, 0.45, 0.4]) { await wait(d); act.press('L'); sfx('switch_8', { vol: 0.3, pos: at }); } await wait(0.5); look(V(0.18, 0.92, -1.9), 2.2); await wait(1.0); idle('L'); },
    async read() { look(V(0.18, 0.92, -1.9), 3.4); await wait(3.4); look(V(0.62, 0.90, -1.88), 2.2); await wait(1.5); },
    async sky() { look(V(0.9, 1.9, -4), 4); await wait(3.5); },
    async side() { look(V(1.62, 1.36, -1.3), 3); await wait(2.6); },
    async you() { look('you', 3.2); p.expression('smile', 0.7); await wait(2.6); p.expression('neutral', 1); },
    async strap() { act.reach('R', { bone: 'Spine2', pos: [0.085, 0.10, 0.135], f: [0.55, 0.75, -0.25], t: [0.2, 0.3, 0.9], pole: [-0.9, -0.5, 0.1], kind: 'grip' }, 0.8); await wait(1.0); sfx('cloth', { vol: 0.3 }); await wait(0.5); idle('R'); await wait(0.8); },
  };
  let lastJob = ''; const pickJob = (L) => { let k; do k = L[Math.floor(Math.random() * L.length)]; while (k === lastJob && L.length > 1); lastJob = k; return k; };

  // the launch list, run by her: the hand is on the switch when it goes over. The ones on the player's side have a twin on hers
  let listed = null; function hands(dt) {
    const L = ops.list, x = ops.now(); if (!L.on || L.mode !== 'auto') { listed = null; return false; } if (!x || listed === x.id) return true; listed = x.id; const c = ops.ctl[x.id === 'voice' ? 'call' : x.id], five = { batt: -0.485, pump: -0.429, guid: -0.373, arm: -0.317, ign: -0.261 }[x.id]; void dt;
    if (x.id === 'belt') { run('list', async () => { for (const s of 'LR') act.reach(s, { bone: 'Pelvis', pole: [s === 'L' ? 0.25 : -0.25, -0.92, 0.35], pos: [s === 'L' ? 0.05 : -0.05, 0.11, 0.17], f: [s === 'L' ? -0.6 : 0.6, -0.5, 0.2], t: [0, 0.5, 1], kind: 'pinch' }, 0.4); await wait(1); }); return true; } if (x.id === 'poll') { run('list', async () => { rest('L'); rest('R'); look('you', 3); await wait(2); }); return true; }
    let at = five ? V(-five, 0.772, -1.852) : c?.pos ? c.pos.clone() : null; if (!at) return true; let s = at.x > 0.75 ? 'R' : 'L'; if (at.x < -0.2) { at.x *= -1; s = at.x > 0.75 ? 'R' : 'L'; } const n = Math.abs(at.x) > 1.3 ? UPN : x.id === 'lever' || x.id === 'prog' ? PEDN : PANELN, press = Math.max(0.12, x.wait);
    run('list', async () => { look(at, 2.5); act.slide = Math.abs(at.x) > 1.3 || n === PEDN ? 0.05 : 0.24; touch(s, at, n, Math.min(0.62, press + 0.05)); await wait(press); act.press(s); await wait(3); }); return true;
  }

  // ------------------------------------------------------------- what the flight asks of her. One state at a time; it is read off the ship, so a cut or a skipped minute cannot confuse her
  const BEATS = {
    prep: { jobs: ['console', 'gauge', 'ped', 'read', 'sky', 'side', 'you', 'strap', 'read'], gap: [1.2, 3.5], in() { rest('L'); rest('R'); } },
    count: { in() { act.slide = 0; run('count', async () => { await wait(0.4); for (const s of 'LR') act.reach(s, { bone: 'Pelvis', pole: [s === 'L' ? 0.25 : -0.25, -0.92, 0.35], pos: [s === 'L' ? 0.07 : -0.07, 0.10, 0.165], f: [s === 'L' ? -0.75 : 0.75, -0.3, 0.3], t: [0, 0.6, 0.8], kind: 'pinch' }, 0.7); look(V(0.62, 0.7, -0.95), 2); await wait(1.1); harness.tight(); sfx('seatbelt', { vol: 0.35, pos: SEAT }); await wait(0.6); look('you', 2.4); p.expression('smile', 0.5); await wait(1.6); look(V(0.35, 0.95, -1.9), 9); p.expression('neutral'); rest('R'); await wait(0.5); rest('L'); }); } },
    ignite: { in() { rest('L', 0.4); rest('R', 0.4); look(V(0.35, 1.35, -2.6), 30); p.expression('neutral'); } },
    climb: { in() { rest('L', 0.4); rest('R', 0.4); look(V(0.35, 1.3, -2.6), 7); }, jobs: ['ride'], gap: [5, 9] },
    maxq: { in() { run('maxq', async () => { rest('L', 0.3); rest('R', 0.3); look(V(0.3, 1.2, -2.6), 20); await wait(1); }); } },
    press: { in() { run('press', async () => { await wait(1.4); look(GAUGE, 4); const b = p.bones[p.ix['R Hand']].getWorldPosition(V()); act.reach('R', { pos: b.add(V(0.07, 0.10, -0.12)), f: [0.35, 0.1, -0.9], t: [-0.6, 0.75, 0], pole: [-0.35, -0.9, 0], kind: 'palm', curl: 'rest' }, 1.6, { lift: 0 }); await wait(2.0); /* an arm weighs as much as a child: it gets as far as this, and goes back */ rest('R', 1.0); look(V(0.18, 0.92, -1.9), 6); await wait(1.2); }); } },
    stage: { in() { rest('L', 0.35); rest('R', 0.35); look(V(0.35, 1.3, -2.6), 12); } },
    second: { in() { run('second', async () => { await wait(2.0); look('you', 2.4); await wait(2.4); look(V(0.18, 0.92, -1.9), 4); }); }, jobs: ['ride'], gap: [4, 7] },
    down: { in() { rest('L', 0.5); rest('R', 0.5); look(V(0.2, 1.25, -2.6), 9); }, jobs: ['ride'], gap: [5, 8] },
    landed: { in() { run('landed', async () => { await wait(1.8); p.expression('smile', 0.8); look('you', 3); await wait(3); p.expression('neutral'); for (const k of [0, 1]) { look(sw[k].pos, 3); touch('R', sw[k].pos, UPN, 0.9); await wait(1.15); act.press('R'); await wait(0.1); flip(k); await wait(0.4); } rest('R'); }); }, jobs: ['sky', 'read', 'you'], gap: [2, 5] },
    light: { in() { loosen(); }, jobs: ['sky', 'read', 'console', 'you'], gap: [2, 5] },
  };
  JOBS.ride = async () => { look(Math.random() < 0.4 ? V(1.5, 1.4, -2.2) : V(0.18, 0.92, -1.9), 4); await wait(3); };
  function beatNow() {
    if (S.phase === 'launch') return S.count ? (S.t > -3 ? 'ignite' : 'count') : 'prep'; if (S.phase === 'ascent') { const t = S.t; return S.stage === 1 ? (t < 29 ? 'climb' : t < 38.5 ? 'maxq' : t < 41.4 ? 'press' : 'stage') : t < 52 ? 'stage' : 'second'; }
    if (S.phase === 'coast' || S.phase === 'coast2') return 'light'; if (S.phase === 'home') return S.count ? 'ignite' : 'prep'; if (S.phase === 'marsUp') return 'climb'; if (S.phase === 'down') return 'landed'; if (S.phase === 'landing' || S.phase === 'reentry' || S.phase === 'entry') return S.g > 0.25 ? 'down' : 'prep'; return 'light';
  }
  // the engines stop: the arms come up by themselves, she breathes out, and only then does anything else happen
  function loosen() { run('loosen', async () => { drift('L', 2.4); drift('R', 2.9); look(V(0.4, 1.4, -2.6), 3); harness.slack(1); await wait(2.6); p.expression('smile', 1); look('you', 3.2); await wait(3.2); p.expression('smile', 0.4); look(V(1.3, 1.5, -2.4), 5); await wait(5); }); }

  // ------------------------------------------------------------- hanging in the air. A path for the hips; the body turns into it, and the hands take hold of what is really there
  // vertical bars of the cabin, the rims of the two hatches, and the backs of the seats: [x, y, z, axis, how the fingers go round]
  const HOLDS = [[-1.02, 1.12, 1.98, 'y'], [1.02, 1.12, 2.92, 'y'], [-1.02, 1.12, 2.92, 'y'], [1.02, 1.12, 5.28, 'y'], [-1.02, 1.12, 5.02, 'y'], [1.02, 1.12, 6.32, 'y'], [-0.46, 1.18, 0.02, 'r'], [0.46, 1.18, 0.02, 'r'], [-0.46, 1.18, 1.9, 'r'], [0.46, 1.18, 1.9, 'r'], [0.12, 2.135, 2.15, 'x'], [-0.12, 2.135, 4.45, 'x'], [0.12, 2.135, 5.6, 'x'], [0.62, 1.42, -0.40, 'x']].map(([x, y, z, a]) => ({ p: V(x, y, z), a }));
  const LANE = [V(0.10, 1.13, -0.42), V(0, 1.10, 0.0), V(0, 1.08, 0.95), V(0, 1.10, 1.9), V(0.02, 1.10, 2.6), V(0.08, 1.10, 3.5), V(0.12, 1.10, 4.5), V(0.10, 1.10, 5.5), V(0.05, 1.10, 6.2)];
  function plan(a, b) { // stations are beside the lane: out to it, along it, and in again
    const d = Math.sign(b.z - a.z) || 1, L = (d > 0 ? LANE : [...LANE].reverse()).filter((q) => (q.z - a.z) * d > 0.35 && (b.z - q.z) * d > 0.35), pts = [a.clone(), ...L.map((q) => q.clone()), b.clone()]; if (a.x > 0.3 && a.z < -0.3) pts.splice(1, 0, V(0.42, 1.12, -0.62)); if (b.x > 0.3 && b.z < -0.3) pts.splice(pts.length - 1, 0, V(0.42, 1.12, -0.62));
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  }
  async function go(to, o = {}) { // to: { pos, q, pose }
    const curve = plan(air.pos, to.pos), len = curve.getLength(), sec = Math.max(1.6, len / (o.speed || 0.52) + 1.1), q0 = air.q.clone(); act.feet && (act.feet.off = true); act.pose = {}; flight = { curve, len, sec, t: 0, to, q0, hold: { L: null, R: null }, vel: 0, wait: 0 }; const f = flight; await until(() => f.t >= 1 || flight !== f); await wait(0.05);
  }
  function fly(dt) {
    const f = flight, e = eye(), head = V(); if (!f) return; const ahead = f.curve.getPointAt(clamp(mj(f.t) + 0.55 / f.len, 0, 1)); // somebody in the hatch, or right in the way: she waits, holding on
    const me = air.pos, dP = e.clone().setY(e.y - 0.55).distanceTo(ahead), near = player.mode === 'float' && dP < 0.62 && e.clone().sub(me).dot(ahead.clone().sub(me)) > 0 && f.t < 0.9; f.wait = near ? Math.min(6, f.wait + dt) : Math.max(0, f.wait - dt); const slow = near && f.wait < 5.5 ? 0 : 1; f.k = (f.k ?? 1) + (slow - (f.k ?? 1)) * (1 - Math.exp(-4 * dt)); if (near && f.wait > 1.1 && !f.said) { f.said = true; look('you', 2); speak(T.after(S)); }
    f.t = Math.min(1, f.t + dt / f.sec * f.k); const s = mj(f.t) * 0.55 + (f.t * f.t * (3 - 2 * f.t)) * 0.45, pos = f.curve.getPointAt(s), tan = f.curve.getTangentAt(clamp(s + 0.02, 0, 1));
    const flat = Math.hypot(tan.x, tan.z), yaw = Math.atan2(-tan.x, -tan.z), in_ = clamp(s * f.len / 0.55, 0, 1), out = clamp((1 - s) * f.len / 0.75, 0, 1), k = Math.min(mj(in_), mj(out)); const hatch = Math.max(Math.exp(-(((pos.z + 0.0) / 0.55) ** 2)), Math.exp(-(((pos.z - 1.9) / 0.55) ** 2))), tip = (0.62 + 0.72 * hatch) * clamp(f.len / 1.6, 0.25, 1);
    const glide = facing(yaw, tip, Math.sin(clock * 0.7) * 0.05); void flat; const base = s < 0.5 ? f.q0 : f.to.q; air.q.slerp(base.clone().slerp(glide, k), 1 - Math.exp(-3.2 * dt)); air.pos.copy(pos); act.pose = { glide: k, ...(out < 0.9 ? Object.fromEntries(Object.entries(f.to.pose || {}).map(([n, w]) => [n, w * (1 - out)])) : {}) };
    if (s > 0.02 && gazeT <= 0) p.lookAt(f.curve.getPointAt(clamp(s + 1.5 / f.len, 0, 1)).add(V(0, 0.25, 0)).addScaledVector(tan, 0.8));
    // hand over hand
    const fw = V(tan.x, 0, tan.z).normalize(), lf = V(fw.z, 0, -fw.x); for (const sd of 'LR') { const sg = sd === 'L' ? 1 : -1, h = f.hold[sd]; if (h) { const a = h.p.clone().sub(pos).dot(fw); if (a < -0.05 || s > 0.985) { f.hold[sd] = null; drift(sd, 0.8); } continue; }
      if (s > 0.9 || (f['no' + sd] || 0) > clock) continue; let best = null, bd = 0.9; for (const o of HOLDS) { const r = o.p.clone().sub(pos), a = r.dot(fw), l = r.dot(lf) * sg; if (a < 0.30 || a > 1.0 || l < -0.12 || f.hold[sd === 'L' ? 'R' : 'L'] === o) continue; const d = o.p.distanceTo(shoulder(sd)); if (d < bd && d < 0.80) { bd = d; best = o; } }
      if (best) { f.hold[sd] = best; f['no' + sd] = clock + 1.2; const o2 = best.a === 'y' ? { f: [best.p.x * 0.5 + fw.x * 0.4, 0, fw.z * 0.8], t: [0, 1, 0], kind: 'grip' } : best.a === 'r' ? { f: [Math.sign(best.p.x), 0.05, fw.z * 0.25], t: [0, 1, 0.0], kind: 'palm', curl: 'hook' } : { f: [0, 0.75, fw.z * 0.66], t: [-sg * lf.x || 1, 0, 0], kind: 'grip' }; act.reach(sd, { pos: best.p, ...o2 }, 0.6, { lift: 0 }); if (Math.random() < 0.8) wait(0.55).then(() => sfx('cloth', { vol: 0.14, pos: best.p }), () => {}); } }
    void head; if (f.t >= 1) { air.q.slerp(f.to.q, 1); flight = null; } // the last degree
  }
  // out of the seat: the buckle, the belts float off, a push on the armrests, and aft
  async function unstrap() {
    look(V(0.62, 0.68, -0.90), 3.4); for (const s of 'LR') act.reach(s, { bone: 'Pelvis', pole: [s === 'L' ? 0.25 : -0.25, -0.92, 0.35], pos: [s === 'L' ? 0.045 : -0.045, 0.10, 0.17], f: [s === 'L' ? -0.7 : 0.7, -0.45, 0.25], t: [0, 0.6, 0.8], kind: 'pinch' }, 1.0); await wait(1.25); act.press('R'); sfx('seatbelt', { vol: 0.7, pos: SEAT }); harness.open(); await wait(0.5);
    act.reach('L', { bone: 'Spine2', pos: [0.20, 0.02, 0.26], f: [0.3, 0.5, 0.6], t: [0, 0.8, -0.4], kind: 'palm', curl: 'rest' }, 0.7); act.reach('R', { bone: 'Spine2', pos: [-0.20, 0.02, 0.26], f: [-0.3, 0.5, 0.6], t: [0, 0.8, -0.4], kind: 'palm', curl: 'rest' }, 0.8); await wait(0.9); rest('L', 0.7); rest('R', 0.7); look(V(0.2, 1.3, -0.5), 2); await wait(0.85);
    seated = false; act.head = 0; act.recline = 0; act.slide = 0; air.free = true; p.play('float', { fade: 1.7 }); sfx('cloth', { vol: 0.35, pos: SEAT }); const from = air.pos.clone(), t0 = clock; mute(until(() => { const k = mj((clock - t0) / 1.7); if (flight) return true; air.pos.set(from.x - 0.02 * k, from.y + 0.42 * k, from.z - 0.10 * k); return k >= 1; })); await wait(0.9); drift('L', 0.9); drift('R', 1.1); await wait(0.75);
  }

  const crew = {
    get person() { return p; }, get acting() { return act; }, get air() { return air; }, get seated() { return seated; }, get where() { return where; }, get busy() { return busy; }, get beat() { return beat; }, get days() { return days; }, get flying() { return !!flight; }, things, harness, HOLDS, SEAT, run, wait, until, say, speak, sfx, look, loose: drift, go, touch, shoulder, eye, facing, sw,
    set where(v) { where = v; }, set busy(v) { busy = v; },
    async bind(k) {
      K = k; days = createDays({ ctx, S, set, scene, ops, K, crew });
      try { p = await ctx.people?.spawnPerson?.(ctx, 'marguerite', { pos: [0.62, 0, -0.62], yaw: 0, anim: 'sit', seat: 0.47, parent: scene, probe: probeOf('f') }); } catch (e) { console.warn('marguerite: ' + e.message); } if (!p?.root) { p = null; return; } probe = 'f';
      for (const z of ['n', 'w', 'f']) { p.setProbe(probeOf(z)); p.meshes.forEach((m) => { mats.add(m.material); m.material.userData.env0 ??= m.material.envMapIntensity; }); } p.root.visible = false; act = new Acting(p); act.air = air; harness.bind(p, act, probeOf('f')); days.bind(p, act); if (want) { const w = want; want = null; crew.at(...w); }
    },
    // a chapter begins: where she is, with the picture still dark
    at(place, day = 0) {
      if (!p) { want = [place, day]; return; } tk++; for (const w of waits) w.rej(STOP); waits = []; busy = null; flight = null; beat = ''; listed = null; where = place; act.feet = null; act.pose = {}; act.poseW = {}; p.root.visible = true; for (const s of 'LR') Object.assign(act.hands[s], { w: 0, w0: 0, w1: 0, k: 1, a: null, b: null, cur: null, short: 0 }); act.leanV.set(0, 0, 0); act.slide = act.slideW = 0; off.set(0, 0, 0); p.expression('neutral'); p.talk(false); gazeT = 0; p.lookAt(place === 'seat' ? AHEAD : null);
      days.leave(); if (place === 'seat') { seated = true; air.free = false; air.pos.copy(SEAT); air.q.identity(); act.recline = 0.02; act.head = CUSHION; p.play('sit', { fade: 0 }); for (const s of 'LR') { rest(s, 0.05); act.hands[s].w0 = 1; act.hands[s].w = 1; act.hands[s].k = 1; } harness.wear(); } else { seated = false; air.free = true; act.recline = act.head = 0; p.play('float', { fade: 0 }); harness.empty(); days.begin(day); }
      crew.update(0.0001, clock); light(true); p.step(0.01, 1);
    },
    // the player is out of the seat after the climb: she follows in her own time
    release() { if (!p || !seated) return; if (busy === 'unstrap') return; run('unstrap', async () => { await wait(1.4); await unstrap(); where = 'cabin'; days.begin(S.day || 1, true); }); },
    body: () => (p?.root.visible && !seated ? crew.torso.clone().setY(crew.torso.y - 1.0) : null), get talkable() { return !!p?.root.visible; }, torso: V(), use() { days.use(); },
    update(dt, t) {
      clock += dt; const due = waits; waits = []; for (const w of due) { if (w.t !== tk) w.rej(STOP); else if (w.fn ? w.fn() || clock >= w.at : clock >= w.at) w.res(); else waits.push(w); } if (!p) return;
      act.load.copy(S.acc).divideScalar(G0); if (S.phase === 'launch' && !S.count) act.load.lerp(V(0, -1, 0), 0.0); act.shake = S.phase === 'ascent' || S.thrust > 0.05 ? clamp(S.shake || 0, 0, 1.6) : (S.plasma || 0) * 0.55;
      if (gazeT > 0) { gazeT -= dt; if (gazeT <= 0 && !flight) p.lookAt(seated ? AHEAD : null); } if (quietAt && clock > quietAt) { quietAt = 0; if (!story.talking) p.talk(false); }
      if (seated && busy !== 'unstrap') { const b = beatNow(), B = BEATS[b]; if (b !== beat) { beat = b; jobT = 2.2; busy = null; B.in?.(); } else if (!hands(dt)) { if (!busy && B.jobs && !story.talking && (jobT -= dt) < 0) { jobT = B.gap[0] + Math.random() * (B.gap[1] - B.gap[0]); const j = pickJob(B.jobs); run(j, JOBS[j]); } }
        const n = Object.keys(ops.list.done).length + ops.list.step; if (b === 'prep' && ops.list.on && ops.list.mode !== 'auto' && n > lastDone && !story.talking) { look(V(-0.35, 0.80, -1.85), 1.6); } lastDone = n; if (b !== 'prep' && act.slide) act.slide = 0; } else if (!seated) { if (flight) fly(dt); days.update(dt, t); }
      breathe(dt);
      for (const w of sw) { w.a += (w.to - w.a) * (1 - Math.exp(-dt * 26)); w.g.quaternion.copy(w.q0).multiply(Q().setFromAxisAngle(XA, -w.a * DEG)); }
      crew.torso.copy(air.pos).add(V(0, seated ? 0.42 : 0.25, 0).applyQuaternion(air.q)); light(); harness.update(dt, clock);
    },
    dispose() { tk++; for (const w of waits) w.rej(STOP); waits = []; try { p?.dispose(); } catch { /* gone */ } days?.dispose(); harness.dispose(); },
  };
  // you feel it as well: from about two g on breathing is work, in short pulls against the chest. It stops with the engines, and one long breath follows
  let br = 0, brIn = false, heavy = 0; function breathe(dt) {
    const g = player.mode === 'seat' ? act.load.length() : 0, k = clamp((g - 1.75) / 1.5, 0, 1); if (k > 0.02) { heavy = Math.min(8, heavy + dt); if ((br -= dt) <= 0) { brIn = !brIn; br = (brIn ? 0.75 : 1.25) - 0.25 * k; sfx(brIn ? 'breath_hard_in' : 'breath_hard_out', { vol: 0.10 + 0.22 * k }); } }
    else if (heavy > 3 && g < 0.2) { heavy = 0; wait(1.1).then(() => sfx('breath_out', { vol: 0.4 }), () => {}); } else heavy = Math.max(0, heavy - dt * 0.3);
  }
  let days = null, want = null; const probeOf = (z) => K.probes.find(([k]) => k === z)[1];
  // lit by the room she is in, as bright as its lamps are
  function light(now) { const z = air.pos.z < 0.05 ? 'f' : air.pos.z < 1.9 ? 'n' : 'w'; if (z !== probe) { probe = z; p.setProbe(probeOf(z)); days.lit(probeOf(z)); env = now ? env : env; } const to = clamp(S.lamps * (S.lampK ?? 1), 0, 1.2) * 0.85 + 0.22; env += (to - env) * (now ? 1 : 0.2); mats.forEach((m) => { m.envMapIntensity = m.userData.env0 * env * (probe === 'f' ? 1 : 1.35); }); }
  return crew;
}
