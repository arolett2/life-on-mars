// The ride up, as numbers. One flight for the seat, the windows, the instruments and the cameras outside.
// p: seconds of play since lift-off (S.t). M: seconds of the mission, what the clock on the panel shows (S.met). They are the same for the first half minute.
// Then the film jumps, each time behind something honest: a cloud, or a cut to a camera on the hull. Between the jumps the clock runs at its true speed.
//   0:00 .. 0:28   from the pad to the cloud      0:56 .. 1:05   the hardest shaking, 10 to 14 km, dark blue     1:32 .. 1:41   27 to 33 km, blue going black
//   2:20 .. 2:36   staging at 2:30, 65 km          8:22 .. 8:30   the last eight seconds of the engines, 200 km
import * as THREE from 'three';
import { motion } from '../launch/stage.js';
const { lerp, clamp, smoothstep: smooth } = THREE.MathUtils, D = Math.PI / 180;

const LEGS = [ // from this second of play on: mission time at its start, what the picture shows
  { p: -1e9, M: -1e9, live: true }, { p: 28.6, M: 56 }, { p: 38, M: 92, cam: 'hull1' }, { p: 41.8, M: 95.8 }, { p: 47, M: 140, cam: 'hull3' }, { p: 50.2, M: 143.2 }, { p: 64, M: 310, cam: 'hull2' }, { p: 67.6, M: 502.1 },
];
const leg = (p) => { let i = LEGS.length - 1; while (p < LEGS[i].p) i--; return LEGS[i]; }, met = (p) => { const l = leg(p); return l.live ? p : l.M + p - l.p; }, playAt = (M) => { for (let i = 1; i < LEGS.length; i++) { const l = LEGS[i], p = l.p + M - l.M; if (M >= l.M && p < (LEGS[i + 1]?.p ?? 1e9)) return p; } return M; };
// moments of the script, in seconds of play
export const AT = { cloud: 28.6, maxq: 30.2, calm: 36.4, stagingCall: 51.4, staging: playAt(150), handover: 66, cutoff: playAt(510) };

// what is known at a few moments (mission s, km up, m/s, bow above the horizon in degrees, felt g), a smooth line through them
const K = [[28, 1.75, 150, 68, 1.7], [56, 9.6, 385, 57, 1.75], [62, 12.0, 445, 54, 1.8], [70, 15.4, 540, 50, 2.0], [136, 55, 1980, 33, 3.0], [150, 65, 2350, 30, 3.3], [160, 72.5, 2420, 28, 0.9], [310, 158, 4300, 11, 1.5], [500, 199.3, 7560, 1.5, 2.9], [510, 200, 7800, 1, 3.05]];
const known = (M, c) => { const n = K.length; if (M <= K[0][0]) return K[0][c]; if (M >= K[n - 1][0]) return K[n - 1][c]; let i = 0; while (M > K[i + 1][0]) i++; const m = (j) => { const a = K[Math.max(0, j - 1)], b = K[Math.min(n - 1, j + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); }, A = K[i], B = K[i + 1], h = B[0] - A[0], u = (M - A[0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * A[c] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * B[c] + (u3 - u2) * h * m(i + 1); };

export const HEADING = 48; // degrees east of north, as in motion()
const YAW = -HEADING * D, PAD_ROLL = YAW; // on the pad the port windows face the tower, due west
const m = {};
export function flight(S, clock) {
  const p = S.t, M = met(p), l = leg(p); S.met = M; S.leg = LEGS.indexOf(l); S.yaw = YAW; const low = motion(Math.min(p, 39), m); S.m = low;
  if (l.live) { S.alt = low.h / 1000; S.vel = low.v; S.pitch = Math.PI / 2 - low.tilt; S.felt = 1 + low.acc / 9.81; } else { S.alt = known(M, 1); S.vel = known(M, 2); S.pitch = known(M, 3) * D; S.felt = known(M, 4); }
  // once clear of the tower she rolls, until the port windows look down at the sea. After staging she comes most of the way back
  S.roll = l.live ? lerp(PAD_ROLL, 52 * D, smooth(p, 19.5, 28.2)) : M < 200 ? 52 * D : 34 * D;
  const sh = (S.thrust || 0) * (M < 140 ? 1 : 0.35); S.pitch += 0.0035 * sh * Math.sin(clock * 5.1); S.roll += 0.006 * sh * Math.sin(clock * 3.7);
  S.fuel = M < 150 ? 1 - 0.98 * Math.max(0, M) / 150 : 1 - 0.97 * (M - 150) / 360; S.white = whiteout(p);
}
// how thick the cloud is around the glass, 0 to 1. Low scud on the way up, the base of the deck at 1.1 km, one real cloud at 27 s, out of the top in one breath
const puff = (p, at, w, k) => k * Math.exp(-(((p - at) / w) ** 2));
export const whiteout = (p) => clamp(Math.max(smooth(p, 25.9, 28.0) * (1 - smooth(p, 28.9, 30.6)), puff(p, 5.6, 0.5, 0.24), puff(p, 8.4, 0.7, 0.34), puff(p, 11.6, 0.6, 0.30), puff(p, 15.2, 0.8, 0.42), puff(p, 19.4, 0.9, 0.52), puff(p, 23.4, 0.8, 0.62), puff(p, 31.6, 0.4, 0.30), puff(p, 33.2, 0.5, 0.16)), 0, 1);
export const camAt = (p) => leg(p).cam || null;
// for players who have turned the outside cameras off: the same jumps behind a short dip to black
export const dip = (p) => Math.max(...CUTS.map((l) => 1 - smooth(Math.abs(p - l.p), 0.1, 0.55)));
const CUTS = LEGS.filter((l, i) => i > 1 && Math.abs(l.M - (LEGS[i - 1].M + l.p - LEGS[i - 1].p)) > 1), at2 = (M) => `${Math.floor(M / 60)}:${String(Math.floor(M % 60)).padStart(2, '0')}`;
// where the clock jumps, the cloud (the first) included: a camera that the player keeps would otherwise show two different pictures one after the other
export const JUMPS = LEGS.filter((l, i) => i > 0 && Math.abs(l.M - (LEGS[i - 1].live ? l.p : LEGS[i - 1].M + l.p - LEGS[i - 1].p)) > 1).map((l) => l.p);
// what to write over such a dip: the new mission time and height, or null
export const caption = (p) => { const l = CUTS.find((x) => p >= x.p - 0.35 && p < x.p); return l ? [`T+${at2(l.M)}`, `${Math.round(known(l.M, 1))} km`] : null; };
// how hard the frame shakes
export const shaking = (S) => { const M = S.met ?? 0, on = S.thrust || 0; return (S.stage === 1 ? 0.30 + 0.9 * Math.exp(-(((M - 62) / 6) ** 2)) + 0.95 * Math.exp(-Math.max(0, M) / 4) : 0.12 + 0.25 * Math.exp(-(M - 151) / 2)) * on; };

// Leaning. In the seat the direction keys move the head and the eyes: A to the window at your left, D to the one on Marguerite's side, W up to the camera screen. Let go and you sink back, looking where you looked before.
// At a side window the body is half sat up, so the head tips until the horizon lies nearly level: the tower stands, the ground is below.
export const KEYS = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1] };
const SPOT = { port: { at: [-0.63, 0.18, -0.88], yaw: 1.86, pitch: 0 }, star: { at: [0.62, 0.16, -0.78], yaw: -1.35, pitch: 0.02 }, panel: { at: [-0.16, 0.0, -0.46], yaw: 0.45, pitch: -0.12 } }, REST = { yaw: 0.16, pitch: 0.13 };
export function createLean() {
  const at = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  let spot = null, home = null, lead = '', key = null, held = 0, own = false, used = false, roll = 0, since = 99, last = null, peer = 0, byHand = 0; const bent = [0, 0]; // lead: the eyes are being turned 'to' the spot or 'back' home; own: the player has moved them himself
  const steer = (P, a, k) => { P.yaw += (a.yaw - P.yaw) * k; P.pitch += (a.pitch - P.pitch) * k; return Math.abs(P.yaw - a.yaw) + Math.abs(P.pitch - a.pitch) < 0.01; };
  // where to look from the port window: a little below the horizon wherever that is. The tower side on the pad, forward along the coast later, down over the curve of the Earth at the end
  const aim = (S) => { const want = lerp(-0.27, -0.12, smooth(S.alt, 0.6, 9)); let best = 1e9, by = 1.86, bp = 0; for (let y = 1.1; y < 1.9; y += 0.04) for (let p = -0.08; p < 0.5; p += 0.04) { const el = Math.asin(clamp(-Math.sin(y) * Math.cos(p) * up.x + Math.sin(p) * up.y - Math.cos(y) * Math.cos(p) * up.z, -1, 1)), c = Math.abs(el - want) * 3 + Math.abs(p) * 0.8 + Math.abs(y - 1.6) * 0.4; if (c < best) { best = c; by = y; bp = p; } } SPOT.port.yaw = by; SPOT.port.pitch = bp; };
  return { at, get used() { return used; }, get since() { return since; }, // since: seconds since the player last moved the eyes himself
    // to the port window for a few seconds without a key: soft, the first look after sitting down; else the first picture after a cut back into the seat. The mouse or a key takes over at any time
    glance(sec, P, S, soft = false) { q.setFromEuler(e.set(S.pitch, S.yaw, S.roll, 'YXZ')).invert(); up.set(0, 1, 0).applyQuaternion(q); aim(S); held = sec; own = false; lead = 'to'; spot = SPOT.port; home = soft === true ? { yaw: P.yaw, pitch: P.pitch } : { ...REST }; if (!soft) { at.fromArray(spot.at); P.yaw = spot.yaw; P.pitch = spot.pitch; roll = null; } last = [P.yaw, P.pitch]; },
    // the last hundred metres of a landing: a little forward and up, head down, so that the ground beyond the sill and the screen on the shelf, with height and sinking speed, are in one look. By hand nearer to that screen: it shows the pad. The view stays free: only the change is added to where the player looks
    peer(k, P, fly = 0, dt = 0) { k = k * k * (3 - 2 * k); const h = byHand + ((k > 0 ? fly : 0) - byHand) * (1 - Math.exp(-dt * 1.6)), dn = (k * lerp(0.15, 0.30, h)) - bent[0], dy = k * lerp(0.16, 0.30, h) - bent[1]; if (Math.abs(dn) + Math.abs(dy) > 1e-6) { P.pitch -= dn; P.yaw += dy; if (last) { last[1] -= dn; last[0] += dy; } bent[0] += dn; bent[1] += dy; } peer = k; byHand = h; },
    // S: the ship's attitude, to know where the horizon is
    update(dt, input, g, off, P, S) {
      const dx = input.enabled ? input.mouse.dx * input.sens : 0, dy = input.enabled ? input.mouse.dy * input.sens : 0, hand = !!last && Math.abs(P.yaw - last[0]) + Math.abs(P.pitch - last[1]) > 1e-4; since = hand ? 0 : since + dt;
      if (roll && (dx || dy)) { const c = Math.cos(roll), s = Math.sin(roll); P.yaw += dx - (dx * c + dy * s); P.pitch += dy + dx * s - dy * c; } // with the head tipped, the picture still follows the hand
      let x = 0, z = 0; if (!off) for (const k in KEYS) if (input.down(k)) { x += KEYS[k][0]; z += KEYS[k][1]; } const now = x < 0 ? SPOT.port : x > 0 ? SPOT.star : z > 0 ? SPOT.panel : null;
      if (hand) { lead = ''; own = true; }
      if (now) { used = true; if (now !== spot || (own && now !== key)) { home ??= { yaw: P.yaw, pitch: P.pitch }; spot = now; lead = 'to'; own = false; } held = 0; }
      else if (key) { spot = null; lead = 'back'; }
      else if (held > 0) { held -= dt; if (own) held = Math.abs(P.yaw - spot.yaw) < 0.95 ? Math.max(held, 0.4) : Math.min(held, 0.4); if (held <= 0) { held = 0; spot = null; lead = own ? '' : 'back'; } } // whoever goes on looking out of the window stays there
      key = now; if (off) { spot = null; lead = ''; held = 0; } if (!spot && lead !== 'back') home = null;
      if (lead === 'to' && spot === SPOT.port) aim(S); if (lead === 'to') steer(P, spot, 1 - Math.exp(-dt * 3.4)); else if (lead === 'back' && (!home || steer(P, home, 1 - Math.exp(-dt * 2.4)))) { lead = ''; home = null; }
      if (spot) to.fromArray(spot.at).multiplyScalar(1 - 0.35 * smooth(g, 2.2, 3.4)); else to.set(lerp(-0.02, -0.12, byHand), lerp(0.23, 0.20, byHand), lerp(-0.42, -0.46, byHand)).multiplyScalar(peer); at.lerp(to, 1 - Math.exp(-dt * (spot ? 3.6 : 2.6))); if (at.length() < 1e-4) at.set(0, 0, 0); // at three g nobody leans far
      // where the world's up is, seen along the line of sight
      q.setFromEuler(e.set(S.pitch, S.yaw, S.roll, 'YXZ')).invert(); up.set(0, 1, 0).applyQuaternion(q); q.setFromEuler(e.set(P.pitch, P.yaw, 0, 'YXZ')); X.set(1, 0, 0).applyQuaternion(q); Y.set(0, 1, 0).applyQuaternion(q);
      const a = up.dot(X), b = up.dot(Y), flat = Math.hypot(a, b), w = off ? 0 : smooth(Math.abs(P.yaw), 0.55, 1.15) * smooth(at.length(), 0.25, 0.95) * smooth(flat, 0.15, 0.5), tip = flat > 1e-3 ? clamp(-Math.atan2(a, b), -1.6, 1.6) * 0.88 * w : 0;
      roll = roll === null ? tip : roll + (tip - roll) * (1 - Math.exp(-dt * 5)); if (Math.abs(roll) < 1e-4) roll = 0; P.roll = roll; last = [P.yaw, P.pitch]; return at;
    }, reset(P) { at.set(0, 0, 0); spot = home = key = last = null; lead = ''; held = 0; own = false; roll = peer = byHand = bent[0] = bent[1] = 0; since = 99; if (P) P.roll = 0; } };
}
